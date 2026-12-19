"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { normalizeLook } from "@/lib/avatar";
import { hunterFigureSvg } from "@/lib/hunter-figure-svg";
import { Countdown } from "@/components/Countdown";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const POLL_MS = 15000;
/** The room one hunter takes on screen (figure above the spot, name below): those closer than this stand apart. */
const CELL_W = 80;
const CELL_H = 66;
/** Feet sit this far down the cell (the figure is above them, the name below). */
const FEET = 42;
/** Kept clear for the news (bottom); the top is kept clear for however tall the hunt's details are. */
const BOTTOM = 50;

type Field = {
  title: string;
  prize: string;
  winners: number;
  startsAt: string;
  endsAt: string;
  keys: number;
  count: number;
  hunters: { name: string; look: unknown; keys: number; lng: number; lat: number }[];
  board: { name: string; keys: number; place: number | null }[];
  events: { at: string; kind: string; text: string }[];
};

/** "just now", "12 min ago", "3 h ago", "2 d ago". */
function ago(iso: string, now: number) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/**
 * The home page's live map (owner, 19 Dec 2026: "show them on the map. Do not make the map static", "make sure everyone
 * shows at one glance", "show all the things we have on the broadcast page"): every hunter in the next hunt standing
 * where they are in their own look with their name; those close together set out side by side with a line to their
 * real spot; the hunt's name, prize, keys and hunters, the countdown, the leaderboard and the latest news, as on the
 * broadcast. It loads only when scrolled to (MapLibre is heavy for a phone) and reads public_hunt_field every 15 s.
 * Two fingers to move it on a phone, so the page still scrolls.
 */
