# Subscription tiers: reintroduction checklist

Source: `docs/Rankoya_Subscription_Tiers_5934.pdf`. The tiers are Rankoya's plans everywhere, sold one-time through **Paddle** and through **AppSumo** (License Tier 1/2/3).

**Scope: frontend only.** Our job is to read the user's plan, show an upgrade modal when they hit a restriction, and block the action on our side. The backend does not enforce plans today (see "Backend findings"), so the frontend block is the only one for now.

## Tier mapping

| License | Plan key (code) | Label | Default price (one-time) |
| --- | --- | --- | --- |
| — | `free` | Free | — |
| Tier 1 | `professional` | Professional (was "Growth") | $39 |
| Tier 2 | `agency` | Agency | $139 |
| Tier 3 | `reseller` | Enterprise | $239 |

All prices are **one-time**, including the White Label add-ons. Paddle price is used when available; otherwise the default above.

## Entitlements

| Feature | Free | T1 Professional | T2 Agency | T3 Enterprise | Meaning / where |
| --- | --- | --- | --- | --- | --- |
| AI visibility tracking | ✗ | ✓ | ✓ | ✓ | `[brand]/visibility` |
| Google rank tracking | ✗ | ✓ | ✓ | ✓ | `[brand]/rankings` |
| Keyword research | ✗ | ✓ | ✓ | ✓ | `[brand]/keywords` |
| Competitor analysis | ✗ | ✓ | ✓ | ✓ | `[brand]/competitors` |
| AI SEO assistant | ✗ | ✗ | ✓ | ✓ | Ask Rankoya drawer + `[brand]/agent` |
| AI content generation | ✗ | ✓ | ✓ | ✓ | `[brand]/articles` (generate) |
| Content planning | ✗ | ✗ | ✗ | ✓ | `[brand]/calendar` |
| Website publishing | 0 | 1 | 2 | Unlimited | **Sites the user can publish articles to** |
| Custom domain | ✗ | ✗ | ✗ | ✓ (or White Label add-on) | custom domain / DNS dialogs |
| Agency | ✗ | ✗ | ✓ | ✓ | `/agency` |
| Reseller | ✗ | ✗ | ✗ | ✓ | `/resellers` |
| Team members | 1 | 1 | 1 | Unlimited | `settings/team-tab.tsx` |
| Integrations | 0 | 1 | 2 | Unlimited | **Connected at the same time** |
| Websites | 1 | 1 | 2 | Unlimited | **Connected at the same time** |

**Free** = one level below Professional: 1 website, nothing else. Every Professional feature opens the upgrade modal. The source of truth is `src/config/entitlements.ts`.

**White Label rule:** custom domain and White Label configuration unlock when the user is on **Enterprise** OR owns the **White Label add-on** (`reseller_seats`). Enterprise includes White Label.

**Credits:** tiers sit alongside the credit wallet. Tiers decide *what* a user can do and *how many* sites, integrations and articles they get; credits still pay for each AI/API action. A user can pass a tier gate and still be stopped by "insufficient credits", and the reverse. Both prompts must exist and stay separate.

---

## 1. Single source of truth

- [x] `src/config/entitlements.ts`: `PLAN_ENTITLEMENTS: Record<PlanName, Entitlements>` with booleans and numeric limits (`null` = unlimited), matching the table above.
- [ ] Helpers in `src/lib/plan-core.ts` (no UI imports, so `proxy.ts` can use them):
  - [ ] `getEntitlements(session)`: admins get everything; otherwise the active plan's row.
  - [ ] `can(session, feature)` for booleans.
  - [ ] `limitFor(session, resource)` and `isAtLimit(session, resource, used)` for `websites`, `publishingSites`, `integrations`, `teamMembers`.
  - [ ] `canUseWhiteLabel(session)` = Enterprise OR active `reseller_seats` add-on (reuse `hasWhiteLabel` from `lib/subscription.ts`).
- [ ] `getActivePlan`: when there is no paid Paddle subscription, fall back to the active AppSumo license (`appsumo_license.tier` 1/2/3 → professional/agency/reseller; ignore `status !== "active"`).
- [ ] Rebuild `canUseAgencyResources` / `canUseResellerConsole` on the table.

## 2. Rename "Growth" to "Professional"

