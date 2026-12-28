import type { Metadata } from "next";
import { routeMessages } from "@/components/providers/RouteMessages";

export const metadata: Metadata = {
  title: "Admin",
  robots: {
    index: false,
    follow: false,
  },
};

// The theme editor previews the public theme card: see src/i18n/client-messages.ts.
const Messages = routeMessages("admin");

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The rest of the site sets Geist on <body>; the console reads in Inter.
  return (
    <div className="font-geist">
      <Messages>{children}</Messages>
    </div>
  );
}
