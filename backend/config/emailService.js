
const nodemailer = require("nodemailer");

async function sendTeamInvitation({
  to,
  teamName,
  inviterName,
  invitationUrl
}) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    throw new Error(
      "GMAIL_USER or GMAIL_APP_PASSWORD is missing from .env"
    );
  }

  // Create transporter when sending, not when importing this file.
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, "")
    }
  });

  const info = await transporter.sendMail({
    from: `"Team Task Board" <${process.env.GMAIL_USER}>`,
    to,
    subject: `You're invited to join ${teamName}!`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>You've been invited!</h2>
        <p>Hello!</p>
        <p>
          <strong>${inviterName}</strong> invited you to join
          <strong>${teamName}</strong> on Team Task Board.
        </p>
        <p>Click below to accept your invitation:</p>
        <a href="${invitationUrl}"
          style="background:#2563eb;color:white;padding:12px 20px;
          text-decoration:none;border-radius:6px;display:inline-block;">
          Accept Invitation
        </a>
        <p>If you don't have an account, register first.</p>
      </div>
    `
  });

  return info;
}

module.exports = sendTeamInvitation;
