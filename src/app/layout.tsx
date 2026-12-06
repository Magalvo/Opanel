import "./globals.css";

import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import { ThemeProvider } from "@/components/theme-provider";
import { PRODUCT_NAME } from "@/lib/product-name";
import { getInterfaceLanguage } from "@/server/auth/interface-language";

export const metadata: Metadata = {
  title: PRODUCT_NAME,
  description: "Open-source project management for human teams and AI agents.",
};

/**
 * The nonce the proxy put on the request (WS-041), for the theme script that `next-themes`
 * writes inline. Reading it makes every page dynamically rendered, which a per-request
 * nonce requires anyway. The document language is the interface language (WS-179).
 */
export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const language = await getInterfaceLanguage();
  return (
    // next-themes sets the theme class on <html> before React hydrates, so the server and
    // client markup differ on this one element by design.
    <html lang={language} suppressHydrationWarning>
      <body>
        <InterfaceLanguageProvider language={language}>
          <ThemeProvider nonce={nonce}>{children}</ThemeProvider>
        </InterfaceLanguageProvider>
      </body>
    </html>
  );
}
