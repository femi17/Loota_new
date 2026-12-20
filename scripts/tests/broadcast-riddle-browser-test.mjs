// The chapter riddle on the broadcast (owner, 20 Dec 2026: "Home users just need to know what the players are solving…
// we never reveal the answer"). On the Christmas hunt's broadcast (nothing published or changed), as a temporary owner,
// with the hunt's real riddles fed to the page (the route is empty until the hunt starts):
//   1. the route: owner only, and nothing before the hunt starts;
//   2. the field: the leader's riddle, without the hint (where to search) and with the line for home viewers;
//   3. following a hunter: their riddle and their name.
// The account is deleted.   SHOTS=<folder> BASE=http://localhost:3001 node scripts/tests/broadcast-riddle-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const HUNT = process.env.HUNT ?? "ad70e72d-3dda-4125-b3f6-73f90e3e35e6";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const until = async (fn, ms = 30000) => { for (let t = 0; t < ms; t += 500) { const v = await fn(); if (v) return v; await wait(500); } return null; };
let ownerId = null, browser;
try {
  const email = `briddle-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ownerId = data.user.id;
  await admin.from("profiles").update({ is_admin: true }).eq("id", ownerId);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  const cookie = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");

  // 1. The route
  const anon = await fetch(`${BASE}/api/broadcast/riddles?hunt=${HUNT}`);
  check("1. not signed in as the owner: refused", anon.status === 403, String(anon.status));
  const early = await (await fetch(`${BASE}/api/broadcast/riddles?hunt=${HUNT}`, { headers: { cookie } })).json();
  check("…the owner, before the hunt starts: no riddles yet", early.riddles && Object.keys(early.riddles).length === 0, JSON.stringify(early).slice(0, 80));

  // The hunt's real riddles, as the route gives them once it starts (its own code, run on the stored story)
  const { data: h } = await admin.from("hunts").select("story").eq("id", HUNT).single();
  const HINT = /^\W*(search|dig|leave)\b|detector/i;
  const withoutHint = (ps) => { if (ps.length < 2) return ps; const s = ps[ps.length - 1].split(/(?<=[.!?])\s+/); if (!s.some((x) => HINT.test(x))) return ps; const k = s.filter((x) => !HINT.test(x)).join(" ").trim(); return k ? [...ps.slice(0, -1), k] : ps.slice(0, -1); };
  const riddles = {};
  for (const ch of h.story.skeleton.chapters) if (ch.n >= 1) riddles[ch.n] = { title: ch.title, paragraphs: withoutHint((h.story.chapters?.[ch.n]?.text ?? "").split(/\n\s*\n/).map((p) => p.trim().replace(/^["“”]+\s*/, "").replace(/\s*["“”]+$/, "")).filter(Boolean)) };

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const show = await (await browser.createBrowserContext()).newPage();
  await show.setViewport({ width: 1920, height: 1080 });
  const problems = [];
  show.on("pageerror", (e) => problems.push(e.message));
  await show.setRequestInterception(true);
  show.on("request", (r) => (r.url().includes("/api/broadcast/riddles") ? r.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ riddles }) }) : r.continue()));
  await show.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await show.goto(`${BASE}/broadcast?hunt=${HUNT}`, { waitUntil: "domcontentloaded", timeout: 120000 });

  // 2. The field: the leader's riddle
  const card = await until(() => show.evaluate(() => { const el = document.querySelector("[data-riddle]"); return el ? { n: el.getAttribute("data-riddle"), text: el.textContent } : null; }), 60000);
  check("2. the riddle card on the broadcast", !!card, card ? `key ${card.n}` : "none");
  if (card) {
    const want = riddles[Number(card.n)];
    check("…the riddle the leader is on, in full", want.paragraphs.every((p) => card.text.includes(p.slice(0, 40))));
    check("…never the hint (where to search)", !/search the|dig |detector|alone\./i.test(card.text));
    check("…and the line for viewers at home", /solve it from home/i.test(card.text));
  }
  await wait(3000);
  await show.screenshot({ path: `${OUT}/broadcast-riddle-1-field.png` });

  // 3. Following a hunter from the leaderboard
  const name = await show.evaluate(() => { const b = document.querySelector("ol [data-rank] button:not([disabled])"); const n = b?.querySelector(".truncate")?.textContent ?? null; b?.click(); return n; });
  const followed = name && await until(() => show.evaluate((n) => { const el = document.querySelector("[data-riddle]"); return el && el.textContent.includes(`${n} is solving`) ? true : null; }, name), 30000);
  check("3. following a hunter: their riddle, with their name", !!followed, name ?? "no hunter to follow");
  await wait(2000);
  await show.screenshot({ path: `${OUT}/broadcast-riddle-2-follow.png` });
  check("no page errors", problems.length === 0, problems.slice(0, 2).join(" | "));
} catch (e) {
  fails++;
  console.log("ERROR", e?.message ?? e);
} finally {
  await browser?.close();
  if (ownerId) await admin.auth.admin.deleteUser(ownerId);
  console.log(fails ? `${fails} failed` : "all passed");
  process.exit(fails ? 1 : 0);
}
