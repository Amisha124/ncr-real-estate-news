import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Inter,
  Roboto,
  Noto_Sans,
  Noto_Sans_Devanagari,
} from "next/font/google";
import "./globals.css";
import { PreferencesProvider } from "@/context/PreferencesContext";
import {
  BottomChrome,
  DesktopSidebarChrome,
  TopChrome,
} from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
  display: "swap",
});

const notoSans = Noto_Sans({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NCR Realty News | Delhi NCR Real Estate • Breaking News • Market Updates",
    template: "%s | NCR Realty News",
  },
  description:
    "Delhi NCR Real Estate • Breaking News • Market Updates covering Delhi, Gurugram, Noida, Greater Noida, Ghaziabad, Faridabad, Sohna, Manesar, Jewar, and Yamuna Expressway.",
  openGraph: {
    title: "NCR Realty News",
    description:
      "Delhi NCR Real Estate • Breaking News • Market Updates across Delhi NCR.",
    siteName: "NCR Realty News",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NCR Realty News",
    description: "Delhi NCR Real Estate • Breaking News • Market Updates.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      data-font-size="md"
      data-font-family="inter"
      data-line-spacing="comfortable"
      data-reading-mode="comfortable"
      className={`${inter.variable} ${roboto.variable} ${notoSans.variable} ${notoSansDevanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
        <PreferencesProvider>
          <Suspense
            fallback={
              <div className="h-16 border-b border-[#E5AD45]/30 bg-[#003B3B]" />
            }
          >
            <TopChrome />
          </Suspense>

          <div className="flex-1 flex w-full max-w-[1600px] mx-auto">
            <Suspense fallback={null}>
              <DesktopSidebarChrome />
            </Suspense>

            <div className="flex-1 min-w-0 flex flex-col">
              <main className="flex-1 w-full">{children}</main>
              <Suspense fallback={null}>
                <BottomChrome />
              </Suspense>
            </div>
          </div>
        </PreferencesProvider>
      </body>
    </html>
  );
}
