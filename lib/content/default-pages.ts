// lib/content/default-pages.ts
//
// The website's information pages (About, Sustainability, FAQ) and store policies (Privacy,
// Returns & refunds, Shipping, Terms) as the dashboard edits them under "Pages & policies".
//
// Where the text lives: in Shopify. Policies are Shopify's own store policies; the pages are
// Shopify Pages with the handles below. Until something is saved there, each page shows the
// built-in text in this file. The built-in text is written in the Articles editor's simple
// format (lib/content/articles.ts: "## Heading", "- item", "**bold**", "[link](/path)"), so the
// dashboard can prefill its editor with exactly what the website shows today.
//
// The shop rules in the text (fees, days) and the contact details come from Website details,
// so the built-in text always matches what checkout charges.
//
// Client-safe: no server-only imports.
import { z } from 'zod';
import type { PolicyInfo, SiteInfo } from '@/lib/settings/site-settings';
import { policyFacts } from '@/components/support/policyFacts';

/** Cache tag for everything read from Shopify for these pages. Saving expires it. */
export const PAGES_TAG = 'content:pages';

export type PolicyType = 'PRIVACY_POLICY' | 'REFUND_POLICY' | 'SHIPPING_POLICY' | 'TERMS_OF_SERVICE';
export type PageHandle = 'about' | 'sustainability' | 'faq';
export type SitePageKey = 'about' | 'sustainability' | 'faq' | 'privacy-policy' | 'return-policy' | 'shipping-policy' | 'terms';

interface BaseDef {
  key: SitePageKey;
  /** Name in the dashboard. */
  label: string;
  /** Where it is on the website. */
  path: string;
  /** One line for the dashboard list. */
  description: string;
}
export interface PageDef extends BaseDef { kind: 'page'; handle: PageHandle }
export interface PolicyDef extends BaseDef { kind: 'policy'; policyType: PolicyType }
export type SitePageDef = PageDef | PolicyDef;

export const SITE_PAGES: readonly SitePageDef[] = [
  { key: 'about', kind: 'page', handle: 'about', label: 'About', path: '/brand/about', description: 'Your story, values and why customers should choose you.' },
  { key: 'sustainability', kind: 'page', handle: 'sustainability', label: 'Sustainability', path: '/brand/sustainability', description: 'How you make your products.' },
  { key: 'faq', kind: 'page', handle: 'faq', label: 'FAQ', path: '/support/faq', description: 'Questions and answers about orders, shipping and returns.' },
  { key: 'privacy-policy', kind: 'policy', policyType: 'PRIVACY_POLICY', label: 'Privacy policy', path: '/support/privacy-policy', description: 'What customer data you collect and how you use it.' },
  { key: 'return-policy', kind: 'policy', policyType: 'REFUND_POLICY', label: 'Return & refund policy', path: '/support/return-policy', description: 'Returns, exchanges, refunds and cancellations.' },
  { key: 'shipping-policy', kind: 'policy', policyType: 'SHIPPING_POLICY', label: 'Shipping policy', path: '/support/shipping-policy', description: 'Where you ship, what it costs and how long it takes.' },
  { key: 'terms', kind: 'policy', policyType: 'TERMS_OF_SERVICE', label: 'Terms & conditions', path: '/support/terms', description: 'The legal terms for using the website and buying.' },
];

export const PAGE_HANDLES: readonly PageHandle[] = ['about', 'sustainability', 'faq'];

export function sitePageDef(key: unknown): SitePageDef | null {
  return SITE_PAGES.find((p) => p.key === key) ?? null;
}

export const policyDef = (type: PolicyType) => SITE_PAGES.find((p): p is PolicyDef => p.kind === 'policy' && p.policyType === type)!;
export const pageDef = (handle: PageHandle) => SITE_PAGES.find((p): p is PageDef => p.kind === 'page' && p.handle === handle)!;

/** What the dashboard knows about one page in Shopify. */
export interface AdminSitePage {
  key: SitePageKey;
  /** True when Shopify has text for it (a policy with text, or a page that exists). */
  saved: boolean;
  /** Pages only: shown on the website. A hidden page leaves the website on its built-in text. */
  published: boolean;
  title: string;
  /** Shopify's HTML ("" when nothing is saved). */
  body: string;
  updatedAt: string | null;
}

const plain = (max: number) => z.string().trim().max(max);