- [x] `en.json` → `account.plans.professional.label` / `short`: "Growth" → "Professional" / "Pro".
- [x] `en.json` → `account.upgrade.features.everythingGrowth` → `everythingProfessional`. The plan cards now build "Everything in {plan}" from `tierFeatures.everythingIn`.
- [x] `src/lib/mocks/types.ts`: `PlanTier` `"growth"` → `"professional"`; comment "e.g. Growth" → "e.g. Professional".
- [ ] `ar.json`: add the `account.plans.*` labels (currently missing; falls back to English).
- [ ] Docs (`docs/*.md`, `PRODUCT.md`): replace the Growth plan name.
- [ ] Leave non-plan "growth" alone: overview `GROWTH_STEPS` / `overview.growth`, the setup growth chart, "Your growth plan".

## 3. Prices and Paddle (one-time, Paddle first, hardcoded fallback)

- [x] `src/lib/paddle-config.ts`: one-time price IDs for plans (`PLAN_PRICE_IDS`), White Label licences, Remove Branding and credit packs (`CREDIT_PACK_PRICE_IDS`). Removed the monthly/annual plan IDs and the old funnel offers (Core, Commercial, Autopilot, Whitelabel, Bundle, Mega Bundle).
- [x] `.env.example`: `NEXT_PUBLIC_PADDLE_PROFESSIONAL` / `_AGENCY` / `_ENTERPRISE`, the White Label and Remove Branding IDs, `_CREDIT_PACK_S/M/L/XL/IN_APP`.
- [x] `src/config/pricing.ts`: `PLAN_PRICES` 39 / 139 / 239; `CREDIT_PACKS` defaults from the funnel spec; White Label prices left `null`.
- [x] `src/features/account/use-paddle-prices.ts`: Paddle `PricePreview` for every configured ID; falls back to the hardcoded price when the ID is empty, Paddle isn't configured, or the preview fails.
- [x] Upgrade page: monthly/annual toggle removed, every card says "one-time", lower plans show "Included in your plan" (no downgrades). Accounts still on a legacy monthly/yearly Paddle plan are asked to stop renewals before checkout.
- [x] Credit packs tab with a card per pack, "Coming soon" until `CREDIT_PACKS_ON_SALE` is true.
- [ ] Paddle dashboard: create the one-time prices and fill the env vars (sandbox, then production).
- [ ] Settings → Subscriptions: hide renewal date and "Cancel plan" for one-time plans.

## 4. Upgrade page content

- [x] Rebuild the `PLANS` feature lists from `PLAN_ENTITLEMENTS` so the page and the gates can't disagree.
- [x] New strings in `en.json` (`tierFeatures`, `limits`, `creditPacks`): "1 website / 2 websites / Unlimited websites", "1 / 2 / Unlimited integrations", "1 / 2 / Unlimited published articles", "1 team member / Unlimited team members", "AI SEO assistant", "Content planning", "Custom domain", "White Label included" (Enterprise).
- [ ] `?highlight=<feature>` query param, so the upgrade modal can deep-link and the page highlights the cheapest plan that unlocks it.

## 5. Upgrade modal (shared)

- [ ] `src/components/account/upgrade-dialog.tsx`: props `feature` or `resource` (+ `used` / `limit`). It shows what's blocked, the cheapest tier that unlocks it with its price, and buttons "See plans" (`/upgrade?highlight=…`) and "Not now".
- [ ] `useUpgradeGate()` hook: `guard(feature)` / `guardLimit(resource, used)` returns `true` to proceed, or opens the modal and returns `false`. One mount in the app layout.
- [ ] Copy is separate from the credit top-up prompt ("You've used your 1 website on Professional" vs "Not enough credits").
- [ ] Admins never see it.

## 6. Gates: features (modal on action, locked state on page)

- [ ] `/agency`: re-enable the gate at `agency-view.tsx:166` (Agency+).
- [ ] `/resellers`: re-enable the gate at `resellers-view.tsx:33` (Enterprise).
- [ ] AI SEO assistant (Agency+): the Ask Rankoya drawer trigger opens the modal; `[brand]/agent` shows `LockedState`.
- [ ] Content planning (Enterprise): `[brand]/calendar` shows `LockedState`; "Add to calendar" / "Plan content" buttons elsewhere open the modal.
- [ ] Custom domain / White Label (Enterprise OR add-on, via `canUseWhiteLabel`): restore the commented checks in `workspaces-tab.tsx:105`, `workspace-site-view.tsx:111`, `upgrade-view.tsx:181` and the configure-white-label / DNS dialogs.
- [ ] Sidebar (`app-sidebar.tsx` / `nav.ts`): keep gated items visible with a lock icon; clicking opens the modal.

