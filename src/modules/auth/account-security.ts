export type AccountSecuritySubject = Readonly<{
  email: string;
  emailVerified: boolean;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
}>;

export const ACCOUNT_SECURITY_LINKS = [
  {
    href: "/forgot-password",
    title: "Change your password",
    description:
      "Use Crafty's secure password-reset flow. A successful reset signs out every existing session.",
    action: "Reset password",
  },
  {
    href: "/account/security/sessions",
    title: "Active sessions",
    description:
      "Review and manage the devices signed in to your Crafty account.",
    action: "Review sessions",
  },
] as const;

export function getSecurityStatus(subject: AccountSecuritySubject) {
  return {
    account: subject.status === "ACTIVE" ? "Active" : subject.status,
    email: subject.emailVerified ? "Verified" : "Verification pending",
  } as const;
}

export function maskSecurityEmail(email: string): string {
  const [local = "", domain = ""] = email.trim().split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}