/** What the editor sends. The body is in the simple text format (see textToArticleHtml). */
export const SITE_PAGE_INPUT = z.object({
  title: plain(255),
  body: plain(100_000),
  /** False when the text wasn't touched: Shopify's own HTML is then left exactly as it is. */
  bodyChanged: z.boolean(),
  published: z.boolean(),
});
export type SitePageInput = z.infer<typeof SITE_PAGE_INPUT>;

// --- Built-in text ---------------------------------------------------------------------------

export interface PageContext { site: SiteInfo; policy: PolicyInfo }

/** Title the website shows for a page when nothing is saved in Shopify. */
export function defaultPageTitle(key: SitePageKey, { site }: PageContext): string {
  switch (key) {
    case 'about': return `About ${site.name}`;
    case 'sustainability': return 'Facts, not slogans.';
    case 'faq': return 'Frequently Asked Questions';
    case 'privacy-policy': return 'Privacy Policy';
    case 'return-policy': return 'Returns & Refunds';
    case 'shipping-policy': return 'Shipping Policy';
    case 'terms': return 'Terms and Conditions';
  }
}

/** The text each page shows today, in the editor's format. */
export function defaultPageText(key: SitePageKey, ctx: PageContext): string {
  switch (key) {
    case 'about': return aboutText(ctx);
    case 'sustainability': return sustainabilityText(ctx);
    case 'faq': return faqText(ctx);
    case 'privacy-policy': return privacyText(ctx);
    case 'return-policy': return returnsText(ctx);
    case 'shipping-policy': return shippingText(ctx);
    case 'terms': return termsText(ctx);
  }
}

const join = (...blocks: (string | false | null | undefined)[]) => blocks.filter(Boolean).join('\n\n');
const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n');

// About ---------------------------------------------------------------------------------------

export function aboutContent({ site, policy }: PageContext) {
  const f = policyFacts(policy);
  return {
    story: [
      `Born from a passion for travel and timeless design, ${site.name} celebrates the spirit of exploration through apparel made for modern wanderers.`,
      'Every piece we create reflects the destinations, wildlife and adventures that inspire us to move, explore and dream beyond borders.',
      'We believe in quality over quantity and in designs that tell meaningful stories, so that each piece lasts through many journeys.',
      'From the romantic streets of Paris to wild African safaris, from the mountains of Patagonia to golden coastal sunsets, we bring these moments to life as wearable art.',
    ],
    standForIntro: 'Our values guide everything we create.',
    standFor: [
      { title: 'Premium Quality', desc: 'We use carefully selected cotton blends that are soft, breathable and long-lasting, made to feel good and hold up to everyday adventures.' },
      { title: 'Original Designs', desc: "Each design is created by our team of travel-loving artists, turning real destinations and experiences into story-driven artwork you won't find anywhere else." },
    ],
    whyChoose: [
      { title: 'Unisex Sizing', desc: 'Designed for all body types with a comfortable fit for everyone.' },
      { title: 'Durable Prints', desc: 'High-quality printing that stays vibrant wash after wash.' },
      { title: 'Shipping Across India', desc: `We deliver across India. ${f.FREE_ALWAYS ? 'Shipping is free on every order.' : `Shipping is free on orders of ${f.FREE_FROM} or more.`}` },
      { title: 'Soft Fabrics', desc: 'Cotton blends that feel soft from day one and get better over time.' },
      ...(f.RETURNS_ON ? [{ title: `${policy.returnDays}-Day Returns`, desc: `Not the right fit? Request a return within ${f.REQUEST_WITHIN} of delivery.` }] : []),
    ],
  };
}

function aboutText(ctx: PageContext): string {
  const a = aboutContent(ctx);
  return join(
    '## Our Story',
    ...a.story,
    '## What We Stand For',
    a.standForIntro,
    ...a.standFor.flatMap((i) => [`### ${i.title}`, i.desc]),
    `## Why Choose ${ctx.site.name}`,
    ...a.whyChoose.flatMap((i) => [`### ${i.title}`, i.desc]),
  );
}

// Sustainability ------------------------------------------------------------------------------

export function sustainabilityContent({ site }: PageContext) {
  return {
    intro: "We would rather tell you nothing than tell you something we can't back up. When we have verified details about our fabrics, printing and production, we will publish them here.",
    cards: [
      { title: 'Made to be worn often', text: 'The most sustainable piece is the one you keep wearing. We design for everyday travel and care about prints and fabrics that last wash after wash.' },
      { title: 'Questions?', text: `If you want to know something specific about a product, ask us at ${site.supportEmail}.` },
    ],
  };
}