## 7. Gates: counted limits (block at the limit and open the modal)

- [ ] **Websites** (connected at once): "Add site" on `/sites`, workspace pages and site setup. Count = current sites; deleting a site frees a slot.
- [ ] **Integrations** (connected at once): connect buttons in `integrations-view.tsx` / `integration-details-view.tsx` (incl. the Lovable / WordPress connect flows). Count = currently connected integrations; disconnecting frees a slot.
- [ ] **Website publishing** (sites with publishing set up): connecting a CMS / publishing destination to a site, and the publish action in `article-view.tsx` for a site beyond the limit. Count = sites with a publishing connection.
- [ ] **Team members**: invite button in `settings/team-tab.tsx`.
- [ ] Show "x of y used" next to each limited action, and on Settings → Subscriptions as a usage summary.
- [ ] Counts come from existing list endpoints (sites, integrations, articles with status published, team). If an endpoint has no count, use the list length; no mock numbers.

## 8. Route blocking

- [ ] `src/proxy.ts`: redirect `/resellers`, `/agency` and `[brand]/calendar` to `/upgrade?highlight=…` when not entitled.
- [ ] Downgrade or over-limit case (for example an AppSumo downgrade from Tier 2 to Tier 1 with 2 sites): keep existing items readable; block only adding new ones.

## 9. Session, admin, reseller

- [ ] Plan badge (`profile-menu.tsx`, `app-sidebar.tsx`, `settings/subscriptions-tab.tsx`) shows the tier label, including AppSumo users.
- [ ] Admin license dialog: show "Tier 1 · Professional" instead of the bare number.
- [ ] Reseller client accounts are created on `professional` (`ResellerController::addSubscription`): they get Tier 1 limits. Confirm that's intended.

## 10. Verify

- [ ] `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- [ ] Manual pass as Free, T1, T2, T3, White Label add-on without Enterprise, and admin. Check every gate, and every limit at its boundary (T1: 1st site OK, 2nd opens the modal). Check upgrade prices with and without Paddle price IDs.

---

## Backend findings (`ai-seo-project`, checked 2026-12-09)

- Sign-up (`AuthService::register`) creates a `free` subscription: `status: true`, `type: lifetime`. A user with no subscription row is reported as `{ plan: "free" }` (`User::getSubscriptions`).
- **No plan or tier checks exist anywhere.** Sites, integrations, publishing, team, content planner, Copilot, agency, reseller and custom domain endpoints all work the same for Free and paid users. The only middleware is `admin`.
- The only real block is the **credit wallet** (`ApiCreditBillingService`): new wallets start at 0 credits, and only keyword suggestions and SERP research spend credits (`insufficient_api_credits`). So a Free user with no credits can't run those two, and nothing else is limited.
- The reseller account limit check in `ResellerController` is commented out.
- AppSumo: `User` reads `appsumoLicense`, but this repo has no AppSumo routes, model or tier → plan mapping, so a license tier does not change the user's subscription on the backend. The frontend must read `appsumo_license.tier` itself (section 1).
- For the backend team later: enforce the same table server-side, since the frontend block relies on an editable cookie.

## Decisions (2026-12-09)

- Tiers are the plans for Paddle and AppSumo alike; all prices are one-time, White Label add-ons included.
- Free = 1 website; every Professional feature prompts an upgrade.
- Website publishing = number of sites the user can publish to (1 / 2 / unlimited).
- Custom domain / White Label setup = Enterprise OR the White Label add-on.
- Tiers run alongside credits; credits still pay for actions.
- Agency gets 1 team member (confirmed).
- Old funnel offers dropped; credit pack cards exist but aren't on sale yet.

## Open questions

1. **White Label add-on prices:** parked for now.
2. **Upgrading between one-time plans:** Paddle charges the full price of the higher plan (Professional → Agency pays $139, not the $100 difference). Is that intended, or should there be upgrade prices?
3. **Backend:** it must store the plan bought through Paddle as `professional` / `agency` / `reseller` from the checkout's `customData.userId`. No Paddle webhook exists in `ai-seo-project` yet.
