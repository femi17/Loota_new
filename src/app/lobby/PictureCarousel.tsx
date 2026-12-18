"use client";

/* eslint-disable @next/next/no-img-element -- story pictures live in Supabase Storage, shown as they are */
import { useEffect, useState } from "react";

/**
 * A hunt's story pictures in the lobby (owner, 18 Dec 2026: "the picture and the details about the hunt shows there"):
 * one at a time, crossfading every few seconds, with dots to pick one. Still for people who ask for less motion.
 */
export function PictureCarousel({ pictures, title }: { pictures: string[]; title: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (pictures.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setShown((i) => (i + 1) % pictures.length), 5000);
    return () => window.clearInterval(timer);
  }, [pictures.length]);
  return (
    <div className="absolute inset-0 bg-ink">
      {pictures.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === 0 ? `${title}: a picture from the story` : ""}
          aria-hidden={i === shown ? undefined : true}
          loading={i === 0 ? "eager" : "lazy"}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${i === shown ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      {pictures.length > 1 && (
        <div className="absolute bottom-3 right-3 flex gap-1.5 rounded-full bg-ink/60 px-2.5 py-2">
          {pictures.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setShown(i)}
              aria-label={`Show picture ${i + 1} of ${pictures.length}`}
              aria-current={i === shown}
              className={`h-2 rounded-full transition-all ${i === shown ? "w-5 bg-gold" : "w-2 bg-paper/60 hover:bg-paper"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
