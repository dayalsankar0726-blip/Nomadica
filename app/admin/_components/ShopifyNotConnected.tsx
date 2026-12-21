import { Alert, AlertTitle } from "@mui/material";

/** Shown on the store pages until the Shopify app's keys are added. */
export function ShopifyNotConnected() {
  return (
    <Alert severity="info">
      <AlertTitle>Shopify isn&apos;t connected yet</AlertTitle>
      To manage the store here, the store owner creates an app in Shopify&apos;s Dev Dashboard with the access listed on
      the Settings page, then adds its Client ID and Client secret to the website settings as SHOPIFY_CLIENT_ID and
      SHOPIFY_CLIENT_SECRET. Until then, the store is managed in Shopify Admin.
    </Alert>
  );
}
