const [, , SITE] = process.argv,
  { webkit, devices } = require("playwright"),
  http = require("http"),
  fs = require("fs");
const T = { html: "text/html", css: "text/css", js: "text/javascript", png: "image/png", woff2: "font/woff2" };
http.createServer((q, r) => {
  const f = q.url.split("?")[0].replace("/nisshin/", "") || "index.html";
  fs.readFile(SITE + "/" + f, (e, c) => (r.writeHead(e ? 404 : 200, { "content-type": T[f.split(".").pop()] || "text/plain" }), r.end(c)));
}).listen(8124);
(async () => {
  const b = await webkit.launch();
  for (const [nom, sw, faux] of [["faux+sw", "allow", 1], ["faux sans sw", "block", 1], ["vrai", "allow", 0]]) {
    console.log("=====", nom);
    const { defaultBrowserType, ...iphone } = devices["iPhone 14"];
    const c = await b.newContext({ ...iphone, reducedMotion: "reduce", serviceWorkers: sw }), p = await c.newPage();
    p.on("console", m => console.log("console", m.text().slice(0, 300)));
    p.on("pageerror", e => console.log("erreur", e.message));
    for (const ev of ["request", "requestfailed", "requestfinished"]) p.on(ev, r => /wiki/.test(r.url()) && console.log(ev, r.url().slice(0, 90), r.failure()?.errorText ?? ""));
    p.on("response", r => /wiki/.test(r.url()) && console.log("reponse", r.status(), JSON.stringify(r.headers()).slice(0, 300)));
    await p.addInitScript(() => {
      delete window.AudioContext;
      localStorage["nisshin2.journal"] ??= JSON.stringify({ d: {}, w: {}, name: "Alix", anim: "none", people: [], lib: [{ type: "Film", title: "Dune", an: 2021, note: 4.5, status: "Vu" }] });
    });
    if (faux) {
      await p.route("https://en.wikipedia.org/**", r => (console.log("route api"), r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { query: { pages: [{ title: "Dune (2021 film)", description: "Film", thumbnail: { source: "https://upload.wikimedia.org/dune.png" } }] } } })));
      await p.route("https://upload.wikimedia.org/**", r => (console.log("route image"), r.fulfill({ path: SITE + "/icone-180.png" })));
    }
    try {
      await p.goto("http://localhost:8124/nisshin/");
      await p.click("text=Juste essayer");
      await p.click(".start");
      await p.click('[aria-label="Bibliothèque"]');
      await p.click('text="Films"');
      await p.setInputFiles('[aria-label="Importer mon fichier"]', { name: "ratings.csv", mimeType: "text/csv", buffer: Buffer.from("Date,Name,Year,Letterboxd URI,Rating\n2024-01-01,Dune,2021,x,4.5") });
      await p.click('text="Grille"');
      await p.click('text="Filtrer"');
      await p.click("text=Afficher les affiches");
      for (const t of [500, 3000, 6000]) {
        await p.waitForTimeout(t);
        console.log(await p.evaluate(() => document.querySelector(".grille")?.innerHTML.slice(0, 500) + " | " + localStorage["nisshin2.affiches"]+" | "+localStorage["nisshin2.avecAffiches"]));
      }
    } catch (e) { console.log("ECHEC", e.message.slice(0, 300)); }
    await c.close();
  }
  process.exit();
})();