function sustainabilityText(ctx: PageContext): string {
  const s = sustainabilityContent(ctx);
  return join(s.intro, ...s.cards.flatMap((c) => [`## ${c.title}`, c.text]));
}

// FAQ -----------------------------------------------------------------------------------------
// Every answer comes from the shop rules or the published policies. Format: "## Topic", then
// "### Question" followed by the answer; a last line of links is shown under the answer.

const MY_ORDERS = '[Go to My Orders](/account/orders)';
const RETURNS = '[Returns & Refunds policy](/support/return-policy)';
const SHIPPING = '[Shipping policy](/support/shipping-policy)';

function faqText({ site, policy }: PageContext): string {
  const f = policyFacts(policy);
  const q = (question: string, answer: string, links?: string) => join(`### ${question}`, answer, links);
  return join(
    '## Orders & cancellation',
    q('Can I cancel my order?', f.CANCEL_TEXT, `${MY_ORDERS} · [Cancellation policy](/support/return-policy#cancelling-or-changing-an-order)`),
    q('Can I change my order after placing it?', `${f.CHANGE_TEXT} To add items or change a size, cancel the order before it is packed and place a new one.`, MY_ORDERS),
    q('My order is already packed or shipped. Can I still cancel it?', `No. Once an order is packed it can't be cancelled. ${f.RETURN_WINDOW_TEXT}`, RETURNS),
    q('How do I check the status of my order?', 'Signed-in customers can see every order and its status in My Orders. You can also track an order from the Track order page.', `${MY_ORDERS} · [Track order](/order-tracking)`),
    '## Shipping & delivery',
    q('Do you ship outside India?', `${f.INDIA_ONLY_TEXT} Checkout accepts Indian delivery addresses only.`),
    q('How much does shipping cost?', f.SHIPPING_FEE_TEXT, SHIPPING),
    q('How long will delivery take?', `${f.DELIVERY_TIME_TEXT} Orders are not packed or shipped on Sundays or public holidays.`, SHIPPING),
    q('Do you offer express delivery?', 'No, we offer one standard delivery option for all orders.'),
    q('How can I track my order?', 'When your order ships, we email you the tracking details. You can also use the Track order page or check My Orders.', '[Track order](/order-tracking)'),
    '## Returns & refunds',
    q('What is your return policy?', f.RETURNS_ON ? `${f.RETURN_WINDOW_TEXT} Items must be unworn, unwashed and in their original condition with tags attached.` : f.RETURN_WINDOW_TEXT, RETURNS),
    q('How do I request a return?', `Request a return from My Orders, or email ${site.supportEmail} with your order number and the reason, within ${f.REQUEST_WITHIN} of delivery.`, MY_ORDERS),
    q('My item arrived damaged, or I received the wrong item. What should I do?', `${f.DAMAGE_TEXT} We will arrange a free replacement or a full refund.`, RETURNS),
    q('Can I exchange an item for a different size?', f.RETURNS_ON ? "Yes, size and colour exchanges are available subject to stock. If the size you want isn't available, you can choose a refund or store credit." : 'No, we exchange only damaged, defective or wrong items, so please check the size chart before you order.', RETURNS),
    q('When will I get my refund?', f.REFUND_TEXT, RETURNS),
    q("Which items can't be returned?", 'Items that have been worn, washed or altered, items without original tags and packaging, clearance or final-sale items, and customised products.', RETURNS),
    policy.cod ? '## Payments & cash on delivery' : '## Payments',
    q('Which payment methods do you accept?', `We accept ${f.PAYMENT_METHODS_TEXT}`),
    q('Can I pay cash on delivery?', !policy.cod ? 'No, cash on delivery isn’t available right now. You can pay online at checkout.' : 'Yes, cash on delivery is available at checkout. A cash on delivery order can be cancelled from My Orders until it is packed, just like a prepaid order.'),
    q('How are cash on delivery orders refunded?', 'Refunds for cash on delivery orders are made by bank transfer (NEFT/IMPS).', RETURNS),
    q('Is it safe to pay online?', `Online payments are processed by Razorpay, a secure payment gateway. ${site.name} does not store your full card details.`),
    '## Sizing',
    q('How do I choose my size?', `Our designs are unisex. Check the size chart on each product page before you order.${f.RETURNS_ON ? " If a size doesn't fit, you can request a size exchange within the return window, subject to stock." : ''}`),
    '## Account',
    q('Do I need an account to place an order?', 'An account lets you see your orders, cancel or change an order before it is packed, and request returns from My Orders. You can create one with your email address and a password.', '[Your account](/account)'),
    q('How do I contact customer support?', `Email ${site.supportEmail}. We reply within ${site.supportResponse}.`, '[Contact us](/support/contact)'),
  );
}

