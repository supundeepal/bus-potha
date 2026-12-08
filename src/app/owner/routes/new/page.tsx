import { getT } from "@/i18n/server";
import { PageTitle } from "@/components/ui/Card";
import { RouteForm } from "../RouteForm";

export default async function NewRoutePage() {
  const t = await getT();
  return (
    <>
      <PageTitle title={t("route.new")} />
      <RouteForm />
    </>
  );
}
