import "./globals.css";
import { Metadata } from "next";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import DemoBanner from "@/components/layout/DemoBanner";
import { SiteChrome } from "@/components/layout/SiteChrome";
import ClientLayout from "./ClientLayout";
import { constructRootMetadata } from "@/lib/seo/metadata";
import { getOrganizationSchema } from "@/lib/schema/organization";
import { getWebsiteSchema } from "@/lib/schema/website";
import JsonLd from "@/components/seo/JsonLd";
import GoogleAnalytics from "@/components/seo/GoogleAnalytics";
import localFont from "next/font/local";
import { getSiteSettings } from "@/lib/settings/server";
import { SiteSettingsProvider } from "@/lib/settings/SiteSettingsProvider";
import { siteInfo } from "@/lib/settings/site-settings";
import { getVisibleMenus } from "@/lib/shopify/visible-menus";

// Fonts are bundled with the app (app/fonts, SIL Open Font License) so builds
// never depend on downloading from Google Fonts.
const montserrat = localFont({
  src: "./fonts/Montserrat-Variable.woff2",
  display: "swap",
  variable: "--font-body",
  weight: "300 700",
});

const playfairDisplay = localFont({
  src: "./fonts/PlayfairDisplay-Variable.woff2",
  display: "swap",
  variable: "--font-heading",
  weight: "400 700",
});

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

// Title template "%s | Nomadica" for child pages; no root canonical (each page sets its own).
export const metadata: Metadata = {
  ...constructRootMetadata(),
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, menus] = await Promise.all([getSiteSettings(), getVisibleMenus()]);
  const organizationSchema = getOrganizationSchema(siteInfo(settings));
  const websiteSchema = getWebsiteSchema();

  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body className={`${montserrat.variable} ${playfairDisplay.variable}`} suppressHydrationWarning>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <GoogleAnalytics />
        <JsonLd schema={organizationSchema} />
        <JsonLd schema={websiteSchema} />
        <SiteSettingsProvider settings={settings}>
        <ClientLayout>
          <SiteChrome>
            <DemoBanner />
            <AnnouncementBar />
            <Navbar menu={menus.header} />
          </SiteChrome>
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <SiteChrome>
            <Footer menu={menus.footer} />
          </SiteChrome>
        </ClientLayout>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
