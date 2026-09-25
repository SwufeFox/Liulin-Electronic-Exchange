import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ThemeProvider } from "@appica/ui-react/providers/theme-provider";
import { env } from "@/lib/env";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { GlobalMarketTicker } from "@/components/global-market-ticker";
import { CommandPalette } from "@/components/command-palette";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "LLeeX 柳林电子交易所 · 西南财经大学学生资料与实物市场",
    template: "%s · LLeeX 柳林电子交易所",
  },
  description:
    "柳林电子交易所（LLeeX）是面向西南财经大学学生的数字资料与校园实物交换平台，提供课程资料搜索、资源挂牌、闲置交易、经验分享与同学互助。",
  keywords: [
    "西南财经大学",
    "西财资料",
    "柳林电子交易所",
    "LLeeX",
    "课程资料",
    "期末复习",
    "考研",
    "学习笔记",
    "校园二手",
    "闲置交易",
  ],
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: "LLeeX 柳林电子交易所",
    title: "LLeeX 柳林电子交易所 · 西财学生资料与实物市场",
    description:
      "西财学生找资料、出闲置时，第一个想到的地方。搜索课程笔记、期末复习、考研与实习经验，也可以交易教材与数码。",
    url: env.siteUrl,
  },
  twitter: {
    card: "summary",
    title: "LLeeX 柳林电子交易所",
    description: "西财学生数字资料与校园实物交换社区",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#070d14" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-dvh bg-background text-foreground antialiased selection:bg-primary-subtle selection:text-primary-strong">
        {env.adsenseClient ? (
          <Script
            id="google-adsense"
            async
            strategy="afterInteractive"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(env.adsenseClient)}`}
          />
        ) : null}
        <ThemeProvider enableSystem defaultTheme="system">
          <div className="flex min-h-dvh flex-col">
            <GlobalMarketTicker />
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </div>
          <CommandPalette />
        </ThemeProvider>
      </body>
    </html>
  );
}