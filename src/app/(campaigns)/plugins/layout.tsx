import type { Metadata } from "next";
import RootDocument, { rootMetadata } from "../../_components/RootDocument";

export const metadata: Metadata = rootMetadata;

// Root layout for the English-only campaign pages (/plugins/*), which sit outside [locale].
// It lives here, not in (campaigns)/, because Next reads a group-level layout as one at "/",
// above [locale]/layout, and then finds no root params at all.
export default function CampaignsLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
