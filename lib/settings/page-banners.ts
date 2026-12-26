// lib/settings/page-banners.ts
//
// The pages whose top banner (picture, heading and short text) the dashboard edits under
// "Logo & banners", with what each one shows until someone changes it. Client-safe.

export const PAGE_BANNER_KEYS = ['shop', 'newArrivals', 'bestSellers', 'collections', 'collection', 'search', 'journal', 'inspiration', 'about'] as const;
export type PageBannerKey = (typeof PAGE_BANNER_KEYS)[number];
/** Empty image or title = the built-in one. Empty text = no text. */
export type PageBanner = { title: string; text: string; image: string };

export interface PageBannerInfo {
  key: PageBannerKey;
  label: string;
  /** Page to open from the dashboard; null when there are many. */
  path: string | null;
  /** The built-in picture. */
  image: string;
  title: string;
  text: string;
  /** Which boxes the dashboard shows. */
  editTitle: boolean;
  editText: boolean;
  help?: string;
}

export const PAGE_BANNERS: readonly PageBannerInfo[] = [
  { key: 'shop', label: 'Shop All', path: '/shop', image: '/shop-header.jpg', title: 'All Products', text: 'Explore', editTitle: true, editText: true },
  { key: 'newArrivals', label: 'New Arrivals', path: '/shop/new-arrivals', image: '/shop-header.jpg', title: 'New Arrivals', text: 'Just in', editTitle: true, editText: true },
  { key: 'bestSellers', label: 'Best Sellers', path: '/shop/best-sellers', image: '/shop-header.jpg', title: 'Best Sellers', text: 'Most loved', editTitle: true, editText: true },
  { key: 'collections', label: 'Collections', path: '/shop/collections', image: '/Map.jpg', title: 'Discover by Collections', text: 'Curated Series', editTitle: true, editText: true, help: 'The picture fills the whole page behind the collections and is lightened so the text stays readable.' },
  { key: 'collection', label: 'Each collection’s own page', path: null, image: '/shop-header.jpg', title: '', text: 'Collection', editTitle: false, editText: true, help: 'One picture for all collection pages. The heading is always the collection’s name.' },
  { key: 'search', label: 'Search', path: '/shop/search', image: '/shop-header.jpg', title: 'What are you looking for?', text: '', editTitle: true, editText: false },
  { key: 'journal', label: 'Journal', path: '/journal', image: '/journal-banner.jpg', title: 'Journal', text: 'Travel stories, destination guides and notes from the road.', editTitle: true, editText: true },
  { key: 'inspiration', label: 'Inspiration', path: '/brand/story', image: '/Shorts Banner.jpg', title: 'Travel inspiration', text: 'A collection of travel films from creators on YouTube, picked to spark ideas for your next trip. Each video is credited to its creator.', editTitle: true, editText: true, help: 'The heading and text sit below the picture.' },
  { key: 'about', label: 'About', path: '/brand/about', image: '/About-us.jpg', title: '', text: 'Where wanderlust meets timeless design', editTitle: false, editText: true, help: 'The heading and the story are edited in Help & policy pages → About.' },
];

const info = (key: PageBannerKey) => PAGE_BANNERS.find((p) => p.key === key)!;

export const DEFAULT_PAGE_BANNERS = Object.fromEntries(
  PAGE_BANNERS.map((p) => [p.key, { title: p.title, text: p.text, image: '' }]),
) as Record<PageBannerKey, PageBanner>;

/** What a page shows: the saved banner, with the built-in picture and heading where empty. */
export function pageBanner(banners: Record<PageBannerKey, PageBanner>, key: PageBannerKey): PageBanner {
  const b = banners[key];
  return { title: b.title || info(key).title, text: b.text, image: b.image || info(key).image };
}

/** A picture address as a CSS background, safely quoted. */
export const cssImage = (src: string) => `url(${JSON.stringify(src)})`;

/**
 * The CSS background behind a banner's dark heading. Uploaded pictures are lightened so the
 * heading stays readable on any photo; the built-in ones are already pale (except the map).
 */
export function bannerBackground(banners: Record<PageBannerKey, PageBanner>, key: PageBannerKey): string {
  const picture = cssImage(pageBanner(banners, key).image);
  return banners[key].image || key === 'collections' ? `linear-gradient(#faf9f7a6, #faf9f7a6), ${picture}` : picture;
}
