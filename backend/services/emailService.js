const https = require('https');
const nodemailer = require('nodemailer');

let _transporter = null;

const getTransporter = async () => {
  if (!_transporter) {
    // For production, use configured SMTP
    if (process.env.SMTP_HOST) {
      _transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('Email provider is not configured for production (set EMAIL_PROVIDER=brevo and BREVO_API_KEY, or SMTP_HOST)');
    } else {
      // For development, create Ethereal test account
      const testAccount = await nodemailer.createTestAccount();
      _transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      console.log('[EMAIL] Using Ethereal test account for development');
      console.log('[EMAIL] Test account:', testAccount.user);
    }
  }
  return _transporter;
};

const buildHtml = (otp) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>

<body style="margin:0;padding:40px 20px;background:#0c0c0e;font-family:Arial,sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center">

        <table width="100%" cellpadding="0" cellspacing="0"
          style="max-width:480px;background:#1a1d2e;border-radius:12px;padding:40px 32px;border:1px solid #2e3250;">

          <tr>
            <td align="center" style="padding-bottom:25px;">
              <div style="color:#6c5ce7;font-size:25px;font-weight:bold;">
                CodeMorph AI
              </div>
            </td>
          </tr>

          <tr>
            <td align="center">
              <h2 style="color:#e2e8f0;margin:0 0 15px;">
                Password Reset OTP
              </h2>
            </td>
          </tr>

          <tr>
            <td align="center">
              <p style="color:#94a3b8;font-size:14px;line-height:1.6;">
                Use the verification code below to reset your password.
                This code expires in <strong>10 minutes</strong>.
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:25px 0;">
              <div style="
                display:inline-block;
                background:#0c0c0e;
                border:1px solid #2e3250;
                border-radius:10px;
                padding:18px 35px;
                letter-spacing:10px;
                font-size:30px;
                font-weight:bold;
                color:#8b7cf6;
                font-family:monospace;
              ">
                ${otp}
              </div>
            </td>
          </tr>

          <tr>
            <td align="center">
              <p style="color:#64748b;font-size:12px;">
                If you did not request this password reset, ignore this email.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

const postJson = (url, headers, body) =>
  new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          ...headers,
          'content-length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let data = {};
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch (_) {
            data = {};
          }
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });

const sendViaBrevo = async ({ to, subject, html }) => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error('BREVO_API_KEY is not configured');
  }

  const senderEmail = process.env.EMAIL_FROM || 'noreply@codemorph.ai';
  const senderName = process.env.EMAIL_FROM_NAME || 'CodeMorph AI';

  const response = await postJson(
    'https://api.brevo.com/v3/smtp/email',
    {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    {
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }
  );

  if (!response.ok) {
    throw new Error(response.data.message || `Brevo API error (${response.status})`);
  }

  return { messageId: response.data.messageId };
};

const sendOtpEmail = async (to, otp) => {
  try {
    if (!to || !otp) {
      throw new Error('Recipient email and OTP are required');
    }

    const subject = 'Password Reset OTP - CodeMorph AI';
    const html = buildHtml(otp);
    const provider = (process.env.EMAIL_PROVIDER || (process.env.BREVO_API_KEY ? 'brevo' : ''))
      .trim()
      .toLowerCase();

    let result;
    if (provider === 'brevo') {
      result = await sendViaBrevo({ to, subject, html });
    } else {
      const transporter = await getTransporter();
      const senderEmail = process.env.EMAIL_FROM || 'noreply@codemorph.ai';
      const senderName = process.env.EMAIL_FROM_NAME;
      const from = senderName ? `"${senderName}" <${senderEmail}>` : senderEmail;

      result = await transporter.sendMail({
        from,
        to,
        subject,
        html,
      });
    }

    console.log('--------------------------------');
    console.log('EMAIL SENT SUCCESSFULLY');
    console.log('Provider:', provider || 'smtp');
    console.log('Recipient:', to);
    console.log('Message ID:', result.messageId);
    
    // For Ethereal test emails, provide preview URL
    if (provider !== 'brevo' && process.env.NODE_ENV === 'development' && !process.env.SMTP_HOST) {
      const previewUrl = nodemailer.getTestMessageUrl(result);
      console.log('Preview URL:', previewUrl);
    }
    console.log('--------------------------------');

    return {
      success: true,
      messageId: result.messageId,
    };

  } catch (error) {
    console.error('--------------------------------');
    console.error('EMAIL SENDING FAILED');
    console.error('Recipient:', to);
    console.error('Error:', error.message);
    console.error('--------------------------------');

    // Print OTP only for local development testing
    if (process.env.NODE_ENV === 'development') {
      console.log('\n' + '='.repeat(60));
      console.log('[DEV MODE] OTP for testing:', otp);
      console.log('[DEV MODE] Email:', to);
      console.log('='.repeat(60) + '\n');
    }

    // For development, don't throw - allow to proceed
    if (process.env.NODE_ENV === 'development') {
      return { success: true, messageId: 'dev-mode' };
    }

    throw error;
  }
};

module.exports = { sendOtpEmail };
