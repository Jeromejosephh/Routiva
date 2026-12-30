const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function signInEmail({ code, url }: { code: string; url: string }) {
  const href = escapeHtml(url);
  const muted = "color: #4b5563; font-size: 14px; line-height: 1.5; margin: 0;";

  return {
    subject: `${code} is your Routiva sign-in code`,
    text: `Your Routiva sign-in code: ${code}

Type it where you asked to sign in.

Or open this link to sign in here:
${url}

Both stop working after 10 minutes. Never share them with anyone.
If you didn't ask for this email, you can ignore it.`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sign in to Routiva</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8f9fa;">
  <div style="max-width: 480px; margin: 0 auto; padding: 40px 20px;">
    <div style="background: white; border-radius: 8px; padding: 32px; text-align: center;">
      <h1 style="color: #1f2937; margin: 0 0 24px; font-size: 24px; font-weight: 600;">Sign in to Routiva</h1>
      <p style="${muted}">Type this code where you asked to sign in:</p>
      <p style="color: #111827; margin: 12px 0 24px; font-size: 36px; font-weight: 700; letter-spacing: 6px;">${code}</p>
      <p style="${muted}">Or sign in on this device:</p>
      <p style="margin: 12px 0 24px;">
        <a href="${href}" style="display: inline-block; background: #000000; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px;">Sign in</a>
      </p>
      <p style="${muted}">If the button doesn't work, copy this link into your browser:</p>
      <p style="margin: 8px 0 24px; word-break: break-all;"><a href="${href}" style="color: #2563eb; font-size: 13px;">${href}</a></p>
      <p style="${muted} border-top: 1px solid #e5e7eb; padding-top: 24px;">
        Both stop working after 10 minutes. Never share them with anyone.<br>
        If you didn't ask for this email, you can ignore it.
      </p>
    </div>
  </div>
</body>
</html>`,
  };
}
