const nodemailer = require('nodemailer');

async function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && port && user && pass) {
    return nodemailer.createTransport({
      host,
      port: Number(port),
      secure: Number(port) === 465, // true for 465, false for other ports
      auth: {
        user,
        pass
      }
    });
  }

  // No SMTP configured: return a stub transporter that logs to console
  return {
    sendMail: async (mailOptions) => {
      console.log('--- Email (logged, SMTP not configured) ---');
      console.log('To:', mailOptions.to);
      console.log('Subject:', mailOptions.subject);
      console.log('Text:', mailOptions.text);
      if (mailOptions.html) console.log('HTML:', mailOptions.html);
      console.log('--- End Email ---');
      return Promise.resolve({ accepted: [mailOptions.to] });
    }
  };
}

async function sendNotification(to, subject, text, html) {
  if (!to) {
    console.warn('No recipient email provided for notification. Skipping email.');
    return;
  }

  try {
    const transporter = await createTransporter();
    const from = process.env.FROM_EMAIL || process.env.SMTP_USER || 'no-reply@globalfexagency.com';

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html
    });

    console.log('Notification email sent:', info && info.messageId ? info.messageId : info);
    return info;
  } catch (err) {
    console.error('Failed to send notification email:', err);
    throw err;
  }
}

module.exports = { sendNotification };
