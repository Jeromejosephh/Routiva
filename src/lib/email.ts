//every email goes through Resend
export const EMAIL_SERVER = {
  host: "smtp.resend.com",
  port: 587,
  auth: { user: "resend", pass: process.env.RESEND_API_KEY },
};

export async function sendEmail(message: { to: string; subject: string; text: string; html?: string }) {
  if (process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY) {
    console.log(`No email key set. ${message.subject}\n${message.text}`);
    return;
  }
  const { createTransport } = await import("nodemailer").then((m) => m.default);
  await createTransport(EMAIL_SERVER).sendMail({ from: process.env.EMAIL_FROM, ...message });
}
