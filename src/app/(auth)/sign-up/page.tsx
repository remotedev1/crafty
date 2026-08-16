import Link from "next/link";
import { redirect } from "next/navigation";

import { getServerEnvironment } from "@/config/env";
import { getCurrentAccess } from "@/modules/auth/access";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { SignUpForm } from "@/modules/auth/components/sign-up-form";

export default async function SignUpPage() {
  const [environment, access] = await Promise.all([
    Promise.resolve(getServerEnvironment()),
    getCurrentAccess(),
  ]);

  // Registration is a guest-only entry point. Existing sessions should stay
  // inside the account experience rather than creating a second identity.
  if (access) {
    redirect("/account");
  }

  return (
    <AuthShell
      title="Create your account"
      description="Create a secure Crafty account to save favourites and manage your customer experience."
      visual={{
        eyebrow: "Join Crafty",
        title: "Keep the pieces you love, your requests, and your orders together.",
        description:
          "Your Crafty account gives you one secure place for saved jewellery, custom requests, order history, and account details.",
        points: [
          "Save jewellery for later",
          "Track orders and requests",
          "Manage your account securely",
        ],
      }}
      footer={
        <p className="text-muted-foreground">
          Already registered?{" "}
          <Link href="/sign-in" className="font-bold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <SignUpForm requireEmailVerification={environment.requireEmailVerification} />
    </AuthShell>
  );
}
