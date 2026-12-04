import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { AppSumoActivateForm } from "./appsumo-activate-form";

export async function generateMetadata() {
  const t = await getTranslations("auth.appsumo");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/** AppSumo sends buyers here as `/appsumo/activate?code=…` (sometimes with `name` and `email`). */
export default function AppSumoActivatePage() {
  return (
    <Suspense>
      <AppSumoActivateForm />
    </Suspense>
  );
}
