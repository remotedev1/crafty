import { getServerEnvironment } from "@/config/env";
import { logger } from "@/lib/logger";

type AuthEmail = Readonly<{
  to: string;
  subject: string;
  text: string;
  actionUrl?: string;
}>;

export async function sendAuthEmail(message: AuthEmail): Promise<void> {
  const environment = getServerEnvironment();

  if (!environment.emailWebhookUrl) {
    if (process.env.NODE_ENV === "production") {
      logger.error("Email webhook is not configured", {
        recipient: message.to,
        subject: message.subject,
      });
      return;
    }

    logger.info("Development auth email", {
      recipient: message.to,
      subject: message.subject,
      actionUrl: message.actionUrl,
    });
    return;
  }

  const response = await fetch(environment.emailWebhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(environment.emailWebhookSecret
        ? { authorization: `Bearer ${environment.emailWebhookSecret}` }
        : {}),
    },
    body: JSON.stringify({
      from: environment.emailFrom,
      to: message.to,
      subject: message.subject,
      text: message.text,
      actionUrl: message.actionUrl,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`Email webhook failed with status ${response.status}`);
  }
}