// Privacy policy ------------------------------------------------------------------------------
// NOTE FOR LEGAL REVIEW: cites only the IT Act, 2000 and the 2011 SPDI Rules. Not yet reviewed
// against the Digital Personal Data Protection Act, 2023 or for cookie-consent requirements.

function privacyText({ site }: PageContext): string {
  const officer = site.grievanceOfficer;
  return join(
    '## Legal compliance',
    'This Privacy Policy is published in accordance with:',
    list([
      'Section 43A of the Information Technology Act, 2000.',
      'The Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.',
      'Applicable provisions under Indian data protection laws.',
    ]),
    '## What information we collect',
    '### Personal information',
    'Information that can identify you directly or indirectly, including:',
    list(['Full name', 'Email address', 'Mobile number', 'Shipping and billing address', 'Gender (if you choose to provide it)', 'Date of birth (if you choose to provide it)']),
    'Providing this information is voluntary, but some services (such as placing an order) need it.',
    '### Sensitive personal data or information (SPDI)',
    list(['Account password', 'Payment details such as card or bank details', 'Other financial information needed to process transactions']),
    `${site.name} does not store full card details. Payments are processed by our payment provider, Razorpay.`,
    'Information that is freely available in the public domain or provided under applicable law is not considered sensitive personal information.',
    '## Why we collect it',
    list([
      'To process and deliver your orders',
      'To manage cancellations, returns, exchanges and refunds',
      'To provide customer support',
      'To send order confirmations and shipping updates',
      'To improve the website',
      'To personalise content and offers',
      'To prevent fraud and unauthorised transactions',
      'To comply with legal and regulatory requirements',
      'To send promotional emails (only if you opt in)',
    ]),
    '## Payment information',
    'Online payments (UPI, cards, net banking and wallets) are processed by Razorpay, a third-party payment gateway that uses encryption and secure protocols. We do not store your complete card details on our servers. Verification and authentication are handled directly by the payment provider.',
    '## Cookies, local storage and analytics',
    'We use the following on this website:',
    list([
      "**Essential cookies** to keep you signed in and to remember your shopping bag. The website doesn't work properly without them.",
      '**Browser storage** (local storage) to remember your shopping bag, your sign-in status and a saved delivery address on your device.',
      '**Google Analytics**, a service from Google that uses cookies to measure how visitors use the website (for example pages visited, device and browser type, and approximate location). We use this to understand and improve the website. Google processes this data under its own privacy policy.',
    ]),
    "**Your choices:** you can block or delete cookies in your browser settings; blocking essential cookies may stop sign-in and the shopping bag from working. You can stop Google Analytics from collecting data about your visits by installing Google's [Google Analytics opt-out browser add-on](https://tools.google.com/dlpage/gaoptout).",
    'We do not store personally identifiable information in analytics cookies.',
    '## Information collected automatically',
    'When you visit our website, we may automatically collect:',
    list(['IP address', 'Browser type', 'Device information', 'Pages visited', 'Time spent on the website', 'Referral source']),
    'This data is used for analytics, performance improvement and security.',
    '## Sharing of information',
    'We may share your information with:',
    list([
      'Our payment provider (Razorpay)',
      'Our e-commerce platform (Shopify), which stores orders and customer accounts',
      'Courier and logistics partners',
      'Analytics providers (Google Analytics)',
      'IT and hosting service providers',
      'Marketing service providers (only where permitted)',
      'Government authorities, when required by law',
    ]),
    'We do not sell your personal information. Third parties that receive your data must keep it confidential and use it only for the stated purposes.',
    '## Data security',
    'We use reasonable security practices, including secure servers, SSL encryption and access controls. No system can guarantee complete security, so please take care when sharing personal data online.',
    '## Your rights',
    `You may access your personal information, correct inaccurate information, ask us to delete your data (subject to legal obligations) or withdraw consent for marketing messages. To do so, email ${site.supportEmail}.`,
    '## Third-party links',
    `Our website may link to other websites, including YouTube videos on our Travel inspiration page. ${site.name} is not responsible for the privacy practices or content of those websites; please review their privacy policies.`,
    "## Children's privacy",
    `${site.name} does not knowingly collect personal information from anyone under 18. If we learn that we have, we will take steps to delete it.`,
    '## Business transfers',
    'In case of a merger, acquisition, restructuring or sale of assets, user information may be transferred to the acquiring entity, subject to applicable data protection laws.',
    '## Testimonials and reviews',
    'By submitting a review or testimonial, you agree that we may publish it with your name and city (if provided) on the website or social media. We may edit reviews for clarity without changing their meaning.',
    '## Updates to this policy',
    'We may update this Privacy Policy from time to time. Updated versions will be posted on this page with a new "Last updated" date. Continuing to use the website after changes are posted means you accept the revised policy.',
    // Hidden until a Grievance Officer is set (likely required by law).
    officer && '## Grievance Officer',
    officer && [
      `**Name:** ${officer.name}`,
      `**Email:** ${officer.email}`,
      officer.phone && `**Phone:** ${officer.phone}`,
      site.registeredAddress && `**Address:** ${site.registeredAddress}`,
    ].filter(Boolean).join('\n'),
    '## Contact us',
    `For questions about this Privacy Policy, email ${site.supportEmail} or see our [contact page](/support/contact).`,
  );
}

