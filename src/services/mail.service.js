const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  const host = process.env.MAIL_HOST;
  const port = Number(process.env.MAIL_PORT || 587);
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;

  if (!host || !user || !pass) return null;

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: String(process.env.MAIL_SECURE || 'false').toLowerCase() === 'true',
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000
    });
  }
  return transporter;
}

exports.isMailConfigured = () => Boolean(
  process.env.MAIL_HOST && process.env.MAIL_USER && process.env.MAIL_PASS
);

exports.sendMail = async ({ to, subject, text, html }) => {
  const client = getTransporter();
  if (!client) {
    const error = new Error('Chưa cấu hình MAIL_HOST, MAIL_USER và MAIL_PASS trong file .env.');
    error.code = 'MAIL_NOT_CONFIGURED';
    throw error;
  }

  const from = process.env.MAIL_FROM || `NEWGAME <${process.env.MAIL_USER}>`;
  return client.sendMail({ from, to, subject, text, html });
};

exports.verifyMailConnection = async () => {
  const client = getTransporter();
  if (!client) throw new Error('Thiếu cấu hình SMTP trong file .env.');
  return client.verify();
};
