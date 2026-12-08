import { AuthShell } from "@/components/AuthShell";
import { getT } from "@/i18n/server";
import { LoginForms } from "./LoginForms";

export default async function LoginPage() {
  const t = await getT();
  return (
    <AuthShell title={t("auth.loginTitle")}>
      <LoginForms />
    </AuthShell>
  );
}