// Returns & refunds ---------------------------------------------------------------------------

function returnsText({ site, policy }: PageContext): string {
  const f = policyFacts(policy);
  return join(
    'Please read this policy to understand how returns, exchanges and refunds work. By placing an order on our website, you agree to this policy.',
    '## At a glance',
    list([
      f.RETURN_WINDOW_TEXT,
      f.DAMAGE_TEXT,
      `Request a return from [My Orders](/account/orders) or by emailing ${site.supportEmail}.`,
      `Refunds go to your original payment method within ${policy.refundDays} business days of approval.`,
      'You can cancel an order yourself until it is packed.',
    ]),
    '## Return window',
    f.RETURN_WINDOW_TEXT,
    f.RETURNS_ON && list(['Items must be returned in their original condition with all tags attached.', 'Products must be unworn, unwashed and undamaged.']),
    f.RETURNS_ON && `**Note:** return requests made more than ${f.REQUEST_WITHIN} after delivery can't be accepted.`,
    '## Damaged, defective or wrong items',
    f.DAMAGE_TEXT,
    list(['Send photos of the product and the packaging.', 'Keep the original packaging until the claim is resolved.', 'We will arrange a free replacement or a full refund.']),
    '## Items you can return',
    list([
      ...(f.RETURNS_ON ? ['T-shirts in original packaging with tags intact.'] : []),
      'Items with manufacturing defects.',
      'Wrong items delivered.',
      'Items damaged during shipping.',
      ...(f.RETURNS_ON ? ['Size exchange requests (subject to availability).'] : []),
    ]),
    "## Items you can't return",
    list([
      'Items that have been worn, washed or altered.',
      'Items without original tags and packaging.',
      'Items bought in a clearance or final sale.',
      'Customised or personalised products.',
      'Items damaged through misuse.',
    ]),
    '## How to request a return',
    list([
      `Go to [My Orders](/account/orders), open the order and request a return, or email us at ${site.supportEmail} within ${f.REQUEST_WITHIN} of delivery.`,
      'Include your order number and the reason for the return.',
      'For damage or defects, attach clear photos of the product.',
      `We review requests within ${site.supportResponse}.`,
      'Once approved, we will send you return instructions.',
    ]),
    '## Return shipping',
    list([
      '**Defective or wrong items:** we arrange a free pickup or reimburse the return shipping.',
      ...(f.RETURNS_ON ? ['**Change of mind:** return shipping costs are paid by the customer.', '**Size exchange:** free exchange shipping within India.'] : []),
    ]),
    'Please pack the product securely, ideally in its original packaging.',
    '## Exchanges',
    'We offer exchanges for:',
    list([...(f.RETURNS_ON ? ['A different size (subject to stock).', 'A different colour (subject to stock).'] : []), 'Replacement of defective items.']),
    "If the size or colour you want isn't available, you can choose a refund or store credit instead. Exchanges are processed within 5–7 business days after we receive the returned item.",
    '## Refunds',
    'Once your return is received and inspected, we will let you know whether the refund is approved.',
    f.REFUND_TEXT,
    list([
      '**Card:** refunded to the original card.',
      '**UPI, net banking or wallet:** refunded to the original account.',
      '**Cash on delivery:** refunded by bank transfer (NEFT/IMPS).',
    ]),
    '## Refund deductions',
    list([
      'Original shipping charges are non-refundable, unless the item was defective or wrong.',
      'Cash on delivery charges, if any were paid, are non-refundable.',
      'Promotional discounts are adjusted in the refund amount.',
    ]),
    '## Cancelling or changing an order',
    f.CANCEL_TEXT,
    f.CHANGE_TEXT,
    `Go to [My Orders](/account/orders) to cancel or change an order. If you can't, email ${site.supportEmail} with your order number.`,
    '## Store credit',
    `As an alternative to a refund, you can choose store credit for future purchases on ${site.name}.`,
    list(['Store credit is valid for 12 months from the date of issue.', "Store credit can't be converted to cash.", 'Store credit can be used on any product.']),
  );
}

