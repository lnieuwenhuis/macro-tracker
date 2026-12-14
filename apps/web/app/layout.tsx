import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";

import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { DEFAULT_THEME, STORAGE_KEY, THEMES } from "@/lib/themes";
import {
  TIMEZONE_COOKIE_MAX_AGE_SECONDS,
  TIMEZONE_COOKIE_NAME,
} from "@/lib/timezone";
import { NONCE_HEADER } from "@/proxy";

import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
  viewportFit: "cover",
  themeColor: "#111417",
};

export const metadata: Metadata = {
  title: "Macro Tracker",
  description: "Track daily meals and compare macro averages across time.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Macro Tracker",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.svg", type: "image/svg+xml" }],
  },
};

const themeInitScript = `
  try {
    var KEY = ${JSON.stringify(STORAGE_KEY)};
    var VALID = ${JSON.stringify(THEMES.map(({ id }) => id))};
    var DARK = ${JSON.stringify(THEMES.filter(({ colorScheme }) => colorScheme === "dark").map(({ id }) => id))};
    var stored = window.localStorage.getItem(KEY);
    if (stored === "light") { stored = "sandstone"; window.localStorage.setItem(KEY, stored); }
    if (stored === "dark")  { stored = "ember";     window.localStorage.setItem(KEY, stored); }
    var theme = VALID.includes(stored) ? stored : ${JSON.stringify(DEFAULT_THEME)};
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = DARK.includes(theme) ? "dark" : "light";
  } catch (e) {}
`;

// Runs during initial HTML parse, so the zone is on the cookie jar for every subsequent request, including RSC fetches.
const timeZoneInitScript = `
  try {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) {
      var encoded = encodeURIComponent(tz);
      if (document.cookie.split("; ").indexOf(${JSON.stringify(TIMEZONE_COOKIE_NAME)} + "=" + encoded) === -1) {
        document.cookie = ${JSON.stringify(TIMEZONE_COOKIE_NAME)} + "=" + encoded
          + "; path=/; max-age=${TIMEZONE_COOKIE_MAX_AGE_SECONDS}; samesite=lax"
          + (location.protocol === "https:" ? "; secure" : "");
      }
    }
  } catch (e) {}
`;

// script-src is nonce-based (proxy.ts); the nonce prop is load-bearing, since next/script replays props onto it.
// A missing nonce is blocked silently (mt_tz never set); reading headers() opts every route into dynamic rendering.
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get(NONCE_HEADER) ?? undefined;

  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <Script id="theme-init" strategy="beforeInteractive" nonce={nonce}>
          {themeInitScript}
        </Script>
        <Script id="timezone-init" strategy="beforeInteractive" nonce={nonce}>
          {timeZoneInitScript}
        </Script>
        <ServiceWorkerRegister />
        <OfflineBanner />
        {children}
      </body>
    </html>
  );
}
