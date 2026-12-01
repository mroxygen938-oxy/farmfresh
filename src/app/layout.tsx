import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FarmFresh — Fresh From the Farm. Delivered to You.",
    template: "%s | FarmFresh",
  },
  icons: {
    icon: "/images/brand/logo.png",
    apple: "/images/brand/logo.png",
  },
  description:
    "Multi-vendor agricultural marketplace connecting households directly with verified local farmers across Bangladesh. Zero warehouses, 100% lab-tested organic harvests, 85% direct grower payouts.",
  keywords: [
    "FarmFresh",
    "organic produce Bangladesh",
    "farm to table Dhaka",
    "multi-vendor agricultural marketplace",
    "heirloom vegetables",
    "local farmers",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-surface text-on-surface font-body-md antialiased selection:bg-secondary-container selection:text-on-secondary-container">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
