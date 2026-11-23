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
      title="Make it yours."
      description="Create a personal space for your favourite pieces, special requests and all the details that matter."
      visual={{
        eyebrow: "Your story starts here",
        title: "Something beautiful begins here.",
        description:
          "Make room for the pieces that speak to you and the moments they become part of.",
        points: [
          "Save your favourites",
          "Follow your requests",
          "A space of your own",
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
