import Link from "next/link";

import { AuthShell } from "@/modules/auth/components/auth-shell";
import { FormStatus } from "@/modules/auth/components/form-status";
import { ResetPasswordForm } from "@/modules/auth/components/reset-password-form";

type ResetPasswordPageProps = Readonly<{
  searchParams: Promise<{ token?: string; error?: string }>;
}>;

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token, error } = await searchParams;

  return (
    <AuthShell
      title="Choose a new password"
      description="Reset links are single-use and expire after one hour."
      footer={
        <Link href="/sign-in" className="font-bold text-primary hover:underline">
          Return to sign in
        </Link>
      }
    >
      {token && !error ? (
        <ResetPasswordForm token={token} />
      ) : (
        <FormStatus message="This password reset link is invalid or has expired. Request a new link." />
      )}
    </AuthShell>
  );
}
