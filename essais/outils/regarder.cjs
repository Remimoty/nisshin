// Regarder l'app : une image par étape, collées côte à côte. À faire avant chaque publication qui touche à l'écran.
// Usage : node essais/outils/regarder.cjs image.png '[".start", "nav button >> nth=3", "text=Films"]' '{"mode":"light"}' 390x844
//   1. l'image à écrire ; 2. ce qu'on touche, dans l'ordre (une image avant, puis une après chaque appui) ;
//   3. ce qu'on ajoute au journal ; « "fictif": true » le remplit d'un an de vie inventée ; 4. la taille de l'écran.
const { servir, FAUX_TELEPHONE } = require("./serveur.cjs"),
  { chromium } = require("playwright"),
  path = require("path");
const [, , SORTIE = "regarder.png", ETAPES = "[]", JOURNAL = "{}", TAILLE = "390x844"] = process.argv,
  [width, height] = TAILLE.split("x").map(Number),
  { fictif, ...ajouts } = JSON.parse(JOURNAL);

(async () => {
  const adresse = await servir(path.resolve("dist")),
    navigateur = await chromium.launch(),
    page = await navigateur.newPage({ viewport: { width, height }, reducedMotion: "reduce", serviceWorkers: "block" }),
    images = [];
  page.setDefaultTimeout(8_000);
  page.on("pageerror", e => console.log("ERREUR", e.message));
  await page.addInitScript(FAUX_TELEPHONE);
  await page.addInitScript(ajouts => {
    localStorage["nisshin2.journal"] ??= JSON.stringify({ d: {}, w: {}, name: "Alix", mode: "dark", ...ajouts });
  }, ajouts);
  await page.goto(adresse);
  if (fictif) {
    await page.click(".start");
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    await page.click('text="Voir avec des données fictives"');
    await page.waitForSelector(".fictif");
  }
  const prendre = async () => {
    await page.waitForTimeout(300);
    images.push((await page.screenshot()).toString("base64"));
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (deborde > 0) console.log(`Étape ${images.length} : déborde de ${deborde} px en largeur`);
  };
  await prendre();
  for (const etape of JSON.parse(ETAPES)) {
    await page.click(etape);
    await prendre();
  }
  const planche = await navigateur.newPage({ viewport: { width: images.length * (width + 10), height } });
  await planche.setContent(
    `<body style="margin:0;display:flex;gap:10px;background:#777">` +
      images.map(i => `<img src="data:image/png;base64,${i}">`).join(""),
  );
  await planche.waitForTimeout(200);
  await planche.screenshot({ path: SORTIE });
  console.log(`${images.length} images dans ${SORTIE}`);
  process.exit();
})().catch(e => {
  console.log(e.message);
  process.exit(1);
});