export function HomeLiveMap() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [field, setField] = useState<Field | null>(null);
  const [board, setBoard] = useState(true);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(0);
  const [turned, setTurned] = useState(false);
  const [isGlobe, setIsGlobe] = useState(false);
  const boardRef = useRef(true);
  const head = useRef<HTMLDivElement>(null);
  const respread = useRef<() => void>(() => {});
  /** Below the hunt's details (they wrap to more lines on a phone). */
  const topClear = () => (head.current ? head.current.offsetTop + head.current.offsetHeight + 8 : 92);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVisible(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The news line: one item at a time, the next every 5 s; "3 h ago" kept fresh
  useEffect(() => {
    const t = window.setInterval(() => {
      setTick((n) => n + 1);
      setNow(Date.now());
    }, 5000);
    return () => window.clearInterval(t);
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
      // A phone: the world as a globe to turn with a finger (owner, 19 Dec 2026: "since mobile is small, it cannot fit
      // in all the users at a glance… make the map a globe… focus on where they are much and display that first")
      const globe = box.current.clientWidth < 640;
      if (globe) {
        setIsGlobe(true);
        boardRef.current = false;
        setBoard(false);
      }
      setWorkerUrl("/maplibre-gl-worker.mjs");
      const supabase = createClient();
      const map = new MapLibre({
        container: box.current,
        style: MAP_STYLE,
        center: [3.38, 6.52],
        zoom: 1.6,
        cooperativeGestures: !globe, // the globe turns with one finger; the flat map needs two, so the page still scrolls
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
      map.touchZoomRotate.disableRotation();
      foldAttribution(map);
      map.on("load", () => styleMapForGame(map));
      if (globe) map.on("style.load", () => map.setProjection({ type: "globe" }));
      /** Round the back of the globe: not drawn, and left out when setting people out. */
      const hidden = (m: Mk) => {
        if (!globe) return false;
        // More than ~80° round the world from the middle of the view: past the globe's edge
        const r = Math.PI / 180, p = m.marker.getLngLat(), c = map.getCenter();
        const cos = Math.sin(p.lat * r) * Math.sin(c.lat * r) + Math.cos(p.lat * r) * Math.cos(c.lat * r) * Math.cos((p.lng - c.lng) * r);
        return cos < Math.cos(80 * r);
      };

      type Mk = { marker: InstanceType<typeof Marker>; el: HTMLDivElement; fig: string; label: string };
      const markers = new Map<string, Mk>();
      let fitted = false;

      // Lines from where a hunter really is to where they stand in their group, under the figures
      const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      lines.setAttribute("class", "pointer-events-none absolute inset-0 size-full");
      map.getCanvasContainer().appendChild(lines);
      let laid: { m: Mk; dx: number; dy: number }[] = [];
      const drawLines = () => {
        let out = "";
        for (const x of laid) {
          if (Math.abs(x.dx) < 1 && Math.abs(x.dy) < 1) continue;
          const p = map.project(x.m.marker.getLngLat());
          out +=
            `<line x1="${p.x}" y1="${p.y}" x2="${p.x + x.dx}" y2="${p.y + x.dy}" stroke="#0e1320" stroke-opacity="0.55" stroke-width="1.5"/>` +
            `<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#f4b41a" stroke="#0e1320" stroke-width="1.5"/>`;
        }
        lines.innerHTML = out;
      };
      const setName = (m: Mk, text: string) => {
        const name = m.el.querySelector<HTMLElement>(".name")!;
        if (name.textContent !== text) name.textContent = text;
      };

      /**
       * Everyone at one glance: hunters who would stand on top of each other form a small group, side by side round
       * where they are, each with their own figure and name and a line to their real spot; groups are then nudged apart
       * so none covers another, all kept inside the map and clear of the details.
       */
      const spread = () => {
        const W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
        const maxCols = Math.max(1, Math.floor((W - 16) / CELL_W));
        const TOP = topClear();
        const maxRows = Math.max(1, Math.floor((H - TOP - BOTTOM) / CELL_H));
        type Item = { m: Mk; p: { x: number; y: number } };
        const all: Item[] = [];
        for (const m of markers.values()) {
          if (hidden(m)) m.el.style.display = "none";
          else all.push({ m, p: map.project(m.marker.getLngLat()) });
        }
        // Those whose spots are closer than a hunter's room: one group (and whoever is close to any of them)
        const parent = all.map((_, i) => i);
        const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++)
            if (Math.abs(all[i].p.x - all[j].p.x) < CELL_W && Math.abs(all[i].p.y - all[j].p.y) < CELL_H) parent[root(i)] = root(j);
        const byRoot = new Map<number, Item[]>();
        all.forEach((it, i) => byRoot.set(root(i), [...(byRoot.get(root(i)) ?? []), it]));
        const clampX = (x: number, w: number) => Math.min(Math.max(8, x), Math.max(8, W - 8 - w));
        const clampY = (y: number, h: number) => Math.min(Math.max(TOP, y), Math.max(TOP, H - BOTTOM - h));
        const groups = [...byRoot.values()].map((items) => {
          const n = Math.min(items.length, maxCols * maxRows);
          const cols = items.length === 1 ? 1 : Math.min(maxCols, Math.ceil(Math.sqrt(n * 1.5)));
          const rows = Math.ceil(n / cols);
          const w = cols * CELL_W, h = rows * CELL_H;
          const cx = items.reduce((t, i) => t + i.p.x, 0) / items.length, cy = items.reduce((t, i) => t + i.p.y, 0) / items.length;
          return { items, cols, room: cols * rows, x: clampX(cx - w / 2, w), y: clampY(cy - (items.length === 1 ? FEET : h / 2), h), w, h };
        });
        // Nudge groups apart (each moves half the overlap, along the shorter way)
        for (let pass = 0; pass < 40; pass++) {
          let moved = false;
          for (let i = 0; i < groups.length; i++)
            for (let j = i + 1; j < groups.length; j++) {
              const a = groups[i], b = groups[j];
              const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
              const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
              if (ox <= 0 || oy <= 0) continue;
              moved = true;
              if (ox < oy) {
                const d = (ox / 2 + 1) * (a.x < b.x ? 1 : -1);
                a.x = clampX(a.x - d, a.w);
                b.x = clampX(b.x + d, b.w);
              } else {
                const d = (oy / 2 + 1) * (a.y < b.y ? 1 : -1);
                a.y = clampY(a.y - d, a.h);
                b.y = clampY(b.y + d, b.h);
              }
            }
          if (!moved) break;
        }
        laid = [];
        for (const g of groups) {
          // Top to bottom, then left to right, as they really are
          const byY = [...g.items].sort((a, b) => a.p.y - b.p.y);
          const shown = byY.slice(0, g.room);
          const rows: Item[][] = [];
          for (let r = 0; r * g.cols < shown.length; r++) rows.push(shown.slice(r * g.cols, r * g.cols + g.cols).sort((a, b) => a.p.x - b.p.x));
          rows.forEach((row, r) => {
            const pad = ((g.cols - row.length) * CELL_W) / 2; // a short last row sits in the middle
            row.forEach((it, c) => {
              const dx = g.x + pad + c * CELL_W + CELL_W / 2 - it.p.x, dy = g.y + r * CELL_H + FEET - it.p.y;
              it.m.marker.setOffset([dx, dy]);
              it.m.el.style.display = "";
              setName(it.m, it.m.label);
              laid.push({ m: it.m, dx, dy });
            });
          });
          for (const it of byY.slice(g.room)) it.m.el.style.display = "none";
          const extra = g.items.length - shown.length;
          if (extra > 0) {
            const lastRow = rows[rows.length - 1];
            setName(lastRow[lastRow.length - 1].m, `+${extra + 1} more here`);
          }
        }
        drawLines();
      };

      async function poll() {
        const { data } = await supabase.rpc("public_hunt_field");
        if (disposed || !data) return;
        const f = data as Field;
        setField(f);
        setNow(Date.now());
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
          m.label = h.keys ? `${h.name} · ${h.keys}/${f.keys}` : h.name;
          m.el.dataset.kind = f.board[0]?.name === h.name && h.keys > 0 ? "leader" : "hunter";
          const key = JSON.stringify(h.look ?? null);
          if (m.fig !== key) {
            m.fig = key;
            m.el.querySelector<HTMLElement>(".fig")!.innerHTML = hunterFigureSvg(normalizeLook(h.look), 24);
          }
        }
        for (const [name, m] of markers)
          if (!seen.has(name)) {
            m.marker.remove();
            markers.delete(name);
          }
        // The first time: frame everyone (a whole country, or the world when they're spread out), clear of the details
        if (!fitted && f.hunters.length) {
          fitted = true;
          const b = new LngLatBounds();
          f.hunters.forEach((h) => b.extend([h.lng, h.lat]));
          if (globe) {
            // Where most of them are: the hunter with the most others within ~2,000 km, and that crowd's middle
            const rad = Math.PI / 180;
            const km = (a: { lng: number; lat: number }, c: { lng: number; lat: number }) =>
              6371 * Math.acos(Math.min(1, Math.sin(a.lat * rad) * Math.sin(c.lat * rad) + Math.cos(a.lat * rad) * Math.cos(c.lat * rad) * Math.cos((a.lng - c.lng) * rad)));
            let best = f.hunters;
            for (const h of f.hunters) {
              const near = f.hunters.filter((o) => km(h, o) < 2000);
              if (near.length > best.length || best === f.hunters) best = near;
            }
            const lng = best.reduce((t, h) => t + h.lng, 0) / best.length, lat = best.reduce((t, h) => t + h.lat, 0) / best.length;
            map.jumpTo({ center: [lng, lat], zoom: best.length > 1 && best.every((h) => km(h, best[0]) < 300) ? 4 : 1.6 });
          } else map.fitBounds(b, { padding: { top: topClear() + 20, bottom: BOTTOM + 20, left: 60, right: boardRef.current ? 240 : 60 }, maxZoom: 11, duration: 0 });
        }
        spread();
      }
      respread.current = spread;
      map.on("move", drawLines);
      if (globe) {
        map.on("move", () => markers.size <= 60 && spread()); // people come round the globe as it turns
        map.once("dragstart", () => setTurned(true));
      }
      map.on("moveend", spread);
      map.on("zoom", () => markers.size <= 60 && spread());
      map.on("resize", spread);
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

  // Once the hunt's details are drawn (their height decides the room left at the top), set everyone out again
  useEffect(() => {
    if (field) requestAnimationFrame(() => respread.current());
  }, [field]);

  const f = field;
  const live = f ? now >= Date.parse(f.startsAt) : false;
  const news = f?.events.length ? f.events[tick % f.events.length] : null;
  const more = f ? f.count - f.board.length : 0;

  return (
    <div className="loota-home-map relative h-[440px] overflow-hidden rounded-3xl bg-[#AAD3DF] ring-1 ring-line sm:h-[540px]">
      <div ref={box} className="size-full" aria-label="Live map of the hunters in the next hunt" role="img" />

      {/* The hunt: its name, keys, hunters, prize and the countdown, as on the broadcast */}
      <div ref={head} className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex max-w-[calc(100%-1.25rem)] flex-col items-start gap-1.5 sm:left-3 sm:top-3 sm:max-w-[calc(100%-16rem)]">
        <div className="flex max-w-full items-center gap-2 rounded-xl bg-ink/90 px-2.5 py-1.5 shadow-lg">
          <span className={`inline-flex shrink-0 items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider ${live ? "text-danger" : "text-gold"}`}>
            <span className={`size-2 rounded-full ${live ? "loota-live-dot bg-danger" : "bg-gold"}`} aria-hidden="true" />
            {live ? "Live" : "Upcoming"}
          </span>
          <b className="truncate font-display text-sm text-paper sm:text-base">{f?.title ?? "Live map"}</b>
        </div>
        {f && (
          <div className="flex flex-wrap gap-1.5 text-xs font-bold text-paper">
            <span className="rounded-lg bg-ink/90 px-2 py-1" title="Keys">🗝️ {f.keys}</span>
            <span className="rounded-lg bg-ink/90 px-2 py-1" title="Hunters">👥 {f.count}</span>
            <span className="rounded-lg bg-ink/90 px-2 py-1 text-gold" title="Prize">🏆 {f.prize}</span>
            <span className="rounded-lg bg-ink/90 px-2 py-1">
              ⏱ {live ? "Ends in" : "Starts in"} <Countdown to={live ? f.endsAt : f.startsAt} fallback="…" />
            </span>
          </div>
        )}
      </div>

      {/* The leaderboard: the top 5 (on a phone: folded away by the news line till asked for, opening upwards) */}
      {f && (
        <div className="absolute bottom-2.5 right-11 z-20 flex flex-col-reverse items-end gap-1.5 sm:bottom-auto sm:right-3 sm:top-3 sm:flex-col">
          <button
            type="button"
            onClick={() => setBoard((b) => !b)}
            aria-expanded={board}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ink/90 px-2.5 py-1.5 text-xs font-extrabold text-paper shadow-lg hover:text-gold"
          >
            🏆 <span className="sm:hidden">Top 5</span>
            <span className="hidden sm:inline">Leaderboard</span>
          </button>
          {board && (
            <ol className="w-[210px] rounded-xl bg-ink/90 p-2 text-[13px] text-paper shadow-lg">
              {f.board.map((b, i) => (
                <li key={b.name} className="flex items-center gap-2 px-1.5 py-1">
                  <span className="w-4 text-muted">{i + 1}</span>
                  <b className="min-w-0 flex-1 truncate">{b.name}</b>
                  <span className="tabular-nums text-muted">🗝️ {b.keys}/{f.keys}</span>
                </li>
              ))}
              {more > 0 && <li className="px-1.5 pt-1 text-xs text-muted">+ {more} more hunter{more === 1 ? "" : "s"}</li>}
            </ol>
          )}
        </div>
      )}

      {/* On the globe, till it's first turned: how to see the rest */}
      {isGlobe && !turned && f && (
        <span className="pointer-events-none absolute right-2.5 z-10 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-ink shadow-lg" style={{ top: "calc(50% - 14px)" }}>
          👆 Drag to turn the globe
        </span>
      )}

      {/* The latest news, one at a time: "3 h ago Pope joined the hunt" */}
      {news && (
        <p key={`${news.at}${news.text}`} className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 max-w-[calc(100%-9rem)] truncate rounded-xl bg-ink/90 px-2.5 py-1.5 text-[12px] sm:max-w-[calc(100%-4rem)] text-paper shadow-lg sm:bottom-3 sm:left-3 sm:text-sm" aria-live="polite">
          <span className="text-muted">{ago(news.at, now || Date.parse(news.at))}</span> <b>{news.text}</b>
        </p>
      )}
    </div>
  );
}
