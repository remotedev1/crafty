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
      title="Choose a new password"
      description="Reset links are single-use and expire after one hour."
      visual={{
        eyebrow: "Secure recovery",
        title: "Set a fresh password and close every existing Crafty session.",
        description:
          "A successful password reset invalidates existing sessions so a previously signed-in device cannot keep using the old account session.",
        points: [
          "Single-use recovery link",
          "One-hour reset window",
          "Existing sessions revoked after reset",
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
            className="inline-flex w-full items-center justify-center rounded-xl border px-4 py-3 text-sm font-bold transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Request a new reset link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
