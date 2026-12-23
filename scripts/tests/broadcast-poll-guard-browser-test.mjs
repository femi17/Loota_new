// The broadcast's polls wait for the server (23 Dec 2026, after the overnight outage): broadcast_motion (every 1 s)
// and broadcast_state (every 4 s) used to be sent on the clock whether or not the last answer had come back, so a slow
// database got a pile of them. On the Christmas hunt's broadcast (read only), as a temporary owner; the browser holds
// the answers back to play a slow server, then a failing one:
//   1. fast: motion about once a second, state about every 4 s, never two of one kind waiting at once;
//   2. slow (each answer 5 s late): still one at a time, and far fewer sent;
//   3. failing (500s): spaced out, not every second;
//   4. back to normal: about once a second again.
// The account is deleted.   BASE=http://localhost:3001 node scripts/tests/broadcast-poll-guard-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "http://localhost:3000";
const HUNT = process.env.HUNT ?? "ad70e72d-3dda-4125-b3f6-73f90e3e35e6";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
let ownerId = null, browser;
try {
  const email = `bguard-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  ownerId = data.user.id;
  await admin.from("profiles").update({ is_admin: true, prize_eligible: false }).eq("id", ownerId);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const show = await (await browser.createBrowserContext()).newPage();
  await show.setViewport({ width: 1600, height: 900 });
  await show.setRequestInterception(true);
  let mode = "fast"; // fast | slow | fail
  const stats = { motion: { sent: 0, open: 0, maxOpen: 0, at: [] }, state: { sent: 0, open: 0, maxOpen: 0, at: [] } };
  const reset = () => { for (const s of Object.values(stats)) Object.assign(s, { sent: 0, maxOpen: s.open, at: [] }); };
  show.on("request", async (r) => {
    const kind = r.url().includes("/rpc/broadcast_motion") ? "motion" : r.url().includes("/rpc/broadcast_state") ? "state" : null;
    if (!kind || r.method() !== "POST") return r.continue();
    const s = stats[kind];
    s.sent++; s.open++; s.maxOpen = Math.max(s.maxOpen, s.open); s.at.push(Date.now());
    const m = mode;
    try {
      if (m === "fail") { await wait(200); return r.respond({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ message: "test failure" }) }); }
      const res = await fetch(r.url(), { method: "POST", headers: r.headers(), body: r.postData() });
      const body = await res.text();
      if (m === "slow") await wait(5000);
      return r.respond({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
    } catch {
      return r.continue();
    } finally {
      s.open--;
    }
  });
  await show.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await show.goto(`${BASE}/broadcast?hunt=${HUNT}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  for (let t = 0; t < 90 && stats.state.sent < 2; t++) await wait(1000);
  await wait(3000);

  const gaps = (at) => at.slice(1).map((t, i) => t - at[i]);
  reset(); await wait(16000);
  check("fast: motion about once a second", stats.motion.sent >= 11 && stats.motion.sent <= 18, `${stats.motion.sent} in 16 s`);
  check("fast: state about every 4 s", stats.state.sent >= 3 && stats.state.sent <= 5, `${stats.state.sent} in 16 s`);
  check("fast: never two of one kind waiting", stats.motion.maxOpen <= 1 && stats.state.maxOpen <= 1, `motion ${stats.motion.maxOpen}, state ${stats.state.maxOpen}`);

  mode = "slow"; reset(); await wait(30000);
  check("slow: one motion question at a time", stats.motion.maxOpen <= 1, `max ${stats.motion.maxOpen}`);
  check("slow: one state question at a time", stats.state.maxOpen <= 1, `max ${stats.state.maxOpen}`);
  check("slow: far fewer motion questions (was 30)", stats.motion.sent <= 6, `${stats.motion.sent} in 30 s`);
  check("slow: fewer state questions (was 8)", stats.state.sent <= 3, `${stats.state.sent} in 30 s`);

  mode = "fail"; await wait(6000); reset(); await wait(30000);
  const fg = gaps(stats.motion.at);
  check("failing: motion spaced out, not every second", stats.motion.sent <= 12 && Math.min(...fg) >= 1900, `${stats.motion.sent} in 30 s, gaps ${fg.join(",")}`);
  check("failing: state spaced out", stats.state.sent <= 5, `${stats.state.sent} in 30 s`);

  mode = "fast"; await wait(20000); reset(); await wait(12000);
  check("back to normal: motion about once a second again", stats.motion.sent >= 9, `${stats.motion.sent} in 12 s`);
  check("back to normal: state again", stats.state.sent >= 2, `${stats.state.sent} in 12 s`);
} catch (e) {
  fails++;
  console.log("FAIL  error:", e?.message ?? e);
} finally {
  await browser?.close();
  if (ownerId) {
    const { error } = await admin.auth.admin.deleteUser(ownerId);
    console.log(error ? `cleanup FAILED: ${error.message}` : "test account deleted");
  }
  console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
  process.exit(fails ? 1 : 0);
}
