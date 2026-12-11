"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The Meta (Facebook) Pixel, to measure the Facebook ads (owner, 4 Dec 2026). Off until NEXT_PUBLIC_META_PIXEL_ID is
 * set in Vercel; then a PageView on every page (the first by the pixel's own snippet, later ones on navigation) and
 * the events below. The privacy page says so.
 */
const ID = /^\d{6,20}$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "") ? process.env.NEXT_PUBLIC_META_PIXEL_ID : null;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function MetaPixel() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (!ID) return;
    if (first.current) {
      first.current = false;
      return;
    }
    window.fbq?.("track", "PageView");
  }, [path]);
  if (!ID) return null;
  // Meta's snippet, with one change: on the game (/play) its ~200 KB of code is fetched only once the map is drawn
  // (the "loota:map-ready" event from components/game/lazy.tsx, or after 15 s), so on a slow phone connection it
  // doesn't hold the map back (owner, 11 Dec 2026: "Is loota built to be fast?"). Until then fbq queues every event,
  // the PageView too, and sends them when the code arrives.
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];var go=function(){if(t)return;t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)};if(/^\\/play(\\/|$)/.test(f.location.pathname)){f.addEventListener('loota:map-ready',go,{once:true});setTimeout(go,15000)}else go()}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${ID}');fbq('track','PageView');`}
    </Script>
  );
}

/** A standard Meta event, once per browser when `once` names it (e.g. a sign-up finished). */
export function trackPixel(event: string, once?: string) {
  if (!ID || typeof window === "undefined") return;
  if (once) {
    try {
      const key = `loota-pixel-${once}`;
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // private mode: send it anyway
    }
  }
  window.fbq?.("track", event);
}
