import ProdspinHeader from "./_components/Header";
import ProdspinHero from "./_components/Hero";
import ProdspinProductPreview from "./_components/ProductPreview";
import ProdspinFeatures from "./_components/Features";
import ProdspinUseCases from "./_components/UseCases";
import ProdspinDemo from "./_components/Demo";
import ProdspinTrustedBy from "./_components/TrustedBy";
import ProdspinResearchStatistics from "./_components/ResearchStatistics";
import ProdspinPricing from "./_components/Pricing";
import ProdspinTokenPricing from "./_components/TokenPricing";
import ProdspinHowItWorks from "./_components/HowItWorks";
import ProdspinFAQ from "./_components/FAQ";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import CTA from "@/components/layout/CTA";
import ProdspinResources from "./_components/Resources";
import ProdspinFooter from "./_components/Footer";

export default async function ProdspinPage() {
  // Campaign pages sit outside [locale], so give the shared CTA its English messages here.
  const messages = await getMessages({ locale: "en" });

  return (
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
      <NextIntlClientProvider locale="en" messages={messages}>
        <CTA />
      </NextIntlClientProvider>
      <ProdspinResources />
      <ProdspinFooter />
    </div>
  );
}
