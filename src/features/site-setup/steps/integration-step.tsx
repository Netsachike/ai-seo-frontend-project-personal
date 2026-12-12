"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Site } from "@/types/types";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import {
  PUBLISHING_FIELDS,
  PUBLISHING_PLATFORMS,
  connectionPayload,
  type ApiPublishingPlatform,
} from "@/features/publishing/forms";
import { manualBuilderOf } from "@/features/integrations/connections";
import { ConnectionTestError, useCreateConnection, usePublishingConnections } from "@/features/publishing/hooks";
import { useRssFeed } from "@/features/publishing/rss";
import { startWixConnect } from "@/features/publishing/wix";
import { startWpcomConnect } from "@/features/publishing/wpcom";
import { usePlanGate } from "@/features/account/use-plan-gate";
import { WpcomSitePicker, useWpcomAuthorization } from "@/features/publishing/wpcom-site-picker";
import { SelectField } from "@/components/forms/select-field";
import { ShopifyTokenGenerator } from "@/features/publishing/shopify-token-generator";
import { FormField } from "@/components/forms/form-field";
import { PasswordInput } from "@/components/forms/password-input";
import { IntegrationTile } from "@/components/brand/integration-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dur, ease } from "../motion";
import { patchDraft } from "../store";
import { StepHeading } from "./step-heading";
import { ConnectGuide } from "@/components/integrations/connect-guide";
import { FeedLinks } from "@/components/integrations/feed-links";
import { WebhookConnect } from "@/components/integrations/webhook-connect";
import { LovableConnect } from "@/components/integrations/lovable-connect";
import { useConnectReturn } from "@/components/integrations/connect-dialog";
import { setupPath } from "../steps";

/**
 * The API platforms, then:
 * - Make: a webhook, saved and tested as a connection; articles publish to it from the article page;
 * - RSS: the site's private feed, which other tools read;
 * - Lovable is one of the API platforms: two prompts (the second unlocks once the site URL is in), then
 *   its RANKOYA_API_KEY, in a form of its own (LovableConnect);
 * - a Next.js app and any other site: copy and paste (a
 *   `manual` connection, active straight away). Rankoya prepares each article
 *   to paste in.
 */
export const PUBLISH_PLATFORMS = [
  ...PUBLISHING_PLATFORMS,
  "make",
  "rss",
  // Lovable is an API platform now (in PUBLISHING_PLATFORMS): a setup prompt, then its URL and RANKOYA_API_KEY.
  // Replit's API needs a paid plan; hidden for now.
  // "replit",
  "nextjs",
  "manual",
] as const;
export type PublishPlatform = (typeof PUBLISH_PLATFORMS)[number];
type CopyPastePlatform = "nextjs" | "manual"; // | "replit" (hidden for now)
const isCopyPaste = (p: PublishPlatform | null): p is CopyPastePlatform => p === "nextjs" || p === "manual";
/** Set up in their own panel (a webhook to send to, a feed to create), with no connection to save. */
type SelfServePlatform = "make" | "rss";
const isSelfServe = (p: PublishPlatform | null): p is SelfServePlatform => p === "make" || p === "rss";

/** WordPress is one card: self-hosted connects with an application password, WordPress.com signs in. */
type WordpressHosting = "selfHosted" | "wordpressCom";

const MONOGRAMS: Record<PublishPlatform, string> = {
  wordpress: "WP",
  shopify: "SH",
  webflow: "WF",
  wix: "WX",
  ghost: "GH",
  make: "MK",
  rss: "RSS",
  lovable: "LV",
  // replit: "RP",
  nextjs: "N",
  manual: "</>",
};

/**
 * Step 6. Where finished articles go: a publishing connection created (and,
 * for API platforms, tested) through the backend. Optional: without one,
 * articles wait in Rankoya to be copied and pasted.
 */
