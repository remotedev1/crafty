import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentAccess } from "@/modules/auth/access";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { ForgotPasswordForm } from "@/modules/auth/components/forgot-password-form";

export default async function ForgotPasswordPage() {
  const access = await getCurrentAccess();

  // Password recovery is a guest entry point. Authenticated customers will get
  // password/session management under account security instead of starting a
  // public recovery flow from an active session.
  if (access) {
    redirect("/account");
  }

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email address and we’ll send reset instructions when a matching Crafty account exists."
      visual={{
        eyebrow: "Account recovery",
        title: "Get back to your Crafty account without exposing your account details.",
        description:
          "Password recovery is designed to keep your account private. The same confirmation is shown whether or not an email address is registered.",
        points: [
          "Private account recovery",
          "Secure time-limited reset links",
          "Existing sessions revoked after reset",
        ],
      }}
      footer={
        <p className="text-muted-foreground">
          Remember your password?{" "}
          <Link href="/sign-in" className="font-bold text-primary hover:underline">
            Return to sign in
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
