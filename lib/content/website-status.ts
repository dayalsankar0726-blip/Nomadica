// lib/content/website-status.ts
//
// "Your website right now" on the dashboard's first page: what customers see today, in a few
// words, and the page that changes it. Client-safe.
import { PAGE_BANNER_KEYS, DEFAULT_PAGE_BANNERS } from '@/lib/settings/page-banners';
import type { SiteSettings } from '@/lib/settings/site-settings';
import type { ContentSummary } from './overview';

export type StatusKey = 'home' | 'announcement' | 'look' | 'stock' | 'payments' | 'shipping' | 'journal' | 'videos';
export interface WebsiteStatus {
  key: StatusKey;
  label: string;
  /** What the website does now. */
  value: string;
  note: string;
  href: string;
  /** Worth a look, like products that have run out. */
  attention?: boolean;
}

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** `content` or `outOfStock` is null when it couldn't be loaded. */
export function websiteStatus({ settings, content, outOfStock }: {
  settings: Pick<SiteSettings, 'announcement' | 'brand' | 'banners' | 'stock' | 'payments' | 'rules'>;
  content: ContentSummary | null;
  outOfStock: number | null;
}): WebsiteStatus[] {
  const { announcement, brand, banners, stock, payments, rules } = settings;
  const looks =
    [brand.headerLogo, brand.footerLogo].filter(Boolean).length +
    PAGE_BANNER_KEYS.filter((k) => {
      const now = banners[k];
      const original = DEFAULT_PAGE_BANNERS[k];
      return now.image !== '' || now.text !== original.text || (now.title !== '' && now.title !== original.title);
    }).length;
  const hides = stock.soldOut === 'hide';
  const freeAlways = rules.shippingFee === 0 || rules.freeShippingThreshold === 0;

  return [
    {
      key: 'home', label: 'Home page', href: '/admin/home-page',
      value: content ? `${count(content.sections - content.hiddenSections, 'section')} showing` : 'Sections and banners',
      note: content?.hiddenSections ? `${content.hiddenSections} hidden` : 'Slideshow, products, stories',
    },
    {
      key: 'announcement', label: 'Announcement bar', href: '/admin/appearance',
      value: announcement.on && announcement.text ? 'On' : 'Off',
      note: announcement.on && announcement.text ? announcement.text : 'Show an offer above the header',
    },
    {
      key: 'look', label: 'Logo & banners', href: '/admin/appearance',
      value: looks ? `${looks} changed` : 'Original look',
      note: 'Logos, page pictures and headings',
    },
    {
      key: 'stock', label: 'Out of stock', href: '/admin/inventory',
      value: outOfStock === null ? 'Open to see stock' : outOfStock === 0 ? 'Nothing sold out' : count(outOfStock, 'product'),
      note: hides ? 'Hidden from the website' : 'Shown with a Sold out label',
      attention: !!outOfStock,
    },
    {
      key: 'payments', label: 'Payments', href: '/admin/website-details',
      value: payments.cod ? 'Online + cash' : 'Online only',
      note: payments.cod ? 'Cash on delivery is on' : 'Cash on delivery is off',
    },
    {
      key: 'shipping', label: 'Shipping & returns', href: '/admin/website-details',
      value: freeAlways ? 'Free shipping' : `${rupees(rules.shippingFee)} shipping`,
      note: [freeAlways ? null : `Free from ${rupees(rules.freeShippingThreshold)}`, rules.returnDays ? `${rules.returnDays}-day returns` : 'No returns'].filter(Boolean).join(' · '),
    },
    { key: 'journal', label: 'Journal', href: '/admin/articles', value: 'Articles', note: 'Write, publish or hide stories' },
    {
      key: 'videos', label: 'Inspiration', href: '/admin/videos',
      value: content ? count(content.videos, 'video') : 'Travel videos', note: 'YouTube films on the website',
    },
  ];
}