export function IntegrationStep({ site, onContinue }: { site: Site; onContinue: () => void }) {
  const t = useTranslations("siteSetup.integration");
  const tFields = useTranslations("integrations.fields");
  const tToken = useTranslations("integrations.shopifyToken");
  const tWix = useTranslations("integrations.wixApp");
  const tPlaceholders = useTranslations("integrations.placeholders");
  const connections = usePublishingConnections(site.id);
  const create = useCreateConnection(site.id);
  const existing = connections.data?.find((c) => c.status === "active");
  const [choice, setChoice] = React.useState<PublishPlatform | null>(null);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [hosting, setHosting] = React.useState<WordpressHosting>("selfHosted");
  const [redirecting, setRedirecting] = React.useState(false);
  // Back from installing the Wix app: toast the result (?connected=wix / ?error=<message>) and refresh.
  useConnectReturn(site.id);
  // Back from WordPress.com sign-in: the site still has to be picked.
  const wpcom = useWpcomAuthorization(site.id);
  // Make and the feed save no connection: a delivered test, or an existing feed, is what lets the user continue.
  const rss = useRssFeed(site.id);
  const [makeDelivered, setMakeDelivered] = React.useState(false);
  const gate = usePlanGate();
  // A new site has no connections yet, so this only stops plans with no publishing or integrations (Free).
  const planAllows = () => gate.guardLimit("publishingSites", 0) && gate.guardLimit("integrations", 0);
  const connected: PublishPlatform | null = existing
    ? existing.method === "manual"
      ? (manualBuilderOf(existing) ?? (existing.platform === "nextjs" ? "nextjs" : "manual"))
      : existing.platform === "wordpress_com"
        ? "wordpress"
        : (existing.platform as PublishPlatform)
    : null;

  const [resumed, setResumed] = React.useState(false);
  if (wpcom.auth && !resumed && !connected) {
    setResumed(true);
    setChoice("wordpress");
    setHosting("wordpressCom");
  }

  const isWpcom = choice === "wordpress" && hosting === "wordpressCom";
  const fields = choice && !isCopyPaste(choice) && !isSelfServe(choice) && !isWpcom ? PUBLISHING_FIELDS[choice] : [];
  const selfServeReady = (choice === "make" && makeDelivered) || (choice === "rss" && Boolean(rss.data?.exists));
  const canConnect = isCopyPaste(choice) || (fields.length > 0 && fields.every((f) => (values[f.key] ?? "").trim()));

  const signInWithWpcom = async () => {
    if (!planAllows()) return;
    setError(null);
    setRedirecting(true);
    try {
      await startWpcomConnect({ siteId: site.id, returnTo: setupPath(site.id, "integration") });
    } catch (err) {
      setError(getErrorMessage(err, t("failed")));
      setRedirecting(false);
    }
  };

  /** The backend returns Wix's installer link; its callback brings the user back to this step. */
  const installWix = async () => {
    if (!planAllows()) return;
    setError(null);
    setRedirecting(true);
    try {
      await startWixConnect({ siteId: site.id, returnTo: setupPath(site.id, "integration") });
    } catch (err) {
      setError(getErrorMessage(err, t("failed")));
      setRedirecting(false);
    }
  };

  const connect = (event: React.FormEvent) => {
    event.preventDefault();
    if (isWpcom) {
      if (!wpcom.auth) void signInWithWpcom();
      return;
    }
    if (!choice || !canConnect || isSelfServe(choice)) return;
    if (!planAllows()) return;
    setError(null);
    const name = t(`platform.${choice}.name`);
    const payload = isCopyPaste(choice)
      ? {
          name,
          platform: choice === "nextjs" ? ("nextjs" as const) : ("custom" as const),
          method: "manual" as const,
          // Replit (hidden for now): the tag that puts the connection on its own card.
          // ...(choice === "replit" ? { config: { provider: choice } } : {}),
        }
      : connectionPayload(choice as ApiPublishingPlatform, `${name} · ${site.domain}`, values);
    create.mutate(payload, {
      onSuccess: () =>
        patchDraft(site.id, { integration: { provider: choice, connectedAt: new Date().toISOString() } }),
      onError: (err) =>
        setError(
          err instanceof ConnectionTestError
            ? t("testFailed", { message: err.message })
            : getErrorMessage(err, t("failed")),
        ),
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <StepHeading title={t("title")} description={t("description")} />

      <div role="radiogroup" aria-label={t("platforms")} className="grid gap-3 sm:grid-cols-2">
        {PUBLISH_PLATFORMS.map((platform) => {
          const on = choice === platform;
          const isConnected = connected === platform;
          return (
            <button
              key={platform}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={Boolean(connected) && !isConnected}
              onClick={() => {
                setChoice(platform);
                if (platform !== "wordpress") setHosting("selfHosted");
                setValues(platform === "wordpress" ? { site_url: site.domain } : {});
                setError(null);
              }}
              className={cn(
                "flex items-center gap-3 rounded-xl border bg-surface p-4 text-start transition-[border-color,box-shadow] duration-200",
                on ? "border-fg shadow-[inset_0_0_0_1px_var(--text)]" : "border-border hover:border-border-strong",
                "disabled:pointer-events-none disabled:opacity-50",
              )}
            >
              <IntegrationTile monogram={MONOGRAMS[platform]} logo={platform} className="rounded-lg" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-h3 text-fg">{t(`platform.${platform}.name`)}</span>
                <span className="truncate text-small text-fg-3">
                  {isConnected ? t("connected") : t(`platform.${platform}.detail`)}
                </span>
              </span>
              {isConnected && <CheckIcon aria-hidden className="size-5 text-success" />}
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {/* Make and the feed have forms of their own, so they sit outside the connect form. */}
        {isSelfServe(choice) && !connected && (
          <motion.div
            key={choice}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
            className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
          >
            <p className="text-small text-fg-2">{t(`platform.${choice}.help`)}</p>
            {choice === "make" ? (
              <>
                <ConnectGuide provider="make" defaultOpen={false} />
                <WebhookConnect
                  provider="make"
                  site={site}
                  name={t("platform.make.name")}
                  onSaved={() => undefined}
                  onDelivered={() => {
                    setMakeDelivered(true);
                    patchDraft(site.id, { integration: { provider: "make", connectedAt: new Date().toISOString() } });
                  }}
                />
              </>
            ) : (
              <FeedLinks siteId={site.id} />
            )}
          </motion.div>
        )}
        {/* Lovable: two prompts and the key, with its own Connect (see LovableConnect). */}
        {choice === "lovable" && !connected && (
          <motion.div
            key={choice}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
            className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
          >
            <p className="text-small text-fg-2">{t("platform.lovable.help")}</p>
            <LovableConnect
              site={site}
              name={t("platform.lovable.name")}
              actionsClassName="justify-start"
              onConnected={() =>
                patchDraft(site.id, { integration: { provider: "lovable", connectedAt: new Date().toISOString() } })
              }
            />
            <ConnectGuide provider="lovable" defaultOpen={false} />
          </motion.div>
        )}
        {choice && !isSelfServe(choice) && choice !== "lovable" && !connected && (
          <motion.form
            key={choice}
            onSubmit={connect}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
            className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card"
          >
            {choice === "wordpress" && (
              <SelectField
                label={t("hosting.label")}
                value={hosting}
                onChange={(value) => {
                  setHosting(value as WordpressHosting);
                  setError(null);
                }}
                options={(["selfHosted", "wordpressCom"] as const).map((value) => ({
                  value,
                  label: t(`hosting.${value}`),
                  detail: t(`hosting.${value}Detail`),
                }))}
              />
            )}
            <p className="text-small text-fg-2">
              {isWpcom ? t("hosting.wordpressComHelp") : t(`platform.${choice}.help`)}
            </p>
            <ConnectGuide provider={isWpcom ? "wordpressCom" : choice} defaultOpen={false} />
            {isWpcom && wpcom.auth && (
              <WpcomSitePicker
                auth={wpcom.auth}
                onDone={(_, failure) => {
                  wpcom.done();
                  if (failure) {
                    setError(t("testFailed", { message: failure }));
                    return;
                  }
                  patchDraft(site.id, {
                    integration: { provider: "wordpress", connectedAt: new Date().toISOString() },
                  });
                }}
              />
            )}
            {choice === "shopify" && (
              <ShopifyTokenGenerator
                onToken={(token) =>
                  setValues((prev) => ({ ...prev, store_domain: token.storeDomain, access_token: token.accessToken }))
                }
              />
            )}
            {fields.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => {
                  const value = values[field.key] ?? "";
                  const set = (next: string) => setValues((prev) => ({ ...prev, [field.key]: next }));
                  return (
                    <FormField
                      key={field.key}
                      label={tFields(field.label)}
                      helper={choice === "shopify" && field.key === "access_token" ? tToken("tokenHelper") : undefined}
                    >
                      {(props) =>
                        field.input === "secret" ? (
                          <PasswordInput
                            {...props}
                            dir="ltr"
                            autoComplete="off"
                            placeholder={field.placeholder ? tPlaceholders(field.placeholder) : undefined}
                            value={value}
                            onChange={(e) => set(e.target.value)}
                          />
                        ) : (
                          <Input
                            {...props}
                            dir="ltr"
                            autoComplete="off"
                            inputMode={field.input === "url" ? "url" : undefined}
                            placeholder={field.placeholder ? tPlaceholders(field.placeholder) : undefined}
                            value={value}
                            onChange={(e) => set(e.target.value)}
                          />
                        )
                      }
                    </FormField>
                  );
                })}
              </div>
            )}
            {/* Wix: install Rankoya's Wix app; the API-key fields are off for now (PUBLISHING_FIELDS.wix). */}
            {choice === "wix" && (
              <Button
                type="button"
                variant="primary"
                className="self-start"
                loading={redirecting}
                onClick={() => void installWix()}
              >
                {tWix("install")}
              </Button>
            )}
            {error && (
              <p role="alert" className="text-small text-danger">
                {error}
              </p>
            )}
            {!(isWpcom && wpcom.auth) && choice !== "wix" && (
              <Button
                type="submit"
                variant="primary"
                loading={create.isPending || redirecting}
                disabled={!isWpcom && !canConnect}
                className="self-start"
              >
                {isWpcom ? t("hosting.continue") : t("connect")}
              </Button>
            )}
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mt-2 flex flex-col gap-3">
        <Button
          variant="primary"
          size="lg"
          disabled={!connected && !selfServeReady}
          onClick={() => {
            if (!connected && choice === "rss") {
              patchDraft(site.id, { integration: { provider: "rss", connectedAt: new Date().toISOString() } });
            }
            onContinue();
          }}
        >
          {t("continue")}
        </Button>
        {!connected && !selfServeReady && (
          <Button variant="secondary" size="lg" disabled={create.isPending} onClick={onContinue}>
            {t("skip")}
          </Button>
        )}
      </div>
    </div>
  );
}
