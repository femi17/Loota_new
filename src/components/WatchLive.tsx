/** Where a hunt's live show is: "YouTube", "Facebook" or "TikTok" (from the link the owner pasted). */
export function streamPlatform(url: string) {
  const host = new URL(url).hostname.replace(/^(www|m)\./, "");
  return host === "youtu.be" || host.endsWith("youtube.com") ? "YouTube" : host === "fb.watch" || host.endsWith("facebook.com") ? "Facebook" : "TikTok";
}

/**
 * "Watch live" (owner, 4 Dec 2026: "how do we promote the live streaming on Youtube, so even if people are not playing
 * they can watch live"): the hunt's live show, opened in a new tab (the YouTube or Facebook app on a phone).
 */
export function WatchLive({ url, live, className = "" }: { url: string; live: boolean; className?: string }) {
  const where = streamPlatform(url);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-watch-live
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-danger font-extrabold text-white hover:brightness-110 ${className}`}
    >
      <span className={`size-2.5 rounded-full bg-white ${live ? "loota-live-dot" : ""}`} aria-hidden="true" />
      {live ? `Watch live on ${where}` : `Watch it live on ${where}`}
    </a>
  );
}
