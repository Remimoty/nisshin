// Regarder un univers : une planche de ses pages, avec un an de vie inventée.
// Usage, après la fabrication : node essais/outils/univers.cjs sumi image.png [390x844] [pages séparées par des virgules]
const { servir, FAUX_TELEPHONE } = require("./serveur.cjs"),
  { chromium } = require("playwright"),
  path = require("path");
const [, , UNIVERS = "sumi", SORTIE = "univers.png", TAILLE = "390x844", PAGES = "", DOSSIER = "dist"] = process.argv,
  [width, height] = TAILLE.split("x").map(Number);
/** Un proche par ligne, des objectifs, un budget : de quoi remplir chaque dessin. */
const DEPART = {
  d: {},
  w: {},
  name: "Alix",
};
/** Un menu peut être plus long que l'écran : l'essai va droit à la page. */
const page = nom => p => p.locator(`nav [aria-label="${nom}"]`).first().dispatchEvent("click"),
  planner = nom => async p => {
    await page("Planner")(p);
    await p.locator(`.planner .tile:has-text("${nom}")`).click();
  },
  tuile = i => async p => {
    await page("Accueil")(p);
    await p.locator("[data-tuile], .grid .tile").nth(i).click();
  };
const ETAPES = {
  seuil: null,
  tuiles: p => p.click(".start"),
  mental: tuile(2),
  sommeil: tuile(0),
  relations: tuile(3),
  raconte: page("Raconte"),
  cercle: page("Cercle"),
  biblio: page("Bibliothèque"),
  mois: p => p.click('[aria-label="Calendrier"] >> nth=0'),
  planner: page("Planner"),
  objectifs: planner("Objectifs"),
  budget: planner("Budget"),
  ciel: planner("Ciel"),
  affirmations: planner("affirmations"),
  roue: planner("Roue"),
  pays: planner("pays"),
  annee: async p => {
    await page("Accueil")(p);
    await p.click('[aria-label="Calendrier"] >> nth=0');
    await p.click('main .segment >> text="Année"');
  },
  tendances: p => p.click('main .segment >> text="Tendances"'),
  habitudes: async p => {
    await page("Accueil")(p);
    await p.click(".titre-lien");
  },
  proche: async p => {
    await page("Cercle")(p);
    await p.locator("main .piece [role=button], main .piece button").first().dispatchEvent("click");
  },
  loisirs: async p => {
    await p.keyboard.press("Escape");
    await page("Accueil")(p);
    await p.click('[data-tuile="Découvertes"]');
  },
  fiche: async p => {
    await page("Bibliothèque")(p);
    await p.locator("main .piece button").first().click();
  },
  releve: async p => {
    await p.keyboard.press("Escape");
    await planner("Budget")(p);
    await p.click('[aria-label="Mon relevé de banque"]');
  },
  reglages: async p => {
    await page("Réglages")(p);
    await p.click('.onglet:has-text("Style")');
  },
};

(async () => {
  const adresse = await servir(path.resolve(DOSSIER)),
    navigateur = await chromium.launch(),
    contexte = await navigateur.newContext({
      viewport: { width, height },
      reducedMotion: "reduce",
      serviceWorkers: "block",
      locale: "fr-FR",
    }),
    p = await contexte.newPage(),
    images = [];
  p.setDefaultTimeout(6_000);
  p.on("pageerror", e => console.log("ERREUR", e.message.slice(0, 200)));
  p.on(
    "console",
    m =>
      m.type() == "error" && !/Failed to load|net::/.test(m.text()) && console.log("console", m.text().slice(0, 200)),
  );
  await p.addInitScript(FAUX_TELEPHONE);
  await p.addInitScript(d => (localStorage["nisshin2.journal"] ??= JSON.stringify(d)), DEPART);
  await p.goto(adresse);
  await p.click(".start");
  await p.click('[aria-label="Réglages"]');
  await p.click('.onglet:has-text("Données")');
  await p.click('text="Voir avec des données fictives"');
  await p.waitForSelector(".fictif");
  await p.evaluate(u => {
    const j = JSON.parse(localStorage["nisshin2.journalFictif"]);
    Object.assign(j, { univ: u, univOn: "1" });
    localStorage["nisshin2.journalFictif"] = JSON.stringify(j);
  }, UNIVERS);
  await p.addInitScript(() => {
    const s = document.createElement("style");
    s.textContent = ".fictif{display:none!important}";
    addEventListener("DOMContentLoaded", () => document.head.append(s));
  });
  await p.reload();
  await p.waitForSelector(".start");
  const voulues = PAGES ? PAGES.split(",") : Object.keys(ETAPES);
  for (const [nom, aller] of Object.entries(ETAPES)) {
    if (aller && (voulues.includes(nom) || nom == "tuiles"))
      try {
        await aller(p);
      } catch (e) {
        console.log(nom, ":", e.message.split("\n")[0]);
      }
    if (!voulues.includes(nom)) continue;
    await p.waitForTimeout(450);
    images.push((await p.screenshot()).toString("base64"));
    const trop = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (trop > 0) console.log(`${nom} : déborde de ${trop} px`);
  }
  const par = Math.min(images.length, 5),
    planche = await navigateur.newPage({
      viewport: { width: par * (width + 8), height: Math.ceil(images.length / par) * (height + 8) },
    });
  await planche.setContent(
    `<body style="margin:0;display:flex;flex-wrap:wrap;gap:8px;background:#777">` +
      images.map(i => `<img src="data:image/png;base64,${i}">`).join(""),
  );
  await planche.waitForTimeout(200);
  await planche.screenshot({ path: SORTIE });
  process.exit();
})().catch(e => {
  console.log(e.message);
  process.exit(1);
});
