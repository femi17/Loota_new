// The question library in the owner tools (owner, 3 Dec 2026), and the coin shop open to every player on Paystack's
// test keys (owner, 3 Dec 2026: "do not close the paystack to players"), on the game at localhost:3000. As the owner: /admin links to Questions; /admin/questions shows every category with its
// counts, finds a question by its words (with its answer), and "Run tonight's swap now" reports what it did. As an
// ordinary player on test keys: the coin shop shows the packs and the test card to pay with. The test players are deleted.
//   SHOTS=<folder> node scripts/tests/question-library-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const GAME = "http://localhost:3000";
const ids = [];
let browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

/** A signed-in browser page for a new test player (the owner, or not). */
async function signedIn(tag, owner) {
  const email = `qlib-${tag}-${Date.now()}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  ids.push(data.user.id);
  await admin.from("profiles").update({ is_admin: owner, home_lng: 3.3787, home_lat: 6.5186, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  return { page, problems };
}

try {
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });

  // ---- The owner
  const { page, problems } = await signedIn("owner", true);
  await page.setViewport({ width: 1280, height: 1000 });
  await page.goto(`${GAME}/admin`, { waitUntil: "networkidle2", timeout: 120000 });
  check("owner tools link to Questions", await page.$$eval("header a", (as) => as.some((a) => a.getAttribute("href") === "/admin/questions")));
  await page.goto(`${GAME}/admin/questions`, { waitUntil: "networkidle2", timeout: 120000 });
  const rows = await page.$$eval("tr[data-category]", (trs) => trs.map((tr) => ({ id: tr.getAttribute("data-category"), cells: [...tr.querySelectorAll("td")].map((td) => td.textContent?.trim() ?? "") })));
  const { count } = await admin.from("question_categories").select("id", { count: "exact", head: true });
  check(`the stock table lists every category (${rows.length})`, rows.length === count && rows.length >= 20);
  const nigeria = rows.find((r) => r.id === "nigeria");
  check("…with numbers in play and in stock", !!nigeria && /^\d+/.test(nigeria.cells[1]) && /^\d+$/.test(nigeria.cells[2]), JSON.stringify(nigeria?.cells));
  const banner = await page.$eval("main section", (s) => s.textContent ?? "");
  check("the page says whether any category is low", /Running low|Every category has enough/.test(banner));
  await page.screenshot({ path: `${OUT}/qlib-1-stock.png`, fullPage: true });

  await page.type('input[name="q"]', "Things Fall Apart");
  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2" }), page.click('form button[type="submit"].bg-gold')]);
  const found = await page.$$eval("main section:last-of-type > div", (ds) => ds.map((d) => d.textContent ?? ""));
  check("finding a question by its words shows it with its answer", found.some((t) => /Things Fall Apart/.test(t) && /Answer: Chinua Achebe/.test(t)), found[0]?.slice(0, 120));
  check("…and a Retire button", (await page.$$('main section:last-of-type form button[type="submit"]')).length > 0);

  await Promise.all([page.waitForNavigation({ waitUntil: "networkidle2" }), page.click("main section form button")]);
  const said = await page.$eval("main", (m) => m.textContent ?? "");
  check("\"Run tonight's swap now\" reports what it did", /Swapped: \d+ retired, \d+ new in play\./.test(said));
  check("no page errors (owner)", problems.length === 0, problems.join(" | "));

  // ---- An ordinary player, on test keys
  if ((process.env.PAYSTACK_SECRET_KEY ?? "").startsWith("sk_test_")) {
    const p = await signedIn("player", false);
    await p.page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await p.page.goto(`${GAME}/play`, { waitUntil: "networkidle2", timeout: 120000 });
    await p.page.waitForSelector('button[aria-label$="coins: buy more"]', { timeout: 60000 });
    await p.page.click('button[aria-label$="coins: buy more"]');
    await p.page.waitForSelector('[role="dialog"][aria-label="Buy coins"]', { timeout: 15000 });
    const shop = await p.page.$eval('[role="dialog"][aria-label="Buy coins"]', (d) => ({ text: d.textContent ?? "", packs: d.querySelectorAll("ul button").length }));
    check("test keys: an ordinary player sees the coin packs", shop.packs >= 4, String(shop.packs));
    check("…and the test card to pay with", /Test mode/.test(shop.text) && /4084 0840 8408 4081/.test(shop.text));
    await p.page.screenshot({ path: `${OUT}/qlib-2-shop.png` });
    check("no page errors (player)", p.problems.length === 0, p.problems.join(" | "));
  } else console.log("(live Paystack keys here: no test card to check)");
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  console.log(`test players deleted: ${ids.length}; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
