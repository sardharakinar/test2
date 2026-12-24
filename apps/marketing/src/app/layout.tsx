import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Poppins } from "next/font/google";
import { SITE_URL } from "@/lib/config";
import { tokens } from "@/styles/tokens";
import { SiteFooter, SiteHeader } from "@/components/marketing/site-header";
import "./globals.css";

const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-cormorant", display: "swap" });
const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "JewelleryHub — Websites & catalogues for jewellery wholesalers", template: "%s · JewelleryHub" },
  description: "Give your jewellery wholesale business its own branded website, multi-branch stock, online catalogues and WhatsApp enquiries.",
};

export const viewport: Viewport = {
  themeColor: tokens.color.background,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${cormorant.variable} ${poppins.variable}`}>
      <body className="min-h-screen bg-background text-text font-sans">
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
