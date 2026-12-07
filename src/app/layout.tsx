import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bunkr — Správa společného bydlení",
  description:
    "Sdílené úkoly, nákupní seznam, společné finance a pravidla bytu pro spolubydlící na jednom místě.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bunkr",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#f4f2e8",
};

/**
 * Kořenový layout aplikace poskytující mobilní viewport kontejner a typografii.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="cs" className={inter.variable}>
      <body className="min-h-dvh antialiased">
        <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-bunkr-bg sm:shadow-[0_0_40px_rgba(60,57,37,0.12)]">
          {children}
        </div>
      </body>
    </html>
  );
}
