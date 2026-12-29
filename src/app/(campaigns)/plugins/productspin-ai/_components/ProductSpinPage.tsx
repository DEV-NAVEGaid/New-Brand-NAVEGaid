import ProdspinHeader from "./Header";
import ProdspinHero from "./Hero";
import ProdspinProductPreview from "./ProductPreview";
import ProdspinFeatures from "./Features";
import ProdspinUseCases from "./UseCases";
import ProdspinDemo from "./Demo";
import ProdspinTrustedBy from "./TrustedBy";
import ProdspinResearchStatistics from "./ResearchStatistics";
import ProdspinPricing from "./Pricing";
import ProdspinTokenPricing from "./TokenPricing";
import ProdspinHowItWorks from "./HowItWorks";
import ProdspinFAQ from "./FAQ";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { ProductSpinLocaleProvider, type ProductSpinLocale } from "../_lib/locale";
import CTA from "@/components/layout/CTA";
import ProdspinResources from "./Resources";
import ProdspinFooter from "./Footer";

/** The whole page, shared by /plugins/productspin-ai and /de/plugins/productspin-ai. */
export default async function ProductSpinPage({ locale }: { locale: ProductSpinLocale }) {
  // Campaign pages sit outside [locale], so give the shared CTA its messages here.
  const messages = await getMessages({ locale });

  return (
    <ProductSpinLocaleProvider value={locale}>
      <div className="screen-sections min-h-screen bg-white font-geist overflow-x-clip">
        <ProdspinHeader />
        <ProdspinHero />
        <ProdspinProductPreview />
        <ProdspinFeatures />
        <ProdspinUseCases />
        <ProdspinDemo />
        <ProdspinTrustedBy />
        <ProdspinResearchStatistics />
        <ProdspinPricing />
        <ProdspinTokenPricing />
        <ProdspinHowItWorks />
        <ProdspinFAQ />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CTA />
        </NextIntlClientProvider>
        <ProdspinResources />
        <ProdspinFooter />
      </div>
    </ProductSpinLocaleProvider>
  );
}
