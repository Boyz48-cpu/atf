export async function sendPasswordResetEmail(
  to: string,
  resetLink: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM ?? "Todo App <onboarding@resend.dev>";

  if (!apiKey) {
    // No email provider configured: log the link so it still works in dev.
    console.log(`[email] Password reset link for ${to}: ${resetLink}`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: "Reset your password",
      html: `
        <p>You requested a password reset for your Todo account.</p>
        <p><a href="${resetLink}">Click here to choose a new password</a></p>
        <p>This link expires in 1 hour. If you didn't request this, ignore this email.</p>
      `,
    }),
  });

  if (!res.ok) {
    console.error(`[email] Failed to send reset email: ${res.status}`);
  }
}
