import type { Metadata } from "next";
import RootDocument, { rootMetadata } from "../../../_components/RootDocument";

export const metadata: Metadata = rootMetadata;

// Root layout for the German campaign pages (/de/plugins/*): the same bare document as /plugins/*,
// without the main site's header and footer, but with lang="de".
export default function GermanCampaignsLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="de">{children}</RootDocument>;
}
