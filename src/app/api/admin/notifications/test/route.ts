import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { dispatchNotification } from "@/modules/settings/repository";

export async function POST(request: Request) {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ message: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.notificationsManage))
    return Response.json(
      { message: "Notification management permission required." },
      { status: 403 },
    );
  if (!isSameOriginMutation(request))
    return Response.json({ message: "Cross-origin request rejected." }, { status: 403 });
  const result = await dispatchNotification(
    "TEST",
    { message: "Crafty webhook test", sentBy: access.user.email },
    access.user.id,
  );
  return Response.json(
    {
      message:
        result === "sent"
          ? "Test event delivered successfully."
          : result === "skipped"
            ? "Webhook delivery is disabled or incomplete."
            : "The webhook was attempted but failed. Check delivery history.",
    },
    { status: result === "sent" ? 200 : 422 },
  );
}
