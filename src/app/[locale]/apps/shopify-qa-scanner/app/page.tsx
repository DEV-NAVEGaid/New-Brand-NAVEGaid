import type { Metadata } from "next";
import Script from "next/script";
import { EmbeddedApp } from "./_components/EmbeddedApp";
import styles from "./_components/app.module.css";

const API_KEY = process.env.SQA_SHOPIFY_API_KEY ?? "";

// Shopify admin frames this page; App Bridge reads the public client ID from this meta tag.
export const metadata: Metadata = {
  title: "Shopify QA Scanner",
  robots: { index: false, follow: false },
  other: API_KEY ? { "shopify-api-key": API_KEY } : {},
};

export default function EmbeddedAppPage() {
  if (!API_KEY) {
    return (
      <main className={styles.app} style={{ display: "block" }}>
        <p role="alert" className={styles.notice}>The Shopify app is not configured on this deployment (SQA_SHOPIFY_API_KEY).</p>
      </main>
    );
  }
  return (
    <>
      <Script src="https://cdn.shopify.com/shopifycloud/app-bridge.js" data-api-key={API_KEY} strategy="beforeInteractive" />
      <EmbeddedApp />
    </>
  );
}