// Shipping ------------------------------------------------------------------------------------
// TODO(store owner): courier partner names, any cash-on-delivery charge and a lost-parcel
// policy are not known yet.

function shippingText({ site, policy }: PageContext): string {
  const f = policyFacts(policy);
  return join(
    '## At a glance',
    list([f.INDIA_ONLY_TEXT, f.SHIPPING_FEE_TEXT, f.DELIVERY_TIME_TEXT]),
    '## Where we ship',
    `${f.INDIA_ONLY_TEXT} Checkout accepts Indian delivery addresses only.`,
    '## Shipping charges',
    f.SHIPPING_FEE_TEXT,
    !f.FREE_ALWAYS && list([`**Orders below ${f.FREE_FROM}:** ${f.FEE} shipping`, `**Orders of ${f.FREE_FROM} or more:** free shipping`]),
    'The shipping charge is shown at checkout before you pay.',
    '## Processing and delivery time',
    list([
      `Packing: ${policy.processingDays} business days after your order is confirmed. Orders are not packed or shipped on Sundays or public holidays.`,
      `Delivery: ${policy.deliveryDays} business days after dispatch, depending on your location.`,
    ]),
    `${f.DELIVERY_TIME_TEXT} Timelines can occasionally vary because of courier delays or events outside our control.`,
    '## Order tracking',
    'When your order ships, we email you the tracking details. You can also [track your order](/order-tracking) or see its status in [My Orders](/account/orders).',
    '## Cancelling or changing an order',
    "Until your order is packed, you can cancel it, lower an item's quantity or remove an item from [My Orders](/account/orders). See the [cancellation policy](/support/return-policy#cancelling-or-changing-an-order) for details.",
    '## Delays',
    `${site.name} is not responsible for delays caused by courier partners, natural events or other circumstances beyond our control, but we will help you resolve any shipping problem. Email ${site.supportEmail} with your order number.`,
    '## Delivery address',
    `Please make sure your delivery details are correct. ${site.name} is not responsible for orders delivered to an incorrect address provided at checkout.`,
  );
}

// Terms -----------------------------------------------------------------------------------------
// NOTE FOR LEGAL REVIEW: only facts were aligned. The legal wording (liability, governing law,
// grievance redressal under the Consumer Protection (E-Commerce) Rules, 2020) needs a lawyer.

