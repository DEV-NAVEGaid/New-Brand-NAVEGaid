import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The rest of the site sets Geist on <body>; the console reads in Inter.
  return <div className="font-geist">{children}</div>;
}
