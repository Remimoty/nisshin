// Essai de la version web au format iPhone. Usage : essai.js dossier-du-site chromium|webkit dossier-des-captures
const [, , R, MOTEUR, K] = process.argv;
const pw = require("playwright"),
  { devices } = pw,
  A = require("assert"),
  http = require("http"),
  fs = require("fs");
fs.mkdirSync(K, { recursive: true });
const T = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};
const srv = http
  .createServer((q, s) => {
    let f = q.url.split("?")[0].replace(/^\/nisshin\//, "");
    if (!f) f = "index.html";
    fs.readFile(R + "/" + f, (e, d) => {
      s.writeHead(e ? 404 : 200, { "content-type": T[f.split(".").pop()] || "text/plain" });
      s.end(d);
    });
  })
  .listen(8123);
setTimeout(() => {
  console.error("trop long");
  process.exit(1);
}, 180000).unref();
(async () => {
  const b = await pw[MOTEUR].launch(),
    errs = [];
  const { defaultBrowserType, ...ip } = devices["iPhone 14"];
  const c = await b.newContext({ ...ip, acceptDownloads: true }),
    p = await c.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => m.type() == "error" && errs.push(m.text()));
  await p.goto("http://localhost:8123/nisshin/");
  await p.waitForTimeout(500);
  await p.screenshot({ path: K + "/k1.png" });
  await p.click("text=Juste essayer");
  await p.waitForTimeout(600);
  await p.screenshot({ path: K + "/k2.png" });
  A.equal(await p.locator("text=Agenda").count(), 0);
  await p.click("text=Mon prénom");
  await p.locator('[aria-label="Prénom"]').fill("Alix <b>");
  await p.waitForTimeout(400);
  await p.screenshot({ path: K + "/k3.png" });
  await p.click('[aria-label="Accueil"]');
  await p.locator('h3:has-text("Alix <b>")').waitFor();
  await p.click('[aria-label="Mental"], .tile >> nth=2');
  await p.click('text="Joie"');
  await p.waitForTimeout(500);
  await p.click('[aria-label="Raconte"]');
  await p.waitForTimeout(500);
  await p.locator(".orb").click({ force: true });
  A.equal(await p.evaluate(() => document.activeElement.tagName), "TEXTAREA");
  await p.screenshot({ path: K + "/k4.png" });
  await p.evaluate(() => document.activeElement.blur());
  await p.click('[aria-label="Réglages"]');
  await p.waitForTimeout(500);
  await p.click('summary:has-text("Copie dans un fichier")');
  const [d] = await Promise.all([p.waitForEvent("download"), p.click('text="Enregistrer une copie"')]);
  const f = await d.path();
  const j = JSON.parse(fs.readFileSync(f));
  A.equal(j.name, "Alix <b>");
  A(j.d);
  await p.locator("text=Dernière copie").waitFor();
  await p.screenshot({ path: K + "/k5.png" });
  // Chaque style, sur chaque page : rien ne plante, rien ne dépasse, les polices sont là.
  const defauts = await p.evaluate(async () => {
    const o = [],
      garde = JSON.stringify(db),
      pages = ["accueil", null, ...TILES, VOICE_PAGE, CIRCLE_PAGE, LIBRARY_PAGE, SETTINGS_PAGE];
    for (const [skin] of SKINS)
      for (const pal of ["", "mono"]) {
        Object.assign(db, { skin, pal, anim: "none" });
        pages.forEach((x, i) => {
          intro = x == "accueil";
          page = intro ? null : x;
          draw();
          const large = document.documentElement.scrollWidth - innerWidth;
          if (large > 0) o.push([skin, pal, i, large].join(" "));
        });
      }
    for (const f of document.fonts) await f.load().catch(() => o.push("police " + f.family));
    db = JSON.parse(garde);
    intro = false;
    page = SETTINGS_PAGE;
    draw();
    return o;
  });
  A.deepEqual(defauts, []);
  for (const [i, skin, vue] of [
    [1, "papier", "null"],
    [2, "cyber", "null"],
    [3, "deco", "null"],
    [4, "", "CIRCLE_PAGE"],
    [5, "", "SETTINGS_PAGE"],
  ]) {
    await p.evaluate(`Object.assign(db, { skin: "${skin}", pal: "" }); page = ${vue}; draw(); scrollTo(0, 0)`);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${K}/s${i}.png` });
  }
  await p.evaluate(() => {
    Object.assign(db, { skin: "", pal: "" });
    page = SETTINGS_PAGE;
    draw();
  });
  // restauration d'une ancienne copie sans prénom
  fs.writeFileSync(K + "/vieux.json", JSON.stringify({ d: { "2026-01-01": { men: {} } } }));
  let [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click('text="J\'ai déjà une sauvegarde"')]);
  await fc.setFiles(K + "/vieux.json");
  await p.click("text=Remplacer par");
  A.equal(await p.evaluate(() => JSON.parse(localStorage.givre).name), "Rémi");
  [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click('text="J\'ai déjà une sauvegarde"')]);
  fs.writeFileSync(K + "/faux.json", "coucou");
  await fc.setFiles(K + "/faux.json");
  await p.locator("text=n'est pas une sauvegarde").waitFor();
  // hors ligne
  await p.waitForFunction(
    async () => {
      const m = await caches.open("nisshin-medias");
      return (await m.keys()).length >= 67;
    },
    null,
    { timeout: 30000 },
  );
  console.log(
    "médias en réserve",
    await p.evaluate(async () => (await (await caches.open("nisshin-medias")).keys()).length),
  );
  srv.close();
  srv.closeAllConnections();
  await p.reload();
  await p.click("text=Juste essayer");
  await p.locator(".btn.start").waitFor();
  await p.waitForTimeout(700);
  A(await p.evaluate(() => [...document.images].filter(i => !i.closest(".guide")).every(i => i.naturalWidth > 0)));
  await p.screenshot({ path: K + "/k6.png" });
  console.log("web OK", errs);
  await b.close();
  process.exit();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
