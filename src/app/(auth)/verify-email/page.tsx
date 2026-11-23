import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentAccess } from "@/modules/auth/access";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { VerificationForm } from "@/modules/auth/components/verification-form";
import { maskVerificationEmail, normalizeVerificationEmail } from "@/modules/auth/email-verification";

type VerifyEmailPageProps = Readonly<{ searchParams: Promise<{ email?: string }> }>;

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const [{ email = "" }, access] = await Promise.all([searchParams, getCurrentAccess()]);
  if (access) redirect("/account");
  const normalizedEmail = normalizeVerificationEmail(email);
  const maskedEmail = maskVerificationEmail(normalizedEmail);

  return (
    <AuthShell
      title="Check your inbox."
      description={maskedEmail ? `We sent a verification link to ${maskedEmail}.` : "Open the verification link sent to your email address, or enter your address below to request another."}
      visual={{
        eyebrow: "One final detail",
        title: "One final detail. Then you’re home.",
        description: "A simple confirmation helps keep your personal jewellery space private and secure.",
        points: ["Secure verification", "24-hour links", "Your privacy matters"],
      }}
      footer={<p className="text-muted-foreground">Already verified? <Link href="/sign-in" className="font-bold text-primary hover:underline">Return to sign in</Link></p>}
    >
      <VerificationForm email={normalizedEmail} />
    </AuthShell>
  );
}
