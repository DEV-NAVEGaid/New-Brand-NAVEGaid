"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import BookingHero from "./_components/BookingHero";
import PlatformCalendar from "./_components/PlatformCalendar";
import SqaBooking from "./_components/SqaBooking";
import NextSteps from "./_components/NextSteps";

export default function BookingPage() {
  // The page is prebuilt with the plain calendar; ?type= and ?source= are only known in the browser.
  return (
    <Suspense fallback={<Booking type="" source="" />}>
      <BookingFromUrl />
    </Suspense>
  );
}

function BookingFromUrl() {
  const searchParams = useSearchParams();
  return <Booking type={searchParams.get("type") ?? ""} source={searchParams.get("source") ?? ""} />;
}

function Booking({ type, source }: { type: string; source: string }) {
  // Show hero for all forms, hide for all CTAs
  const showHero = type === "form";
  // The QA scanner's report page (sqa-report) and its email (sqa-email) both mean a Shopify store.
  const fromScanner = source === "sqa-report" || source === "sqa-email";

  return (
    <>
      <main className="screen-sections bg-graphite">
        {/* Hero Section - Only shown for form submissions */}
        {showHero && <BookingHero />}

        {/* Platform Selection Section; a QA scanner visitor already runs Shopify */}
        {fromScanner ? <SqaBooking source={source} /> : <PlatformCalendar headingLevel={showHero ? 2 : 1} bookingType={type} />}

        {/* What to Expect Section */}
        <NextSteps fromScanner={fromScanner} bookingType={type} />
      </main>
    </>
  );
}
