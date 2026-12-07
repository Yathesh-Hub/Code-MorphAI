const nodemailer = require('nodemailer');

let _transporter = null;

const getTransporter = () => {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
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

const sendOtpEmail = async (to, otp) => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      throw new Error('EMAIL_USER or EMAIL_PASS is missing in environment variables');
    }

    if (!to || !otp) {
      throw new Error('Recipient email and OTP are required');
    }

    const transporter = getTransporter();

    const result = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: to,
      subject: 'Password Reset OTP - CodeMorph AI',
      html: buildHtml(otp),
    });

    console.log('--------------------------------');
    console.log('EMAIL SENT SUCCESSFULLY');
    console.log('Recipient:', to);
    console.log('Message ID:', result.messageId);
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

    // Never report success when email delivery fails
    throw error;
  }
};

module.exports = { sendOtpEmail };
