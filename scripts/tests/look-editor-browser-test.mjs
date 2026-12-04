// The look page (owner, 4 Dec 2026: "add all other effects on one side, so the user can see when they choose an effect
// how it will look without having to scroll back up. Make sure this works on mobile too"; "even if we have 1m players,
// they can never look alike"), on the game at localhost:3000.
//  - Phone (390×844): scrolled to the trousers, the hunter preview is still on screen; picking a colour shows at once.
//  - Computer (1280×900): the preview is a column beside the choices, still on screen when scrolled.
//  - The page says "Only you look like this"; a look another hunter wears is refused by the database (look_key),
//    look_taken() tells them apart, and saving a fresh look works and stores its fingerprint.
// The test players are deleted.   SHOTS=<folder> node scripts/tests/look-editor-browser-test.mjs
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
const users = [];
let browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

async function hunter(tag) {
  const name = `${tag}${Date.now().toString().slice(-7)}`;
  const email = `look-${name}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username: name } });
  if (error) throw error;
  users.push(data.user.id);
  await admin.from("profiles").update({ home_lng: 3.3787, home_lat: 6.5186, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email, password });
  return { id: data.user.id, name, jar, client: c };
}
const inView = (p) => p.$eval("[data-preview]", (el) => { const r = el.getBoundingClientRect(); return r.top >= -2 && r.bottom <= innerHeight && r.height > 100; });

try {
  // The database: no two hunters may wear the same look
  const a = await hunter("LookA");
  const b = await hunter("LookB");
  const look = { skin: "#8D5524", hair: "afro", hairColour: "#7A2E1A", top: "hoodie", topColour: "#1D61A5", bottomsColour: "#B59B6A", extra: "cap" };
  const first = await a.client.from("profiles").update({ avatar: look }).eq("id", a.id);
  check("a hunter saves a look", !first.error, first.error?.message);
  const { data: saved } = await admin.from("profiles").select("look_key").eq("id", a.id).single();
  check("…and the database stores its fingerprint", saved?.look_key === "#8d5524|afro|#7a2e1a|hoodie|#1d61a5|#b59b6a|cap", saved?.look_key);
  const copy = await b.client.from("profiles").update({ avatar: look }).eq("id", b.id);
  check("another hunter can't wear the same look", copy.error?.code === "23505", copy.error?.code ?? "saved!");
  const bald = await b.client.from("profiles").update({ avatar: { ...look, hair: "bald", hairColour: "#1B120C" } }).eq("id", b.id);
  const bald2 = await a.client.from("profiles").update({ avatar: { ...look, hair: "bald", hairColour: "#D9B26F" } }).eq("id", a.id);
  check("bald: a different hair colour (which doesn't show) doesn't make a different look", !bald.error && bald2.error?.code === "23505", `${bald.error?.code} / ${bald2.error?.code}`);
  await a.client.from("profiles").update({ avatar: look }).eq("id", a.id);
  const key = "#8d5524|afro|#7a2e1a|hoodie|#1d61a5|#b59b6a|cap";
  const takenForB = (await b.client.rpc("look_taken", { p_key: key })).data;
  const takenForA = (await a.client.rpc("look_taken", { p_key: key })).data;
  check("look_taken: someone else's look is taken, your own isn't", takenForB === true && takenForA === false, `${takenForB} / ${takenForA}`);

  // The page, on a phone
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const c = await hunter("LookC");
  const p = await browser.newPage();
  const problems = [];
  p.on("pageerror", (e) => problems.push(e.message));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.setCookie(...[...c.jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await p.goto(`${GAME}/look`, { waitUntil: "networkidle2", timeout: 120000 });
  await p.waitForFunction(() => document.querySelector("[data-unique]")?.getAttribute("data-unique") === "yours", { timeout: 20000 }).catch(() => undefined);
  check("phone: the page says no one else looks like this", (await p.$eval("[data-unique]", (e) => e.textContent ?? "")).includes("Only you look like this"));
  await p.evaluate(() => document.querySelector('[aria-label="Trousers: Khaki"]')?.scrollIntoView({ block: "center" }));
  await new Promise((r) => setTimeout(r, 400));
  check("phone: scrolled down to the trousers, the preview is still on screen", await inView(p));
  await p.click('[aria-label="Trousers: Khaki"]');
  await p.evaluate(() => document.querySelector('[aria-label="Top colour: Deep violet"]')?.scrollIntoView({ block: "center" }));
  await new Promise((r) => setTimeout(r, 300));
  await p.click('[aria-label="Top colour: Deep violet"]');
  await new Promise((r) => setTimeout(r, 300));
  const fills = await p.$$eval('[data-preview] svg [fill]', (els) => els.map((e) => e.getAttribute("fill")?.toUpperCase()));
  check("phone: the preview changes at once (khaki trousers, deep violet top)", fills.includes("#B59B6A") && fills.includes("#5C1DA5"), [...new Set(fills)].join(" "));
  const picker = await p.$eval('[aria-label="Top colour: Deep violet"]', (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), right: r.right <= innerWidth }; });
  check("phone: the 12-across colour grid fits the screen, swatches big enough to tap", picker.right && picker.w >= 22, JSON.stringify(picker));
  await p.screenshot({ path: `${OUT}/look-phone.png` });
  await p.evaluate(() => scrollTo(0, 0));
  await p.screenshot({ path: `${OUT}/look-phone-top.png` });

  // Save it
  await Promise.all([p.waitForNavigation({ waitUntil: "networkidle2", timeout: 60000 }).catch(() => undefined), p.click('button[type="submit"]')]);
  const { data: cRow } = await admin.from("profiles").select("avatar, look_key").eq("id", c.id).single();
  check("saving goes to the lobby and stores the look with its fingerprint", new URL(p.url()).pathname === "/lobby" && cRow?.avatar?.bottomsColour === "#B59B6A" && !!cRow?.look_key, `${p.url()} ${cRow?.look_key}`);

  // On a computer
  await p.close();
  const pc = await browser.newPage();
  pc.on("pageerror", (e) => problems.push(e.message));
  await pc.setViewport({ width: 1280, height: 900 });
  await pc.goto(`${GAME}/look`, { waitUntil: "networkidle2", timeout: 120000 });
  const side = await pc.evaluate(() => {
    const prev = document.querySelector("[data-preview]").getBoundingClientRect();
    const skin = document.querySelector('[aria-label^="Skin tone"]').getBoundingClientRect();
    return prev.right <= skin.left && Math.abs(prev.top - skin.top) < 200;
  });
  check("computer: the preview is a column beside the choices", side);
  await pc.evaluate(() => document.querySelector('[aria-label="Extra: Glasses"], button[aria-pressed]')?.scrollIntoView({ block: "end" }));
  await pc.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await new Promise((r) => setTimeout(r, 300));
  check("computer: scrolled to the bottom, the preview is still on screen", await inView(pc));
  await pc.screenshot({ path: `${OUT}/look-computer.png` });
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  for (const id of users) await admin.auth.admin.deleteUser(id);
  console.log(`test players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
