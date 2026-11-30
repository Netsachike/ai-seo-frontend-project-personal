"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslations } from "next-intl";

import { NEW_ACCOUNT_START, activateAppSumo } from "@/lib/auth/session";
import { getErrorMessage } from "@/lib/errors";
import { isApiConfigured } from "@/services/api/api";
import workspaceService from "@/services/workspaces";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { PasswordHints, PasswordInput, passwordIsValid } from "@/components/forms/password-input";
import { AuthHeading, FormAlert } from "../../auth-ui";

/**
 * AppSumo activation (Flowcasta/Crewhir flow). The `code` on AppSumo's redirect
 * is traded for the license, the account is created on it and signed in, then
 * site setup starts like a normal new account.
 */
export function AppSumoActivateForm() {
  const t = useTranslations("auth.appsumo");
  const tErr = useTranslations("auth.errors");
  const params = useSearchParams();
  const code = params.get("code")?.trim() ?? "";
  const hintsId = React.useId();
  const [error, setError] = React.useState<string | null>(null);

  const schema = z
    .object({
      name: z.string().trim().min(1, tErr("nameRequired")).max(80, tErr("tooLong")),
      email: z.email(tErr("emailInvalid")),
      password: z.string().refine(passwordIsValid, tErr("passwordWeak")),
      confirm: z.string(),
      workspace: z.string().trim().min(1, tErr("workspaceRequired")).max(80, tErr("tooLong")),
    })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: t("mismatch") });
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: params.get("name") ?? "",
      email: params.get("email") ?? "",
      password: "",
      confirm: "",
      workspace: "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });

  const onSubmit = form.handleSubmit(async ({ name, email, password, workspace }) => {
    setError(null);
    if (!isApiConfigured) {
      setError(tErr("apiUnavailable"));
      return;
    }
    try {
      const session = await activateAppSumo(code, { name, email: email.trim(), password }, t("licenseFailed"));
      // Activation takes no workspace; create the named one only if the backend did not make a default.
      if (session.no_of_workspaces === 0) {
        const slug =
          workspace
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "workspace";
        await workspaceService.createWorkspace({ name: workspace, slug, is_default: 1, logo: null });
      }
      window.location.assign(NEW_ACCOUNT_START);
    } catch (err) {
      setError(getErrorMessage(err, t("failed")));
    }
  });

  const signInLink = (chunks: React.ReactNode) => (
    <Link href="/sign-in" className="font-medium text-blue hover:underline">
      {chunks}
    </Link>
  );

  if (!code) {
    return (
      <div className="flex flex-col gap-6">
        <AuthHeading title={t("missingTitle")} description={t("missingBody")} />
        <p className="text-center text-body text-fg-2">{t.rich("alreadyActivated", { link: signInLink })}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading title={t("title")} description={t("description")} />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        {error && <FormAlert>{error}</FormAlert>}
        <FormField label={t("name")} error={errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} size="lg" autoComplete="name" autoFocus />}
        </FormField>
        <FormField label={t("email")} error={errors.email?.message}>
          {(props) => (
            <Input
              {...props}
              {...form.register("email")}
              type="email"
              size="lg"
              autoComplete="email"
              dir="ltr"
              className="text-start"
            />
          )}
        </FormField>
        <FormField label={t("password")} error={errors.password?.message}>
          {(props) => (
            <div className="flex flex-col gap-2.5">
              <PasswordInput
                {...props}
                {...form.register("password")}
                size="lg"
                autoComplete="new-password"
                aria-describedby={[props["aria-describedby"], hintsId].filter(Boolean).join(" ")}
              />
              <PasswordHints id={hintsId} value={password} />
            </div>
          )}
        </FormField>
        <FormField label={t("confirm")} error={errors.confirm?.message}>
          {(props) => (
            <PasswordInput {...props} {...form.register("confirm")} size="lg" autoComplete="new-password" />
          )}
        </FormField>
        <FormField label={t("workspace")} helper={t("workspaceHelper")} error={errors.workspace?.message}>
          {(props) => (
            <Input
              {...props}
              {...form.register("workspace")}
              size="lg"
              autoComplete="organization"
              placeholder={t("workspacePlaceholder")}
            />
          )}
        </FormField>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          {t("submit")}
        </Button>
      </form>
      <p className="text-center text-body text-fg-2">{t.rich("haveAccount", { link: signInLink })}</p>
    </div>
  );
}
