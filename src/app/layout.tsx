import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GeistSans } from "geist/font/sans";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "./globals.css";

export const metadata: Metadata = { title: "First Visit Readiness", icons: { icon: "/visit-mark.svg" } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${GeistSans.variable} scroll-smooth motion-reduce:scroll-auto`}>
    <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">{children}</body>
  </html>;
}
