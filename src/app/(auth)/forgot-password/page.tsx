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
      title="Find your way back."
      description="Enter your account email and we’ll send you a secure link to create a new password, if an account matches."
      visual={{
        eyebrow: "A thoughtful return",
        title: "Your story is still right here.",
        description:
          "A quiet, secure way back to the pieces and moments you saved with us.",
        points: [
          "Private recovery",
          "Time-limited links",
          "Secure by design",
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
