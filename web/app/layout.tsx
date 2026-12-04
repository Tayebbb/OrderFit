import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "OrderFit — Stress-Test Orders, Protect Cash Flow, and Plan Safe Terms",
  description:
    "Evaluate purchase orders, protect day-by-day cash runway, and negotiate safe supplier terms with deterministic precision. Built for international growing brands.",
  icons: {
    icon: [
      { url: "/OrderFit.png", type: "image/png" },
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/OrderFit.png",
    apple: "/OrderFit.png",
  },
  keywords: [
    "OrderFit",
    "order decision copilot",
    "purchase order risk",
    "cash flow runway",
    "working capital planning",
    "delay tolerance scan",
    "deterministic decision engine",
    "supplier terms negotiation",
    "Settle alternative",
  ],
  openGraph: {
    title: "OrderFit — Stress-Test Orders, Protect Cash Flow, and Plan Safe Terms",
    description:
      "A sale is not cash in the bank. OrderFit verifies day-by-day cash feasibility, stress-tests against customer late payments, and sizes safe commercial terms.",
    type: "website",
    locale: "en_US",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className="min-h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[#F7F6F5] dark:bg-[#1E2021] text-[#1A1A1A] dark:text-[#F3F4F6] font-sans antialiased">
        <Providers nonce={nonce}>
          {children}
          <aside className="fixed bottom-3 right-3 z-20 rounded-lg border bg-white px-3 py-1 text-xs text-neutral-700">Demo · local data</aside>
        </Providers>
      </body>
    </html>
  );
}
