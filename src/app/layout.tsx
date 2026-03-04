import type { Metadata } from "next";

import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/shared/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: "Taste Graph",
  description: "Map your cross-media taste identity and discover rare overlaps.",
  openGraph: {
    title: "Taste Graph",
    description: "Map your taste identity with films, books, music, food, places, and ideas.",
    type: "website"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <Providers>
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  );
}
