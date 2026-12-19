// A new hunter shows up on the broadcast by themselves (owner, 19 Dec 2026: "I hope the broadcast map shows live update
// if a new user joins"): the broadcast of a test hunt is open; a hunter who has set their home but never opened the map
// joins from the lobby (the test hunt's own Join, found by its id, never another hunt's); within a few polls they are on
// the leaderboard, the hunters count goes up, the ticker says they joined, and they stand on the map at their home (a
// public spot). Everything made is deleted.
//   SHOTS=<folder> node scripts/tests/broadcast-new-joiner-browser-test.mts   (with the app on BASE, default localhost:3000)
import { createRequire } from "node:module";
const app = createRequire(new URL("../../package.json", import.meta.url));
const puppeteer = app("puppeteer-core");
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const BASE = process.env.BASE ?? "http://localhost:3000";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ago = (s: number) => new Date(Date.now() - s * 1000).toISOString();
const ids: string[] = [];
let huntId: string | null = null;
let browser: import("puppeteer-core").Browser | undefined;
let fails = 0;
const check = (label: string, ok: boolean, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const stamp = Date.now() % 1000;
const user = async (tag: string) => {
  const email = `bjoin-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!data?.user) throw new Error(`user ${tag}: ${error?.message}`);
  ids.push(data.user.id);
  return { id: data.user.id as string, email, password };
};
const cookiesFor = async (u: { email: string; password: string }) => {
  const jar = new Map<string, string>();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (l: { name: string; value: string }[]) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: u.email, password: u.password });
  return [...jar].map(([n, value]) => ({ name: n, value, domain: new URL(BASE).hostname, path: "/" }));
};

try {
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  const old = await user("old");
  const fresh = await user("new");
  const key = [3.3792, 6.5244]; // Yaba
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Join test (automated)", prize: "₦1", winners: 1, starts_at: new Date(Date.now() + 3 * 86400e3).toISOString(), ends_at: new Date(Date.now() + 4 * 86400e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: key[0], area_lat: key[1], area_radius_m: 1500, spot_lng: key[0], spot_lat: key[1], exact_m: 120 });
  // One hunter already in; the new one has a home (a public spot) and has never opened the map
  await admin.from("profiles").update({ username: `J${stamp}_old`, home_lng: key[0] - 0.01, home_lat: key[1] }).eq("id", old.id);
  await admin.from("player_positions").upsert({ user_id: old.id, lng: key[0] - 0.01, lat: key[1], mode: "walk", updated_at: ago(5) });
  await admin.from("hunt_players").insert({ hunt_id: huntId, user_id: old.id, joined_at: ago(600) });
  const home = [key[0] + 0.012, key[1] + 0.006];
  await admin.from("profiles").update({ username: `J${stamp}_new`, home_lng: home[0], home_lat: home[1] }).eq("id", fresh.id);
  const { data: before } = await admin.from("player_positions").select("user_id").eq("user_id", fresh.id).maybeSingle();
  check("the new hunter has no position yet", !before);

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const problems: string[] = [];
  const bc = await browser!.newPage();
  bc.on("pageerror", (e) => problems.push((e as Error).message));
  await bc.setViewport({ width: 1600, height: 900 });
  await bc.setCookie(...(await cookiesFor(owner)));
  await bc.goto(`${BASE}/broadcast?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  let text = "";
  for (let t = 0; t < 120 && !/Leaderboard/.test(text); t++) { await wait(500); text = await bc.evaluate(() => document.body.innerText); }
  await bc.evaluate(() => { const b = document.querySelector('button[aria-label^="Auto camera"]'); if (b?.getAttribute("aria-pressed") === "true") (b as HTMLButtonElement).click(); });
  await bc.evaluate(() => (document.querySelector('button[aria-label="Whole field"]') as HTMLButtonElement | null)?.click());
  await wait(5000);
  const names = () => bc.evaluate(() => [...document.querySelectorAll(".loota-hunter-marker .name")].map((n) => n.textContent ?? ""));
  check("before: only the hunter already in is on the map", (await names()).some((n) => n.startsWith(`J${stamp}_old`)) && !(await names()).some((n) => n.startsWith(`J${stamp}_new`)));

  // The new hunter joins from the lobby: this test hunt's own Join button
  const lp = await browser!.newPage();
  await lp.setViewport({ width: 390, height: 844 });
  await lp.setCookie(...(await cookiesFor(fresh)));
  await lp.goto(`${BASE}/lobby`, { waitUntil: "networkidle2", timeout: 180000 });
  const pressed = await lp.evaluate((id) => {
    const input = document.querySelector<HTMLInputElement>(`form input[name="hunt"][value="${id}"]`);
    const button = input?.form?.querySelector<HTMLButtonElement>('button[type="submit"]');
    button?.click();
    return !!button;
  }, huntId);
  check("the new hunter presses Join on the test hunt in the lobby", pressed);
  await lp.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await lp.close(); // leaves before the map could save anything: the join itself must put them on the map
  await bc.bringToFront(); // the broadcast polls slower in a background tab
  const { data: pos } = await admin.from("player_positions").select("lng, lat").eq("user_id", fresh.id).maybeSingle();
  check("joining gives them a position at their home", !!pos && Math.abs(pos.lng - home[0]) < 1e-6 && Math.abs(pos.lat - home[1]) < 1e-6, JSON.stringify(pos));

  // The broadcast, untouched: they appear by themselves
  let seen: string[] = [];
  const t0 = Date.now();
  for (let t = 0; t < 40 && !seen.some((n) => n.startsWith(`J${stamp}_new`)); t++) { await wait(500); seen = await names(); }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  check("the broadcast shows the new hunter standing on the map, without a reload", seen.some((n) => n.startsWith(`J${stamp}_new`)), `${secs} s after joining`);
  const figure = await bc.evaluate((n) => { const m = [...document.querySelectorAll(".loota-hunter-marker")].find((x) => x.querySelector(".name")?.textContent?.startsWith(n)); return !!m?.querySelector(".fig svg"); }, `J${stamp}_new`);
  check("…in their own figure", figure);
  const after = await bc.evaluate(() => document.body.innerText);
  check("…on the leaderboard, and the ticker says they joined", after.includes(`J${stamp}_new`) && new RegExp(`J${stamp}_new joined the hunt`).test(after));
  await bc.screenshot({ path: `${OUT}/broadcast-new-joiner.png` });
  check("no errors on the broadcast", problems.length === 0, problems.slice(0, 3).join(" / "));
} catch (e) {
  fails++;
  console.log("ERROR", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("hunt_events").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  await admin.from("player_positions").delete().in("user_id", ids);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  console.log(`hunt and ${ids.length} test accounts deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
