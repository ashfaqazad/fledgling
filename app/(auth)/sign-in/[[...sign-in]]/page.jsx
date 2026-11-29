import { SignIn } from "@clerk/nextjs";

import { NOINDEX } from "@/utils/seo";

import { AuthShell } from "../../_components/AuthShell";

// Only a sign-in form: kept out of search results so the home page ranks instead.
export const metadata = { title: "Sign in", robots: NOINDEX };

export default function SignInPage() {
  return (
    <AuthShell>
      {/* Redirect set in code so sign-in always lands on the dashboard, whatever the env vars say. */}
      <SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" />
    </AuthShell>
  );
}
