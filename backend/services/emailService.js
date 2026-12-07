const nodemailer = require('nodemailer');

let _transporter = null;
const getTransporter = () => {
  if (!_transporter) {
    _transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return _transporter;
};

const buildHtml = (otp) => `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0c0c0e;padding:40px 20px;">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table style="max-width:480px;width:100%;background:#1a1d2e;border-radius:12px;padding:40px 32px;border:1px solid #2e3250;">
        <tr><td align="center" style="padding-bottom:24px;">
          <div style="display:inline-block;width:44px;height:44px;background:#6c5ce7;border-radius:10px;line-height:44px;color:#fff;font-size:20px;font-weight:700;text-align:center;">C</div>
          <span style="font-size:18px;font-weight:700;color:#e2e8f0;margin-left:10px;vertical-align:middle;">CodeMorph AI</span>
        </td></tr>
        <tr><td style="padding-bottom:8px;">
          <h1 style="color:#e2e8f0;font-size:22px;font-weight:700;margin:0;text-align:center;">Password Reset OTP</h1>
        </td></tr>
        <tr><td style="padding-bottom:24px;">
          <p style="color:#94a3b8;font-size:14px;line-height:1.6;text-align:center;margin:0;">Use the code below to reset your password. It expires in <strong style="color:#e2e8f0;">10 minutes</strong>.</p>
        </td></tr>
        <tr><td align="center" style="padding-bottom:24px;">
          <div style="display:inline-block;background:#0c0c0e;border:1px solid #2e3250;border-radius:10px;padding:16px 40px;letter-spacing:12px;font-size:32px;font-weight:700;color:#6c5ce7;font-family:'Courier New',monospace;">${otp}</div>
        </td></tr>
        <tr><td>
          <p style="color:#475569;font-size:11px;text-align:center;margin:0;">If you did not request this, please ignore this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const sendOtpEmail = async (to, otp) => {
  try {
    await getTransporter().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject: 'Password Reset OTP - CodeMorph AI',
      html: buildHtml(otp),
    });
  } catch (err) {
    console.log(`[DEV] OTP for ${to}: ${otp}`);
    if (process.env.NODE_ENV !== 'development') throw err;
  }
};

module.exports = { sendOtpEmail };
