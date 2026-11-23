import Link from "next/link";
import { redirect } from "next/navigation";

import { getServerEnvironment } from "@/config/env";
import { getCurrentAccess } from "@/modules/auth/access";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { FormStatus } from "@/modules/auth/components/form-status";
import { GoogleSignInButton } from "@/modules/auth/components/google-sign-in-button";
import { SignInForm } from "@/modules/auth/components/sign-in-form";
import { getPostSignInRedirect } from "@/modules/auth/redirects";

type SignInPageProps = Readonly<{
  searchParams: Promise<{
    callbackUrl?: string | string[];
    registered?: string;
    reset?: string;
    verified?: string;
    setup?: string;
  }>;
}>;

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const [params, access] = await Promise.all([searchParams, getCurrentAccess()]);
  const callbackUrl = getPostSignInRedirect(params.callbackUrl);

  // Sign-in is a guest entry page. Keep authenticated users on their intended
  // same-origin destination instead of rendering a redundant credential form.
  if (access) {
    redirect(callbackUrl);
  }

  const environment = getServerEnvironment();
  const statusMessage = params.setup
    ? "Installation complete. Sign in with the Super Admin account you just created."
    : params.registered
      ? "Your account was created. Sign in to continue."
    : params.reset
      ? "Your password was updated. Sign in with the new password."
      : params.verified
        ? "Your email was verified. You can now sign in."
        : null;

  return (
    <AuthShell
      title="Welcome back."
      description="A little something you love is waiting. Sign in to return to your personal Crafty space."
      visual={{
        eyebrow: "The art of belonging",
        title: "Beautiful things are worth coming back to.",
        description:
          "Your favourites, personal requests and account history, all thoughtfully kept together.",
        points: [
          "Saved favourites", "Personal requests", "Your account history",
        ],
      }}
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
            <div className="auth-divider">Or sign in with</div>
            <GoogleSignInButton callbackUrl={callbackUrl} />
          </>
        ) : null}
      </div>
    </AuthShell>
  );
}
