import { AuthShell } from "@/components/AuthShell";
import { getT } from "@/i18n/server";
import { SignupForm } from "./SignupForm";

export default async function SignupPage() {
  const t = await getT();
  return (
    <AuthShell title={t("auth.signupTitle")}>
      <SignupForm />
    </AuthShell>
  );
}
