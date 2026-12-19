// The whole field on the broadcast shows each hunter standing in their own look with their name under them (owner,
// 19 Dec 2026: "Instead of showing just dot and name, can we actually show their avatar standing with their name"):
// 8 hunters around Yaba with different looks (one leading, one in a Key Trial, one finished). Every marker has its
// figure drawn in that hunter's colours, its feet on the hunter's spot and the name just below; the ring at the feet
// keeps the gold / purple / green. Everything made is deleted.
//   SHOTS=<folder> node scripts/tests/broadcast-avatars-browser-test.mts   (with the app on BASE, default localhost:3000)
import { createRequire } from "node:module";
import { lookForId } from "../../src/lib/avatar.ts";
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
let huntId: string | null = null, browser: import("puppeteer-core").Browser | undefined;
let fails = 0;
const check = (label: string, ok: boolean, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const stamp = Date.now() % 1000;
const user = async (tag: string) => {
  const email = `bavatar-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!data?.user) throw new Error(`user ${tag}: ${error?.message}`);
  ids.push(data.user.id);
  return { id: data.user.id as string, email, password };
};

try {
  const owner = await user("owner");
  await admin.from("profiles").update({ is_admin: true }).eq("id", owner.id);
  const all = await Promise.all(Array.from({ length: 8 }, (_, k) => user(`h${k}`)));
  const key = [3.3792, 6.5244]; // Yaba
  const { data: hunt, error } = await admin.from("hunts").insert({ title: "Avatar test (automated)", prize: "₦1", winners: 1, starts_at: ago(3600), ends_at: new Date(Date.now() + 3600e3).toISOString(), published: true, all_day: true }).select("id").single();
  if (error) throw error;
  huntId = hunt.id;
  await admin.from("hunt_keys").insert({ hunt_id: huntId, n: 1, riddle: "Where?", category: "general", trial_kind: "sentries", area_lng: key[0], area_lat: key[1], area_radius_m: 1500, spot_lng: key[0], spot_lat: key[1], exact_m: 120 });
  const rows = all.map((u, i) => ({ u, i, look: lookForId(u.id), lng: key[0] + Math.sin(i * 0.8) * 0.004 * (1 + i / 4), lat: key[1] + Math.cos(i * 0.8) * 0.003 * (1 + i / 4) }));
  // Different looks for sure: the database refuses two hunters in the same one
  for (const r of rows) {
    const { error: e } = await admin.from("profiles").update({ username: `A${stamp}_${r.i}`, avatar: r.look }).eq("id", r.u.id);
    if (e) throw e;
  }
  await admin.from("player_positions").upsert(rows.map((r) => ({ user_id: r.u.id, lng: r.lng, lat: r.lat, mode: "walk", energy: 80, updated_at: ago(5) })));
  await admin.from("hunt_players").insert(rows.map((r) => ({ hunt_id: huntId, user_id: r.u.id, joined_at: ago(3000 - r.i), keys_held: r.i === 0 ? 1 : 0, last_key_at: r.i === 0 ? ago(600) : null })));

  const jar = new Map<string, string>();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (l: { name: string; value: string }[]) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: owner.email, password: owner.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser!.newPage();
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push((e as Error).message));
  await page.setViewport({ width: 1600, height: 900 });
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: new URL(BASE).hostname, path: "/" })));
  await page.goto(`${BASE}/broadcast?hunt=${huntId}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  let text = "";
  for (let t = 0; t < 120 && !/Leaderboard/.test(text); t++) { await wait(500); text = await page.evaluate(() => document.body.innerText); }
  await page.evaluate(() => { const b = document.querySelector('button[aria-label^="Auto camera"]'); if (b?.getAttribute("aria-pressed") === "true") (b as HTMLButtonElement).click(); });
  await page.evaluate(() => (document.querySelector('button[aria-label="Whole field"]') as HTMLButtonElement | null)?.click());
  await wait(7000);

  const seen: { name: string | null; kind?: string; fills: (string | null)[]; feetOff: number | null; nameOff: number; figW: number; ring: string }[] = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".loota-hunter-marker")].filter((m) => m.style.display !== "none").map((m) => {
    const fig = m.querySelector(".fig svg"), name = m.querySelector(".name")!, dot = m.querySelector(".dot")!;
    const box = m.getBoundingClientRect(), f = fig?.getBoundingClientRect(), n = name.getBoundingClientRect();
    return { name: name.textContent, kind: m.dataset.kind, fills: fig ? [...fig.querySelectorAll("[fill]")].map((x) => x.getAttribute("fill")) : [],
      // The marker's top is the hunter's spot (anchor top): the shoes end there, the name is just under it
      feetOff: f ? f.bottom - 2.3 - box.top : null, nameOff: n.top - box.top, figW: f?.width ?? 0, ring: getComputedStyle(dot).backgroundColor };
  }));
  const ours = rows.map((r) => ({ r, s: seen.find((x) => x.name?.startsWith(`A${stamp}_${r.i} `)) }));
  check("every hunter on the field has a marker with a standing figure", ours.every((o) => o.s && o.s.fills.length > 10), `${ours.filter((o) => o.s?.fills.length).length}/8 with figures, ${seen.length} markers`);
  check("…each in their own look (skin, top and trousers colours)", ours.every(({ r, s }) => !!s && [r.look.skin, r.look.topColour, r.look.bottomsColour].every((col) => s.fills.some((x) => x?.toLowerCase() === col.toLowerCase()))));
  check("…feet on the hunter's spot (within 3 px), the name right under", ours.every(({ s }) => !!s && Math.abs(s.feetOff!) <= 3 && s.nameOff >= 0 && s.nameOff <= 10), ours.map(({ s }) => s && `${s.feetOff?.toFixed(1)}/${s.nameOff.toFixed(1)}`).join(" "));
  check("…a readable size (about 24 px wide)", ours.every(({ s }) => !!s && s.figW >= 20 && s.figW <= 32));
  const lead = ours[0].s;
  check("the leader's ring stays gold", lead?.kind === "leader" && lead.ring === "rgb(244, 180, 26)", `${lead?.kind} ${lead?.ring}`);
  await page.screenshot({ path: `${OUT}/broadcast-avatars-field.png` });
  // A close look at one of them
  const at = await page.evaluate((n: string) => {
    const m = [...document.querySelectorAll<HTMLElement>(".loota-hunter-marker")].find((x) => x.querySelector(".name")?.textContent?.startsWith(n));
    const b = m?.getBoundingClientRect();
    return b ? { x: b.left + b.width / 2, y: b.top } : null;
  }, `A${stamp}_3 `);
  if (at) await page.screenshot({ path: `${OUT}/broadcast-avatars-close.png`, clip: { x: Math.max(0, at.x - 140), y: Math.max(0, at.y - 90), width: 280, height: 140 } });
  check("no errors on the page", problems.length === 0, problems.slice(0, 3).join(" / "));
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
