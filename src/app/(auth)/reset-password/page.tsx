import Link from "next/link";

import { AuthShell } from "@/modules/auth/components/auth-shell";
import { FormStatus } from "@/modules/auth/components/form-status";
import { ResetPasswordForm } from "@/modules/auth/components/reset-password-form";

type ResetPasswordPageProps = Readonly<{
  searchParams: Promise<{ token?: string; error?: string }>;
}>;

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token, error } = await searchParams;
  const resetToken = token?.trim();
  const canResetPassword = Boolean(resetToken) && !error;

  return (
    <AuthShell
      title="A fresh beginning."
      description="Choose a new password to securely return to your Crafty account. Your reset link is valid for one hour."
      visual={{
        eyebrow: "A fresh chapter",
        title: "Every new beginning deserves a little care.",
        description:
          "Set a new password with confidence, knowing your account will be protected on every device.",
        points: [
          "Single-use link",
          "One-hour window",
          "Sessions reset",
        ],
      }}
      footer={
        <p className="text-muted-foreground">
          Need another recovery link?{" "}
          <Link href="/forgot-password" className="font-bold text-primary hover:underline">
            Request a new link
          </Link>
          <span aria-hidden="true"> · </span>
          <Link href="/sign-in" className="font-bold text-primary hover:underline">
            Return to sign in
          </Link>
        </p>
      }
    >
      {canResetPassword && resetToken ? (
        <ResetPasswordForm token={resetToken} />
      ) : (
        <div className="space-y-4">
          <FormStatus message="This password reset link is invalid or has expired. Request a new link." />
          <Link
            href="/forgot-password"
            className="auth-outline-button"
          >
            Request a new reset link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
