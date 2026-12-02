import type { Metadata } from "next";
import ReportViewer from "./report-viewer";

export const metadata: Metadata = {
  title: "SQA report",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AuditReportPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  return <ReportViewer id={id} locale={locale === "de" ? "de" : "en"} />;
}
