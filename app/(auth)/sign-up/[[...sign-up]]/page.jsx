import { SignUp } from "@clerk/nextjs";

import { NOINDEX } from "@/utils/seo";

import { AuthShell } from "../../_components/AuthShell";

// Only a sign-up form: kept out of search results so the home page ranks instead.
export const metadata = { title: "Create your account", robots: NOINDEX };

export default function SignUpPage() {
  return (
    <AuthShell>
      {/* Redirect set in code so sign-up always lands on the dashboard, whatever the env vars say. */}
      <SignUp signInUrl="/sign-in" fallbackRedirectUrl="/dashboard" />
    </AuthShell>
  );
}
