"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { normalizeLook } from "@/lib/avatar";
import { hunterFigureSvg } from "@/lib/hunter-figure-svg";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const POLL_MS = 15000;
/** Name tags closer than this (pixels) fold into one "👥 n hunters here" tag. */
const TAG_W = 90;
const TAG_H = 26;

type Field = {
  title: string;
  count: number;
  hunters: { name: string; look: unknown; keys: number; lng: number; lat: number }[];
};

/**
 * The home page's live map (owner, 19 Dec 2026: "show them on the map. Do not make the map static"): every hunter in
 * the next hunt standing where they are, in their own look, with their name; nearby ones share a tag. It loads only
 * when scrolled to (MapLibre is heavy for a phone), reads public_hunt_field every 15 s and moves people as they move.
 * Two fingers to move it on a phone, so the page still scrolls.
 */
export function HomeLiveMap() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVisible(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !box.current) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [{ Map: MapLibre, Marker, LngLatBounds, setWorkerUrl }, { createClient }, { styleMapForGame }, { foldAttribution }] = await Promise.all([
        import("maplibre-gl"),
        import("@/lib/supabase/client"),
        import("@/game/mapStyle"),
        import("@/game/attribution"),
      ]);
      if (disposed || !box.current) return;
      setWorkerUrl("/maplibre-gl-worker.mjs");
      const supabase = createClient();
      const map = new MapLibre({
        container: box.current,
        style: MAP_STYLE,
        center: [3.38, 6.52],
        zoom: 1.6,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
      map.touchZoomRotate.disableRotation();
      foldAttribution(map);
      map.on("load", () => styleMapForGame(map));

      const markers = new Map<string, { marker: InstanceType<typeof Marker>; el: HTMLDivElement; fig: string; label: string }>();
      let fitted = false;

      /** Fold tags that would sit on top of each other into one, the first (most keys) leading. */
      const group = () => {
        const tagged = [...markers.values()].map((m) => ({ m, at: map.project(m.marker.getLngLat()) }));
        const groups: { lead: (typeof tagged)[number]; n: number; names: string[] }[] = [];
        for (const x of tagged) {
          const g = groups.find((g) => Math.abs(g.lead.at.x - x.at.x) < TAG_W && Math.abs(g.lead.at.y - x.at.y) < TAG_H);
          if (g) {
            g.n++;
            g.names.push(x.m.label);
            x.m.el.dataset.grouped = "true";
            x.m.el.dataset.group = "";
          } else {
            groups.push({ lead: x, n: 1, names: [x.m.label] });
            x.m.el.dataset.grouped = "false";
          }
        }
        for (const g of groups) {
          const name = g.lead.m.el.querySelector<HTMLElement>(".name")!;
          const text = g.n > 1 ? `👥 ${g.n} hunters here · ${g.names.slice(0, 2).join(", ")}${g.n > 2 ? ` +${g.n - 2}` : ""}` : g.lead.m.label;
          if (name.textContent !== text) name.textContent = text;
          g.lead.m.el.dataset.group = g.n > 1 ? "yes" : "";
        }
      };

      async function poll() {
        const { data } = await supabase.rpc("public_hunt_field");
        if (disposed || !data) return;
        const f = data as Field;
        setCount(f.count);
        const seen = new Set<string>();
        for (const h of f.hunters) {
          seen.add(h.name);
          let m = markers.get(h.name);
          if (!m) {
            const el = document.createElement("div");
            el.className = "loota-hunter-marker";
            el.dataset.kind = "hunter";
            el.innerHTML = '<span class="fig"></span><span class="dot"></span><span class="name"></span>';
            m = { marker: new Marker({ element: el, anchor: "top" }).setLngLat([h.lng, h.lat]).addTo(map), el, fig: "", label: "" };
            markers.set(h.name, m);
          }
          m.marker.setLngLat([h.lng, h.lat]);
          m.label = h.keys ? `${h.name} · ${h.keys} key${h.keys === 1 ? "" : "s"}` : h.name;
          const key = JSON.stringify(h.look ?? null);
          if (m.fig !== key) {
            m.fig = key;
            m.el.querySelector<HTMLElement>(".fig")!.innerHTML = hunterFigureSvg(normalizeLook(h.look), 24);
          }
        }
        for (const [name, m] of markers) if (!seen.has(name)) { m.marker.remove(); markers.delete(name); }
        // The first time: frame everyone (a whole country, or the world when they're spread out)
        if (!fitted && f.hunters.length) {
          fitted = true;
          const b = new LngLatBounds();
          f.hunters.forEach((h) => b.extend([h.lng, h.lat]));
          map.fitBounds(b, { padding: { top: 90, bottom: 50, left: 70, right: 70 }, maxZoom: 11, duration: 0 });
        }
        group();
      }
      map.on("moveend", group);
      map.on("zoom", group);
      const start = () => void poll();
      if (map.loaded()) start();
      else map.once("load", start);
      const timer = window.setInterval(() => !document.hidden && void poll(), POLL_MS);
      cleanup = () => {
        window.clearInterval(timer);
        map.remove();
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [visible]);

  return (
    <div className="relative h-[380px] overflow-hidden rounded-3xl bg-[#AAD3DF] ring-1 ring-line sm:h-[520px]">
      <div ref={box} className="size-full" aria-label="Live map of the hunters in the next hunt" role="img" />
      <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-2 rounded-full bg-ink/90 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-paper">
        <span className="loota-live-dot size-2 rounded-full bg-danger" aria-hidden="true" /> Live map{count !== null ? ` · ${count} hunters` : ""}
      </span>
    </div>
  );
}
