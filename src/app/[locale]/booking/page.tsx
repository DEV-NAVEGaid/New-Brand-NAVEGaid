"use client";

import { useSearchParams } from "next/navigation";
import BookingHero from "./_components/BookingHero";
import PlatformCalendar from "./_components/PlatformCalendar";
import SqaBooking from "./_components/SqaBooking";
import NextSteps from "./_components/NextSteps";

export default function BookingPage() {
  const searchParams = useSearchParams();
  const type = searchParams.get("type") || "";

  // Show hero for all forms, hide for all CTAs
  const showHero = type === "form";
  // The QA scanner's report page (sqa-report) and its email (sqa-email) both mean a Shopify store.
  const source = searchParams.get("source") ?? "";
  const fromScanner = source === "sqa-report" || source === "sqa-email";

  return (
    <>
      <main className="screen-sections bg-graphite">
        {/* Hero Section - Only shown for form submissions */}
        {showHero && <BookingHero />}

        {/* Platform Selection Section; a QA scanner visitor already runs Shopify */}
        {fromScanner ? <SqaBooking source={source} /> : <PlatformCalendar headingLevel={showHero ? 2 : 1} />}

        {/* What to Expect Section */}
        <NextSteps fromScanner={fromScanner} />
      </main>
    </>
  );
}
