// lib/settings/site-settings.ts
//
// "Website details" the store owner edits in the dashboard (Settings → Website details):
// contact details, shop rules (shipping fee, free-shipping amount, return window, delivery
// times), the order collections appear in, and what happens to sold-out products (set on the
// Inventory page). Saved in Shopify as one shop metafield
// (namespace "nomadica", key "site_settings", JSON), so Shopify stays the single source.
//
// Client-safe: types, defaults and validation only. Read them with getSiteSettings() on the
// server (lib/settings/server.ts) or useSiteSettings() in client components.
import { z } from 'zod';
import { POLICY, SITE } from '@/lib/site';

export const SETTINGS_NAMESPACE = 'nomadica';
export const SETTINGS_KEY = 'site_settings';
export const SETTINGS_TAG = 'content:settings';

/** The main collections, in the order the site has always shown them. */
export const DEFAULT_COLLECTION_ORDER = [
  'destination-collection',
  'wildlife-and-safari',
  'adventure-and-trekking-collections',
  'travel-quotes',
  'beach-vibes',
];

const text = (max: number) => z.string().trim().max(max);
/** Empty text means "not known yet": the site hides it. */
const optional = (max: number) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), text(max).nullable());
const days = z.string().trim().regex(/^\d{1,2}(\s*[–-]\s*\d{1,2})?$/, 'Use a number of days like 3 or a range like 4–7').transform((v) => v.replace(/\s*-\s*/, '–'));
const whole = (min: number, max: number, label: string) =>
  z.coerce.number({ message: `${label} must be a number` }).int(`${label} must be a whole number`).min(min, `${label} can’t be below ${min}`).max(max, `${label} can’t be above ${max}`);

export const SITE_SETTINGS_SCHEMA = z.object({
  contact: z.object({
    supportEmail: z.string().trim().email('Enter a valid support email'),
    supportPhone: optional(30),
    whatsappNumber: z.preprocess(
      (v) => (typeof v === 'string' ? (v.replace(/[^\d]/g, '') || null) : v),
      z.string().regex(/^\d{10,15}$/, 'WhatsApp number: 10 to 15 digits with the country code, like 919876543210').nullable(),
    ),
    supportResponse: text(60).min(1, 'Add how quickly support replies'),
    registeredAddress: optional(400),
    legalName: optional(160),
    gstin: z.preprocess(
      (v) => (typeof v === 'string' ? (v.trim().toUpperCase() || null) : v),
      z.string().regex(/^[0-9A-Z]{15}$/, 'A GSTIN has 15 letters and numbers').nullable(),
    ),
    instagram: optional(300).refine((v) => v === null || /^https:\/\/(www\.)?instagram\.com\//.test(v), 'Instagram link must start with https://instagram.com/'),
    facebook: optional(300).refine((v) => v === null || /^https:\/\/(www\.|m\.)?facebook\.com\//.test(v), 'Facebook link must start with https://facebook.com/'),
  }),
  rules: z.object({
    freeShippingThreshold: whole(0, 1_000_000, 'Free shipping amount'),
    shippingFee: whole(0, 10_000, 'Shipping fee'),
    returnDays: whole(0, 90, 'Return window'),
    damageReportHours: whole(1, 720, 'Damage report time'),
    processingDays: days,
    deliveryDays: days,
    refundDays: days,
  }),
  stock: z.object({
    /** Sold-out products on the website: "label" = shown faded with a Sold out label, "hide" = left out of lists. */
    soldOut: z.enum(['label', 'hide']),
  }),
  /** Collection handles in the order lists show them; others follow in Shopify's order. */
  collectionOrder: z.array(z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,254}$/)).max(250),
});

export type SiteSettings = z.infer<typeof SITE_SETTINGS_SCHEMA>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  contact: {
    supportEmail: SITE.supportEmail,
    supportPhone: SITE.supportPhone,
    whatsappNumber: SITE.whatsappNumber,
    supportResponse: SITE.supportResponse,
    registeredAddress: SITE.registeredAddress,
    legalName: SITE.legalName,
    gstin: SITE.gstin,
    instagram: SITE.social.instagram,
    facebook: SITE.social.facebook,
  },
  rules: {
    freeShippingThreshold: POLICY.freeShippingThreshold,
    shippingFee: POLICY.shippingFee,
    returnDays: POLICY.returnDays,
    damageReportHours: POLICY.damageReportHours,
    processingDays: POLICY.processingDays,
    deliveryDays: POLICY.deliveryDays,
    refundDays: POLICY.refundDays,
  },
  stock: { soldOut: 'label' },
  collectionOrder: DEFAULT_COLLECTION_ORDER,
};

/**
 * Saved settings over the defaults. A saved value that no longer passes the rules (or a
 * missing one) falls back to the default for that group, so the site never breaks.
 */
export function mergeSiteSettings(raw: unknown): SiteSettings {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const group = <K extends keyof SiteSettings>(key: K): SiteSettings[K] => {
    const shape = SITE_SETTINGS_SCHEMA.shape[key];
    const value = obj[key];
    const merged = value && typeof value === 'object' && !Array.isArray(value)
      ? { ...(DEFAULT_SITE_SETTINGS[key] as object), ...(value as object) }
      : value ?? DEFAULT_SITE_SETTINGS[key];
    const parsed = shape.safeParse(merged);
    return (parsed.success ? parsed.data : DEFAULT_SITE_SETTINGS[key]) as SiteSettings[K];
  };
  return { contact: group('contact'), rules: group('rules'), stock: group('stock'), collectionOrder: group('collectionOrder') };
}

// ---------------------------------------------------------------------------
// The shapes most pages already use (SITE / POLICY), filled from the settings.
// ---------------------------------------------------------------------------

export type SiteInfo = {
  name: string;
  domain: string;
  supportEmail: string;
  supportResponse: string;
  demoPreview: boolean;
  supportPhone: string | null;
  whatsappNumber: string | null;
  registeredAddress: string | null;
  legalName: string | null;
  gstin: string | null;
  cin: string | null;
  grievanceOfficer: { name: string; email: string; phone?: string } | null;
  social: { instagram: string | null; facebook: string | null };
};

export type PolicyInfo = {
  returnDays: number;
  damageReportHours: number;
  shippingFee: number;
  freeShippingThreshold: number;
  processingDays: string;
  deliveryDays: string;
  refundDays: string;
  shipsInternationally: boolean;
};

export function siteInfo(s: SiteSettings): SiteInfo {
  const c = s.contact;
  return {
    ...SITE,
    supportEmail: c.supportEmail,
    supportResponse: c.supportResponse,
    supportPhone: c.supportPhone,
    whatsappNumber: c.whatsappNumber,
    registeredAddress: c.registeredAddress,
    legalName: c.legalName,
    gstin: c.gstin,
    social: { instagram: c.instagram, facebook: c.facebook },
  };
}

export function policyInfo(s: SiteSettings): PolicyInfo {
  return { ...POLICY, ...s.rules };
}

/** Sorts collections by the saved order; any not in it follow in their original order. */
export function sortByCollectionOrder<T extends { handle?: string }>(collections: T[], order: string[]): T[] {
  const rank = (h?: string) => {
    const i = order.indexOf(h ?? '');
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return collections.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c.handle) - rank(b.c.handle) || a.i - b.i).map((x) => x.c);
}
