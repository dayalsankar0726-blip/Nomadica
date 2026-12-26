"use client";
// Gives client components the current "Website details" (contact, shop rules, collection
// order). The root layout reads them on the server and passes them in.
import { createContext, useContext, useMemo } from "react";
import {
  DEFAULT_SITE_SETTINGS, policyInfo, siteInfo,
  type PolicyInfo, type SiteInfo, type SiteSettings,
} from "./site-settings";

type Value = { settings: SiteSettings; site: SiteInfo; policy: PolicyInfo };

const Ctx = createContext<Value>({
  settings: DEFAULT_SITE_SETTINGS,
  site: siteInfo(DEFAULT_SITE_SETTINGS),
  policy: policyInfo(DEFAULT_SITE_SETTINGS),
});

export function SiteSettingsProvider({ settings, children }: { settings: SiteSettings; children: React.ReactNode }) {
  const value = useMemo(() => ({ settings, site: siteInfo(settings), policy: policyInfo(settings) }), [settings]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** { site, policy, settings }: same shapes as SITE / POLICY, but the saved values. */
export function useSiteSettings(): Value {
  return useContext(Ctx);
}
