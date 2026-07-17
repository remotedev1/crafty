import Link from "next/link";

import { getServerEnvironment } from "@/config/env";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { SignUpForm } from "@/modules/auth/components/sign-up-form";

export default function SignUpPage() {
  const { requireEmailVerification } = getServerEnvironment();

  return (
    <AuthShell
      title="Create your account"
      description="Save wishlists now and unlock the future customer experience."
      footer={
        <p className="text-muted-foreground">
          Already registered?{" "}
          <Link href="/sign-in" className="font-bold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <SignUpForm requireEmailVerification={requireEmailVerification} />
    </AuthShell>
  );
}
