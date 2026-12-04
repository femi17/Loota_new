// The hunter's share card (owner, 4 Dec 2026: "add what they won… share the card on their socials"), on the game at
// localhost:3000. A throwaway hunt ("₦20,000 each to 5 winners", 3 keys) with a winner (1st) and a finisher outside
// the winners (6th), each key won at a known time (12, 8 and 20 minutes; key 2 on the second try): the card picture is
// drawn in both sizes (4:5 to post, 1200×630 for link previews); a winner's card page says what they won and its link
// preview is the card; a non-winner's doesn't claim a prize; the in-game card (owner, 4 Dec 2026: the card "that shows
// each time it takes to get each key", with the prize) lists each key's time, says "You won ₦20,000", and shares with
// "Share: I won ₦20,000!" and WhatsApp / Facebook / X links to the card's page. Everything is deleted.
//   SHOTS=<folder> node scripts/tests/share-card-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
const { createServerClient } = app("@supabase/ssr");
const sharp = app("sharp");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const GAME = "http://localhost:3000";
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
const soon = (s) => new Date(Date.now() + s * 1000).toISOString();
const users = [];
let huntId = null, browser;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};

async function hunter(tag) {
  const name = `${tag}${Date.now().toString().slice(-7)}`;
  const email = `card-${name}@example.com`, password = `T3st-${Math.random().toString(36).slice(2)}!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username: name } });
  if (error) throw error;
  users.push(data.user.id);
  await admin.from("profiles").update({ username: name, home_lng: 3.3787, home_lat: 6.5186, home_set_at: new Date().toISOString() }).eq("id", data.user.id);
  return { id: data.user.id, name, email, password };
}

try {
  const winner = await hunter("Winner");
  const sixth = await hunter("Sixth");
  const { data: h, error } = await admin.from("hunts")
    .insert({ title: "Share card test (automated)", prize: "₦20,000 each to 5 winners", winners: 5, starts_at: ago(7200), ends_at: soon(7200), published: true, all_day: true, questions_per_trial: 2, seconds_per_question: 12, created_by: winner.id })
    .select("id").single();
  if (error) throw error;
  huntId = h.id;
  for (const n of [1, 2, 3]) await admin.from("hunt_keys").insert({ hunt_id: huntId, n, riddle: "Test riddle.", category: "maths", area_lng: 3.5, area_lat: 6.6, area_radius_m: 800, spot_lng: 3.5, spot_lat: 6.6 });
  await admin.from("hunt_players").insert([
    { hunt_id: huntId, user_id: winner.id, joined_at: ago(3000), keys_held: 3, finished_at: ago(600), place: 1 },
    { hunt_id: huntId, user_id: sixth.id, joined_at: ago(3600), keys_held: 3, finished_at: ago(300), place: 6 },
  ]);

  // The winner's keys: 12 min, 8 min (a failed try first), 20 min
  const t = (min) => ago(3000 - min * 60);
  await admin.from("trial_attempts").insert([
    { hunt_id: huntId, user_id: winner.id, key_n: 1, questions: [], status: "passed", started_at: t(11), ended_at: t(12) },
    { hunt_id: huntId, user_id: winner.id, key_n: 2, questions: [], status: "failed", started_at: t(15), ended_at: t(16) },
    { hunt_id: huntId, user_id: winner.id, key_n: 2, questions: [], status: "passed", started_at: t(19), ended_at: t(20) },
    { hunt_id: huntId, user_id: winner.id, key_n: 3, questions: [], status: "passed", started_at: t(39), ended_at: t(40) },
  ]);

  // The pictures
  for (const [who, f, w, hgt] of [[winner, "", 1080, 1350], [winner, "?f=og", 1200, 630], [sixth, "", 1080, 1350]]) {
    const res = await fetch(`${GAME}/card/${huntId}/${who.name}/image${f}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const meta = res.ok ? await sharp(buf).metadata() : {};
    check(`${who === winner ? "winner" : "6th"}'s card picture${f ? " (link preview size)" : ""}: ${w}×${hgt} PNG`, res.ok && meta.width === w && meta.height === hgt, `${res.status} ${meta.width}x${meta.height}`);
    await sharp(buf).toFile(`${OUT}/card-${who === winner ? "winner" : "sixth"}${f ? "-og" : ""}.png`).catch(() => undefined);
  }
  check("a card for someone not in the hunt: not found", (await fetch(`${GAME}/card/${huntId}/Nobody_here_x/image`)).status === 404);

  // The public pages
  const page = await (await fetch(`${GAME}/card/${huntId}/${winner.name}`)).text();
  check("the winner's card page says what they won", page.includes(`${winner.name} won ₦20,000`));
  check("…and its link preview is the card", new RegExp(`og:image" content="[^"]*/card/${huntId}/${winner.name}/image\\?f=og`).test(page));
  const page6 = await (await fetch(`${GAME}/card/${huntId}/${sixth.name}`)).text();
  check("6th (outside 5 winners): no prize claimed, place shown", !page6.includes("won ₦") && page6.includes("6th of 2 hunters"));

  // In the game
  const jar = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...jar].map(([n, value]) => ({ name: n, value })),
    setAll: (list) => list.forEach(({ name: n, value }) => (value ? jar.set(n, value) : jar.delete(n))) } });
  await c.auth.signInWithPassword({ email: winner.email, password: winner.password });
  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const p = await browser.newPage();
  const problems = [];
  p.on("pageerror", (e) => problems.push(e.message));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await p.setCookie(...[...jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/" })));
  await p.goto(`${GAME}/play?hunt=${huntId}`, { waitUntil: "networkidle2", timeout: 120000 });
  const opened = await p.waitForFunction(() => [...document.querySelectorAll("button")].find((b) => /Your hunt, in one card/.test(b.textContent ?? "")), { timeout: 60000 }).then(() => true).catch(() => false);
  check("the finished hunter's panel offers their card", opened);
  if (opened) {
    await p.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Your hunt, in one card/.test(b.textContent ?? ""))?.click());
    await p.waitForSelector('[role="dialog"][aria-label="Your hunt"] button[aria-label="Close"]', { timeout: 20000 });
    const dlg = await p.$eval('[role="dialog"][aria-label="Your hunt"]', (d) => ({
      won: d.querySelector("[data-won]")?.textContent ?? "",
      keys: [...d.querySelectorAll("ol li")].map((li) => li.textContent?.replace(/\s+/g, " ").trim() ?? ""),
      share: d.querySelector("[data-share]")?.getAttribute("aria-label") ?? "",
      links: [...d.querySelectorAll('[aria-label="Share to"] a:not([download])')].map((a) => a.getAttribute("href") ?? ""),
      icons: [...d.querySelectorAll('[aria-label="Share to"] [aria-label]')].map((el) => el.getAttribute("aria-label")),
      save: d.querySelector("a[download]")?.getAttribute("href") ?? "",
    }));
    check("the card lists each key's time (12, 8 on the 2nd try, 20 min)", dlg.keys.length === 3 && /Key 1\s*12 min/.test(dlg.keys[0]) && /Key 2\s*8 min · 2 tries/.test(dlg.keys[1]) && /Key 3\s*20 min/.test(dlg.keys[2]), dlg.keys.join(" | "));
    check("…says \"You won ₦20,000\"", dlg.won.includes("You won ₦20,000"), dlg.won);
    check("no separate share icon (the owner: it did nothing)", dlg.share === "", dlg.share);
    check("WhatsApp, Facebook and X links carry the card's page", dlg.links.length === 3 && dlg.links.every((l) => decodeURIComponent(l).includes(`/card/${huntId}/${winner.name}`)), dlg.links.join(" | ").slice(0, 160));
    check("…and the WhatsApp message says what they won", decodeURIComponent(dlg.links[0] ?? "").includes("I just won ₦20,000"));
    check("Save keeps the picture", dlg.save.endsWith(`/card/${huntId}/${winner.name}/image`));
    check("the icons beside the card: close, WhatsApp, Instagram, Facebook, X, save", ["Close", "Share on WhatsApp", "Share on Instagram", "Share on Facebook", "Share on X", "Save the card as a picture"].every((l) => dlg.icons.includes(l)), dlg.icons.join(", "));
    // Everything on one view (owner, 4 Dec 2026): the card, the close button and every icon on screen, no scrolling
    const fits = async () => p.evaluate(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Your hunt"]');
      const all = [d, ...d.querySelectorAll('[aria-label="Share to"] > *')].map((el) => el.getBoundingClientRect());
      const card = d.firstElementChild.getBoundingClientRect();
      const won = d.querySelector("[data-won]").getBoundingClientRect();
      return all.every((r) => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) && won.right <= card.right && won.left >= card.left;
    });
    check("on a 390×844 phone: card, close and every icon in one view (prize banner inside the card)", await fits());
    await p.screenshot({ path: `${OUT}/card-in-game.png` });
    await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
    await new Promise((r) => setTimeout(r, 500));
    check("on a small 360×640 phone too", await fits());
    await p.screenshot({ path: `${OUT}/card-in-game-small.png` });
    await p.click('[role="dialog"][aria-label="Your hunt"] button[aria-label="Close"]');
    check("the close button closes it", !(await p.$('[role="dialog"][aria-label="Your hunt"]')));

    // On a computer, Instagram saves the picture (no share sheet there) and says so: a desktop-sized window of its own
    // (the phone's closed first: one device at a time)
    await p.close();
    const pc = await browser.newPage();
    pc.on("pageerror", (e) => problems.push(e.message));
    await pc.setViewport({ width: 1280, height: 900 });
    const cdp = await pc.createCDPSession();
    await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: OUT }).catch(() => undefined);
    await pc.goto(`${GAME}/play?hunt=${huntId}`, { waitUntil: "networkidle2", timeout: 120000 });
    await pc.waitForFunction(() => [...document.querySelectorAll("button")].find((b) => /Your hunt, in one card/.test(b.textContent ?? "")), { timeout: 60000 });
    await pc.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Your hunt, in one card/.test(b.textContent ?? ""))?.click());
    await pc.waitForSelector('[role="dialog"][aria-label="Your hunt"] button[aria-label="Share on Instagram"]', { timeout: 20000 });
    await pc.click('[role="dialog"][aria-label="Your hunt"] button[aria-label="Share on Instagram"]');
    await new Promise((r) => setTimeout(r, 800));
    const said = await pc.$eval('[role="dialog"][aria-label="Your hunt"]', (d) => d.querySelector('[role="status"]')?.textContent ?? "");
    check("on a computer, Instagram saves the picture and says so", /Picture saved/.test(said), said);
  }
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  if (huntId) {
    await admin.from("trial_attempts").delete().eq("hunt_id", huntId);
    await admin.from("hunt_players").delete().eq("hunt_id", huntId);
    await admin.from("hunt_keys").delete().eq("hunt_id", huntId);
    await admin.from("hunts").delete().eq("id", huntId);
  }
  for (const id of users) await admin.auth.admin.deleteUser(id);
  console.log(`test hunt and players deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
