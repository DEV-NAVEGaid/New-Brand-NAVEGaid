import MetaflowHeader from "./_components/Header";
import MetaflowHero from "./_components/Hero";
import MetaflowHowItWorks from "./_components/HowItWorks";
import MetaflowFeatures from "./_components/Features";
import MetaflowUseCases from "./_components/UseCases";
import MetaflowProductPreview from "./_components/ProductPreview";
import MetaflowPricing from "./_components/Pricing";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import CTA from "@/components/layout/CTA";
import MetaflowFooter from "./_components/Footer";

export default async function MetaflowPage() {
  // Campaign pages sit outside [locale], so give the shared CTA its English messages here.
  const messages = await getMessages({ locale: "en" });

  return (
    <div className="screen-sections min-h-screen bg-white font-geist overflow-x-clip">
      <MetaflowHeader />
      <MetaflowHero />
      <MetaflowHowItWorks />
      <MetaflowFeatures />
      <MetaflowUseCases />
      <MetaflowProductPreview />
      <MetaflowPricing />
      <NextIntlClientProvider locale="en" messages={messages}>
        <CTA />
      </NextIntlClientProvider>
      <MetaflowFooter />
    </div>
  );
}
