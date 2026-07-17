import Link from "next/link";

import { AuthShell } from "@/modules/auth/components/auth-shell";
import { VerificationForm } from "@/modules/auth/components/verification-form";

type VerifyEmailPageProps = Readonly<{
  searchParams: Promise<{ email?: string }>;
}>;

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const { email = "" } = await searchParams;

  return (
    <AuthShell
      title="Check your email"
      description={
        email
          ? `We sent a verification link to ${email}.`
          : "Open the verification link sent to your email address."
      }
      footer={
        <Link href="/sign-in" className="font-bold text-primary hover:underline">
          Return to sign in
        </Link>
      }
    >
      <VerificationForm email={email} />
    </AuthShell>
  );
}