function termsText({ site, policy }: PageContext): string {
  const f = policyFacts(policy);
  const name = site.name;
  const operator = site.legalName ?? site.name;
  const officer = site.grievanceOfficer;
  const company = [
    site.legalName && `**Legal name:** ${site.legalName}`,
    site.registeredAddress && `**Registered office:** ${site.registeredAddress}`,
    site.gstin && `**GSTIN:** ${site.gstin}`,
    site.cin && `**CIN:** ${site.cin}`,
  ].filter(Boolean);
  return join(
    `The website **${site.domain}** (the "Platform") is owned and operated by ${operator}. By accessing or using the Platform, you agree to comply with and be bound by the following Terms and Conditions.`,
    'This document is an electronic record under the Information Technology Act, 2000 and the rules made under it. It is generated by a computer system and does not require any physical or digital signature.',
    '## Acceptance of terms',
    '1.1 Any person accessing or using the Platform ("User", "You", "Your") agrees to be bound by these Terms and Conditions and all policies referenced in them.',
    `1.2 These Terms are a legally binding agreement between You and ${operator} about your access to and use of the Platform.`,
    `1.3 ${name} may update, modify or amend these Terms at any time without prior notice. Continued use of the Platform means you accept the changes.`,
    '1.4 If you do not agree with these Terms, please do not use the Platform.',
    '## Registration',
    '2.1 To use certain services, you may need to create an account on the Platform. Registration is free.',
    '2.2 You can register by creating an account with your email address and a password.',
    '2.3 You are responsible for keeping your login details confidential and for all activity under your account.',
    '## User responsibilities and restrictions',
    '3.1 You agree to use the Platform only for lawful purposes.',
    '3.2 You shall not:',
    list([
      'Modify or copy any content without authorisation.',
      'Attempt to reverse engineer or hack the Platform.',
      'Post defamatory, obscene, abusive or unlawful content.',
      'Upload viruses or harmful code.',
      'Impersonate another person.',
      'Engage in spamming, phishing or fraudulent activities.',
    ]),
    '3.3 You confirm that:',
    list(['You are at least 18 years of age.', 'All information you provide is accurate and complete.']),
    '## Products and orders',
    '4.1 Display of products on the Platform is an invitation to offer. Placing an order is your offer to purchase.',
    '4.2 All orders are subject to:',
    list(['Product availability', `Acceptance by ${name}`, 'Successful payment authorisation (for prepaid orders)']),
    `4.3 ${name} may cancel any order because of pricing errors, stock unavailability or suspicious transactions.`,
    '4.4 Prices are subject to change without prior notice.',
    `4.5 ${f.CANCEL_TEXT} See the [Returns & Refunds policy](/support/return-policy) for details.`,
    '## Payments',
    `5.1 We accept ${f.PAYMENT_METHODS_TEXT}`,
    '5.2 You agree to provide accurate payment information.',
    `5.3 ${name} is not liable for any loss caused by payment gateway issues in the case of failed transactions.`,
    '## Intellectual property',
    `6.1 All content on the Platform, including logos, designs, graphics, product images, text and website layout, is the intellectual property of ${name} or its licensors and is protected under applicable laws.`,
    '6.2 No content may be copied, reproduced or used for commercial purposes without prior written permission.',
    '## User-generated content',
    `7.1 If you post reviews, comments or feedback, you grant ${name} a royalty-free, perpetual licence to use, reproduce and publish that content.`,
    `7.2 ${name} may remove any content that violates these Terms.`,
    '## Disclaimer of warranties',
    '8.1 The Platform and Services are provided on an "as is" and "as available" basis.',
    `8.2 ${name} does not guarantee uninterrupted access, error-free functionality or exact colour accuracy of products.`,
    `8.3 ${name}'s liability, if any, is limited to the order amount paid by the User.`,
    '## Limitation of liability',
    `${name} is not liable for indirect losses, loss of profits, delivery delays caused by courier partners, or unauthorised account access due to user negligence.`,
    '## Indemnification',
    `You agree to indemnify and hold harmless ${name} from claims arising out of a violation of these Terms or misuse of the Platform.`,
    '## Termination',
    `${name} may suspend or terminate your account for breach of these Terms, false information or fraudulent activity.`,
    '## Force majeure',
    `${name} is not liable for failure to perform its obligations because of events beyond reasonable control.`,
    '## Governing law',
    'These Terms are governed by the laws of India. Disputes are subject to the exclusive jurisdiction of the courts in Mumbai, Maharashtra.',
    '## Communication',
    'By registering, you agree to receive order updates and promotional messages. You can unsubscribe from promotional messages at any time.',
    // Hidden until at least one company detail is set in Website details.
    company.length > 0 && '## Company details',
    company.length > 0 && company.join('\n'),
    '## Grievance redressal',
    officer
      ? ['For complaints, contact our Grievance Officer:', `**Name:** ${officer.name}`, `**Email:** ${officer.email}`, officer.phone && `**Phone:** ${officer.phone}`].filter(Boolean).join('\n')
      : `For any complaints or queries, email ${site.supportEmail}.`,
  );
}
