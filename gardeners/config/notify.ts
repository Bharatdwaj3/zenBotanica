import { TENDING_SERVICE_URL, INTERNAL_SERVICE_SECRET } from "./env.config.ts";

// Best-effort email: asks the tending service (the only one with the mailer) to send it through MailHog. Never throws.
export const notifyUser = async (userId: number | null | undefined, subject: string, text: string): Promise<void> => {
  if (!userId || !TENDING_SERVICE_URL) return;
  try {
    const res = await fetch(`${TENDING_SERVICE_URL}/api/v1/internal/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-secret": INTERNAL_SERVICE_SECRET },
      body: JSON.stringify({ userId, subject, text }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) console.error(`[notify] relay answered ${res.status} for user ${userId}`);
  } catch (error) {
    console.error(`[notify] relay failed for user ${userId}:`, error instanceof Error ? error.message : error);
  }
};
