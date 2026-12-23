// What hunters spend in a hunt (owner, 23 Dec 2026): a test hunter joins the admins' test hunt, is charged a few coins
// there (and given some, and earns some), and the Owner tools page "Spending" shows each one right: spent, beyond the
// free 500, earned, the per-hunter sums and what the coins went on. A coin change outside any hunt isn't counted.
// The account (its coins, its place in the hunt) is deleted.   BASE=http://localhost:3001 node scripts/tests/spending-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const TEST_HUNT = "70bfcb4c-3bc0-4d15-a54b-6bd564681ba3";
let fails = 0;
const check = (label, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`); };
const coin = async (u, amount, kind, reason) => { const { error } = await admin.rpc("apply_coin_change", { p_user: u, p_amount: amount, p_kind: kind, p_reason: reason }); if (error) throw error; };
let id, browser;
try {
  const email = `spending-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  id = data.user.id;
  const name = `Spend${Date.now() % 1000}`;
  await admin.from("profiles").update({ username: name, is_admin: true, prize_eligible: false }).eq("id", id);
  // Outside any hunt: not counted
  await coin(id, 2000, "admin", "Test coins");
  await coin(id, -111, "spend", "Taxi fare");
  // In the test hunt
  { const { error: e } = await admin.from("hunt_players").insert({ hunt_id: TEST_HUNT, user_id: id }); if (e) throw e; }
  await coin(id, -300, "spend", "Plane fare");
  await coin(id, -800, "spend", "Rented a motorbike for 13 min");
  await coin(id, -100, "spend", "Rented a motorbike for 2 min");
  await coin(id, 45, "earn", "Found a coin cache");
  const { data: tagged } = await admin.from("coin_transactions").select("reason, hunt_id").eq("user_id", id).order("id");
  check("charges in the hunt are marked with it, the one before isn't", tagged.filter((t) => t.hunt_id === TEST_HUNT).length === 4 && tagged.find((t) => t.reason === "Taxi fare")?.hunt_id === null, JSON.stringify(tagged.map((t) => [t.reason, !!t.hunt_id])));

  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 1100, height: 1400 });
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await page.goto(`${BASE}/admin/spending?hunt=${TEST_HUNT}&pool=50000&winners=10&keys=6`, { waitUntil: "networkidle2", timeout: 240000 });
  const row = await page.evaluate((n) => {
    const tr = [...document.querySelectorAll("tr")].find((r) => r.textContent.includes(n));
    return tr ? [...tr.querySelectorAll("td")].map((td) => td.textContent.trim()) : null;
  }, name);
  check("their row: spent 1,200, beyond the free 500 700, earned 45, bought 0", !!row && row[2] === "1,200" && row[3] === "700" && row[4] === "45" && row[5] === "0", JSON.stringify(row));
  const text = await page.evaluate(() => document.body.innerText);
  check("what the coins went on: the motorbike rentals as one line (900 coins, 2 times)", /Rented a motorbike for …\s+2\s+1\s+900/.test(text), text.match(/Rented a motorbike[^\n]*(\n[^\n]*){0,3}/)?.[0]);
  check("the Taxi fare outside the hunt isn't there", !/Taxi fare/.test(text));
  check("the plan works it out (₦5,000 each for 10 winners)", /₦5,000 each/.test(text), text.match(/₦50,000 for[^\n]*/)?.[0]);
  check("no page errors", problems.length === 0, problems.join(" / "));
  await page.screenshot({ path: `${OUT}/spending.png`, fullPage: true });
} catch (e) {
  fails++;
  console.log("FAIL  error:", e?.message ?? e);
} finally {
  await browser?.close();
  if (id) {
    await admin.from("hunt_players").delete().eq("hunt_id", TEST_HUNT).eq("user_id", id);
    const { error } = await admin.auth.admin.deleteUser(id);
    console.log(error ? `cleanup FAILED: ${error.message}` : "test account deleted");
  }
  console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
  process.exit(fails ? 1 : 0);
}
