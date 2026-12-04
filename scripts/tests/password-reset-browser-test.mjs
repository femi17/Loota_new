// Forgot password (owner, 4 Dec 2026, with the Supabase email templates), on the game at localhost:3000, on a phone:
// the login page links to /forgot; asking for a link answers the same whatever the email; the link the email
// template builds (/auth/confirm?token_hash=…&type=recovery&next=/reset-password) opens the new-password page signed
// in; a mismatch and a too-short password are refused; a new password goes to the lobby, and logs in afterwards
// (the old one no longer does). The privacy page names the Meta Pixel. The test player is deleted.
//   SHOTS=<folder> node scripts/tests/password-reset-browser-test.mjs
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
const app = createRequire(new URL("../../package.json", import.meta.url));
const { createClient } = app("@supabase/supabase-js");
process.loadEnvFile(new URL("../../.env.local", import.meta.url));
const OUT = process.env.SHOTS ?? (await import("node:os")).tmpdir();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const GAME = "http://localhost:3000";
let browser, id;
let fails = 0;
const check = (label, ok, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
const text = (page) => page.$eval("main", (m) => m.textContent ?? "");

try {
  const email = `reset-${Date.now()}@example.com`;
  const oldPassword = `Old-${Math.random().toString(36).slice(2)}!9`;
  const newPassword = `New-${Math.random().toString(36).slice(2)}!7x`;
  const { data } = await admin.auth.admin.createUser({ email, password: oldPassword, email_confirm: true });
  id = data.user.id;
  await admin.from("profiles").update({ home_lng: 3.3787, home_lat: 6.5186, home_set_at: new Date().toISOString() }).eq("id", id);

  browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true, protocolTimeout: 300000 });
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });

  await page.goto(`${GAME}/login`, { waitUntil: "networkidle2" });
  check("the login page links to Forgot password", await page.$$eval("a", (as) => as.some((a) => a.getAttribute("href") === "/forgot" && /Forgot password/.test(a.textContent ?? ""))));

  await page.goto(`${GAME}/forgot`, { waitUntil: "networkidle2" });
  await page.type('input[name="email"]', `nobody-${Date.now()}@example.com`);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => /If .* has a Loota account|wait a minute/.test(document.querySelector("main")?.textContent ?? ""), { timeout: 20000 });
  check("asking for a link: the same answer whether or not the account exists", /If .* has a Loota account/.test(await text(page)), (await text(page)).slice(0, 120));

  // The link the Reset Password template builds, with the token Supabase would put in it
  const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (linkErr) throw linkErr;
  await page.goto(`${GAME}/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery&next=/reset-password`, { waitUntil: "networkidle2" });
  check("the email's link opens the new-password page", new URL(page.url()).pathname === "/reset-password", page.url());
  await page.screenshot({ path: `${OUT}/reset-1-page.png` });

  const submit = async (a, b) => {
    await page.$eval('input[name="password"]', (el) => (el.value = ""));
    await page.$eval('input[name="again"]', (el) => (el.value = ""));
    await page.type('input[name="password"]', a);
    await page.type('input[name="again"]', b);
    await Promise.all([page.waitForNetworkIdle({ idleTime: 800 }).catch(() => undefined), page.click('button[type="submit"]')]);
  };
  await submit("short", "short");
  check("a too-short password is refused", /at least 8 characters/.test(await text(page)));
  await submit(newPassword, `${newPassword}x`);
  check("two different passwords are refused", /don't match/.test(await text(page)));
  await submit(newPassword, newPassword);
  await page.waitForFunction(() => location.pathname === "/lobby", { timeout: 20000 }).catch(() => undefined);
  check("a good new password goes to the lobby", new URL(page.url()).pathname === "/lobby", page.url());

  const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  check("the new password logs in", !(await anon.auth.signInWithPassword({ email, password: newPassword })).error);
  check("the old password no longer does", !!(await anon.auth.signInWithPassword({ email, password: oldPassword })).error);

  await page.goto(`${GAME}/privacy`, { waitUntil: "networkidle2" });
  check("the privacy page names the Meta Pixel", /Meta Pixel/.test(await text(page)));
  check("no page errors", problems.length === 0, problems.join(" | "));
} catch (e) {
  fails++;
  console.log("FAIL  ", e);
} finally {
  await browser?.close();
  if (id) await admin.auth.admin.deleteUser(id);
  console.log(`test player deleted; ${fails ? `${fails} FAILED` : "all passed"}`);
  process.exit(fails ? 1 : 0);
}
