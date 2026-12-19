import { getCanonicalUrl } from '../seo/canonical';
import { SITE } from '../site';
import type { SiteInfo } from '../settings/site-settings';

type OrganizationFacts = Pick<SiteInfo, 'name' | 'supportEmail' | 'supportPhone' | 'legalName' | 'registeredAddress' | 'social'>;

/**
 * Builds the Organization schema for structured JSON-LD data.
 * Pass the saved contact details (`site` from getSiteInfo); without it the built-in
 * defaults in lib/site.ts are used. Unknown facts (null) are left out.
 */
export function getOrganizationSchema(site: OrganizationFacts = SITE) {
  const homeUrl = getCanonicalUrl('/');
  const sameAs = [site.social.instagram, site.social.facebook].filter((u): u is string => Boolean(u));

  const contactPoint: Record<string, string> = {
    '@type': 'ContactPoint',
    email: site.supportEmail,
    contactType: 'customer service',
    areaServed: 'IN',
    availableLanguage: 'English',
  };
  if (site.supportPhone) contactPoint.telephone = site.supportPhone;

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${homeUrl}#organization`,
    name: site.name,
    ...(site.legalName ? { legalName: site.legalName } : {}),
    url: homeUrl,
    logo: {
      '@type': 'ImageObject',
      url: getCanonicalUrl('/Nomadica.jpg'),
      caption: `${site.name} logo`,
    },
    ...(sameAs.length ? { sameAs } : {}),
    ...(site.registeredAddress ? { address: site.registeredAddress } : {}),
    contactPoint: [contactPoint],
  };
}
