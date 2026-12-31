// Le haut de l'accueil et des tuiles : rien ne déborde, ne se chevauche ni ne se désaligne, avec chaque logo, plusieurs
// styles et de petits écrans. Usage, après la fabrication : node essais/outils/entetes.cjs
const { servir } = require("./serveur.cjs"),
  { chromium } = require("playwright"),
  path = require("path");

const CAS = [
  ...["", "origine"].flatMap(logo => [340, 360, 412].map(largeur => ({ logo, largeur }))),
  ...["", "noir", "blanc", "dore", "vert", "rose", "violet", "bleu"].flatMap(dar =>
    ["", "light"].map(mode => ({ logo: "daruma", dar, mode })),
  ),
  ...["papier", "cyber", "max", "ultramin", "deco"].flatMap(skin => [
    { skin, largeur: 340 },
    { skin, largeur: 340, logo: "daruma", dar: "noir" },
  ]),
];

const mesurer = () => {
  const cadres = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()),
    tous = cadres(".logo, .tools .btn, main header .btn, .langue"),
    boutons = cadres("main header .btn, .tools .btn"),
    milieu = c => c.y + c.height / 2,
    defauts = [];
  // La page coupe ce qui sort de l'écran : sa largeur seule ne le dit pas toujours.
  if (boutons.some(b => b.right > innerWidth - 8)) defauts.push("bouton hors de l'écran");
  if (document.documentElement.scrollWidth > innerWidth) defauts.push("déborde");
  if (boutons.some(b => Math.abs(milieu(b) - milieu(boutons[0])) > 1)) defauts.push("désaligné");
  tous.forEach((a, i) =>
    tous.slice(i + 1).forEach(b => {
      if (a.right > b.x + 1 && b.right > a.x + 1 && a.bottom > b.y + 1 && b.bottom > a.y + 1) defauts.push("chevauche");
    }),
  );
  const logo = document.querySelector(".logo");
  if (logo && logo.scrollWidth > logo.clientWidth + 1) defauts.push("logo coupé");
  return defauts;
};

(async () => {
  const adresse = await servir(path.resolve("dist")),
    navigateur = await chromium.launch(),
    defauts = [];
  const essayer = async ({ largeur = 360, ...style }, i) => {
    const contexte = await navigateur.newContext({
        viewport: { width: largeur, height: 740 },
        reducedMotion: "reduce",
      }),
      page = await contexte.newPage();
    await page.addInitScript(() => {
      const d = new Date(),
        jour = new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      localStorage["nisshin2.phraseRare"] = "1";
      localStorage["nisshin2.phrases"] = JSON.stringify([[jour, "7"]]);
    });
    await page.addInitScript(o => (localStorage["nisshin2.journal"] = JSON.stringify(o)), {
      ...{ d: {}, w: {}, name: "Alix", mouv: "encre", ...style },
      // Une fois sur deux, en grands caractères.
      ...(i % 2 && { fs: 120 }),
    });
    await page.goto(adresse);
    const noter = async ou => {
      for (const defaut of await page.evaluate(mesurer)) defauts.push([JSON.stringify(style), largeur, ou, defaut]);
    };
    await noter("accueil");
    await page.click(".start");
    await page.waitForTimeout(150);
    await noter("tuiles");
    // Le plus chargé : la musique lancée ajoute un bouton, un autre jour ajoute sa date.
    await page.click('.musique [aria-label="Musique"]');
    await noter("tuiles, musique");
    await page.click(".cal");
    await page.locator(".mois button:enabled").first().click();
    await page.click("#back");
    await page.locator(".cal span").waitFor();
    await noter("tuiles, musique, autre jour");
    await page.click('.musique [aria-label="Pause"]');
    await noter("tuiles, autre jour");
    await contexte.close();
  };
  for (let i = 0; i < CAS.length; i += 6) await Promise.all(CAS.slice(i, i + 6).map((cas, k) => essayer(cas, i + k)));
  console.log(CAS.length + " cas,", defauts.length ? defauts : "aucun défaut");
  process.exit(defauts.length ? 1 : 0);
})();
