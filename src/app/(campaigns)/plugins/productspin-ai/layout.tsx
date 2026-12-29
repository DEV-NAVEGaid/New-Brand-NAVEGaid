import SmoothScroll from "@/components/layout/SmoothScroll";
import { productSpinMetadata } from "./_lib/metadata";

export const metadata = productSpinMetadata("en");

export default function ProductSpinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="font-geist antialiased">
      <SmoothScroll>{children}</SmoothScroll>
    </div>
  );
}
