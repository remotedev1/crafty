import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentAccess } from "@/modules/auth/access";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { VerificationForm } from "@/modules/auth/components/verification-form";
import {
  maskVerificationEmail,
  normalizeVerificationEmail,
} from "@/modules/auth/email-verification";

type VerifyEmailPageProps = Readonly<{ searchParams: Promise<{ email?: string }> }>;

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const [{ email = "" }, access] = await Promise.all([searchParams, getCurrentAccess()]);
  if (access) redirect("/account");
  const normalizedEmail = normalizeVerificationEmail(email);
  const maskedEmail = maskVerificationEmail(normalizedEmail);

  return (
    <AuthShell
      title="Check your email"
      description={
        maskedEmail
          ? `We sent a verification link to ${maskedEmail}.`
          : "Open the verification link sent to your email address, or enter your address below to request another."
      }
      visual={{
        eyebrow: "Email verification",
        title: "One final step keeps your Crafty account tied to an email you control.",
        description:
          "Verification links are time-limited and can be safely resent without exposing whether an address is registered.",
        points: [
          "24-hour verification links",
          "Privacy-safe resend responses",
          "No automatic sign-in after verification",
        ],
      }}
      footer={
        <p className="text-muted-foreground">
          Already verified?{" "}
          <Link href="/sign-in" className="font-bold text-primary hover:underline">
            Return to sign in
          </Link>
        </p>
      }
    >
      <VerificationForm email={normalizedEmail} />
    </AuthShell>
  );
}
