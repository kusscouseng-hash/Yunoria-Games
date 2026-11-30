// Prüft Startseite, alle Spielseiten und jedes Spiel kurz (Handy + Desktop). Server: npx next start -p 3124
import puppeteer from "puppeteer-core";
const BASE = process.env.BASE ?? "http://localhost:3124";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) fails++; };
for (const vp of [{ name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true }, { name: "desktop", width: 1280, height: 900 }]) {
  const p = await b.newPage();
  await p.setViewport(vp);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const lang of ["en"]) {
    const r = await p.goto(`${BASE}/${lang}`, { waitUntil: "load" });
    check(r.status() === 200, `${vp.name} /${lang} status 200`);
    const cards = await p.$$eval('a[href*="/arcade/"]', (a) => new Set(a.map((x) => x.getAttribute("href"))).size);
    check(cards >= 20, `${vp.name} /${lang} shows ${cards} game links`);
    const own = await p.$$eval('a[href*="/play/"]', (a) => a.length);
    check(own === 0, `${vp.name} /${lang} no own games (${own})`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 1, `${vp.name} /${lang} no horizontal overflow (${overflow}px)`);
  }
  {
    const r = await p.goto(`${BASE}/en/play/stars`, { waitUntil: "load" });
    check(new URL(p.url()).pathname === "/en", `${vp.name} /play/stars redirects home (${p.url()})`);
    check(r.status() === 200, `${vp.name} redirect target 200`);
  }
  for (const path of ["/en/c/puzzle", "/en/c/new", "/en/search?q=ball"]) {
    const r = await p.goto(`${BASE}${path}`, { waitUntil: "load" });
    check(r.status() === 200, `${vp.name} ${path} status 200`);
    const n = await p.$$eval('a[href*="/arcade/"]', (a) => a.length);
    check(n > 0, `${vp.name} ${path} has ${n} games`);
  }
  {
    await p.goto(`${BASE}/en/c/originals`, { waitUntil: "load" });
    const n = await p.$$eval('main a[href*="/arcade/"], main a[href*="/play/"]', (a) => a.length);
    check(n === 0, `${vp.name} /c/originals shows no games (${n})`);
  }
  {
    await p.goto(`${BASE}/en`, { waitUntil: "load" });
    const href = await p.$eval('a[href*="/arcade/"]', (a) => a.getAttribute("href"));
    const r = await p.goto(`${BASE}${href}`, { waitUntil: "domcontentloaded" });
    check(r.status() === 200, `${vp.name} ${href} status 200`);
    await new Promise((s) => setTimeout(s, 1500));
    const hasConsent = await p.$$eval("button", (bs) => bs.some((b) => b.textContent.trim() === "Load game"));
    check(hasConsent, `${vp.name} game page shows consent button`);
    const zoom = await p.$('button[aria-label="Bigger"]');
    check(!!zoom, `${vp.name} zoom buttons present`);
  }
  {
    // 5 Sprachen: Startseite jeder Sprache lädt mit übersetzten Texten
    for (const l of ["es", "pt", "fr", "de"]) {
      const r = await p.goto(`${BASE}/${l}`, { waitUntil: "load" });
      const html = await p.$eval("html", (h) => h.getAttribute("lang"));
      const english = await p.$$eval("h2", (hs) => hs.some((h) => h.textContent.includes("Popular right now")));
      check(r.status() === 200 && html === l && !english, `${vp.name} /${l} translated (lang=${html})`);
    }
    // Ohne Sprache in der Adresse: Browser-Sprache entscheidet
    const q = await b.newPage();
    await q.setExtraHTTPHeaders({ "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.5" });
    await q.goto(`${BASE}/`, { waitUntil: "load" });
    check(new URL(q.url()).pathname === "/fr", `${vp.name} browser language fr → /fr (${new URL(q.url()).pathname})`);
    await q.close();
    // Umschalter oben (ab Tablet-Breite) wechselt die Sprache auf derselben Seite
    if (vp.name === "desktop") {
      await p.goto(`${BASE}/en/c/puzzle`, { waitUntil: "load" });
      await new Promise((r) => setTimeout(r, 1000)); // Seite erst bedienbar werden lassen
      await p.select('header select[aria-label="Language"]', "es");
      await p.waitForFunction(() => location.pathname === "/es/c/puzzle", { timeout: 10000 }).catch(() => {});
      check(new URL(p.url()).pathname === "/es/c/puzzle", `${vp.name} language switch → /es/c/puzzle (${new URL(p.url()).pathname})`);
      // gewählte Sprache wird gemerkt
      await p.goto(`${BASE}/`, { waitUntil: "load" });
      check(new URL(p.url()).pathname === "/es", `${vp.name} chosen language remembered (${new URL(p.url()).pathname})`);
      await p.deleteCookie({ name: "NEXT_LOCALE", url: BASE });
    }
  }
  for (const path of ["/en/leaderboard", "/en/leaderboard/guilds", "/en/guilds"]) {
    const r = await p.goto(`${BASE}${path}`, { waitUntil: "load" });
    check(r.status() === 200, `${vp.name} ${path} status 200`);
  }
  check(errors.length === 0, `${vp.name} no page errors ${errors.slice(0, 3).join(" | ")}`);
  if (vp.name === "desktop") { await p.goto(`${BASE}/en`, { waitUntil: "load" }); await p.screenshot({ path: "/tmp/g-home.png", fullPage: true }); }
  await p.close();
}
await b.close();
console.log(fails ? `${fails} FAILED` : "ALL PASS");
process.exit(fails ? 1 : 0);
