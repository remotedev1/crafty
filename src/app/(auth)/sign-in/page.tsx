import Link from "next/link";

import { getServerEnvironment } from "@/config/env";
import { getSafeRedirect } from "@/lib/safe-redirect";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { FormStatus } from "@/modules/auth/components/form-status";
import { GoogleSignInButton } from "@/modules/auth/components/google-sign-in-button";
import { SignInForm } from "@/modules/auth/components/sign-in-form";

type SignInPageProps = Readonly<{
  searchParams: Promise<{
    callbackUrl?: string | string[];
    registered?: string;
    reset?: string;
    verified?: string;
  }>;
}>;

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const callbackUrl = getSafeRedirect(params.callbackUrl);
  const environment = getServerEnvironment();
  const statusMessage = params.registered
    ? "Your account was created. Sign in to continue."
    : params.reset
      ? "Your password was updated. Sign in with the new password."
      : params.verified
        ? "Your email was verified. You can now sign in."
        : null;

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage your Crafty account."
      footer={
        <p className="text-muted-foreground">
          New to Crafty?{" "}
          <Link href="/sign-up" className="font-bold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      }
    >
      <div className="space-y-5">
        <FormStatus message={statusMessage} tone="success" />
        <SignInForm callbackUrl={callbackUrl} />
        {environment.googleClientId && environment.googleClientSecret ? (
          <>
            <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <GoogleSignInButton callbackUrl={callbackUrl} />
          </>
        ) : null}
      </div>
    </AuthShell>
  );
}
