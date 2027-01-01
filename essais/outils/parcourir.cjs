// Parcourt l'app toute seule : ouvre chaque page, touche chaque bouton, puis fait Retour. Signale les erreurs, ce qui déborde, les
// fenêtres sans Retour, et les Retours qui ramènent ailleurs. À lancer quand beaucoup de choses ont bougé (environ une minute).
// Usage, après la fabrication : node essais/outils/parcourir.cjs [390x844] [fr|en] [120 : taille du texte] [style, ou univers : sumi, veille…]
const { servir, FAUX_TELEPHONE } = require("./serveur.cjs"),
  { chromium } = require("playwright"),
  path = require("path");
const [, , TAILLE = "390x844", LANGUE = "fr", TEXTE = "100", STYLE = ""] = process.argv,
  [width, height] = TAILLE.split("x").map(Number),
  UNIVERS = ["sumi", "veille", "generique", "courbes", "pedalier"].includes(STYLE),
  EN = LANGUE == "en",
  menu = (fr, en) => `nav [aria-label="${EN ? en : fr}"]`,
  RACONTE = menu("Raconte", "Tell me"),
  CERCLE = menu("Cercle", "Circle"),
  BIBLIO = menu("Bibliothèque", "Library"),
  PLANNER = menu("Planner", "Planner"),
  REGLAGES = menu("Réglages", "Settings"),
  TUILE = UNIVERS ? "[data-tuile]" : ".tile";

const CHEMINS = [
  ["accueil"],
  ["tuiles", ".start"],
  ...[...Array(8).keys()].map(i => ["tuile " + i, ".start", `${TUILE} >> nth=${i}`]),
  ...[...Array(3).keys()].map(i => ["courbes " + i, ".start", `${TUILE} >> nth=${i * 2}`, "header .btn >> nth=-1"]),
  ["habitudes", ".start", ".titre-lien"],
  ...[0, 1, 2].map(i => ["calendrier " + i, ".start", ".btn.cal", `main .segment button >> nth=${i}`]),
  ["raconte", ".start", RACONTE],
  ["cercle", ".start", CERCLE],
  ...[1, 2].map(i => ["cercle " + i, ".start", CERCLE, `main > .segment button >> nth=${i}`]),
  ["biblio", ".start", BIBLIO],
  ...[0, 1, 2, 3, 4, 5, 6].map(i => [`biblio ${i}`, ".start", BIBLIO, `main .rayons button >> nth=${i}`]),
  ["vitrine", ".start", BIBLIO, ".trophee"],
  ["planner", ".start", PLANNER],
  ...[...Array(6).keys()].map(i => ["planner " + i, ".start", PLANNER, `.tile >> nth=${i}`]),
  ...[0, 1, 2, 3, 4].map(i => ["réglages " + i, ".start", REGLAGES, `.onglet >> nth=${i}`]),
];
/** Ces boutons quittent l'app, effacent tout ou ouvrent un sélecteur du système : pas ici. */
const PAS_TOUCHER = /fictif|langue/,
  PAS_DIRE = /fictives|Tout effacer|^Avant$|^Après$|Page d’accueil|Home page|^Before$|^After$/;

(async () => {
  const adresse = await servir(path.resolve(process.env.DIST ?? "dist")),
    navigateur = await chromium.launch(),
    defauts = new Map(),
    noter = (ou, quoi) => defauts.set(quoi, [...(defauts.get(quoi) ?? []), ou]);
  let boutons = 0;

  // Le journal fictif de l'app elle-même : un an de vie, de quoi remplir chaque page.
  const depart = await navigateur.newPage({ reducedMotion: "reduce" });
  await depart.addInitScript(FAUX_TELEPHONE);
  await depart.addInitScript(() => {
    localStorage["nisshin2.journal"] ??= JSON.stringify({ d: {}, w: {}, name: "Alix" });
  });
  await depart.goto(adresse);
  await depart.click(".start");
  await depart.click("nav button >> nth=5");
  await depart.click(".onglet >> nth=4");
  await depart.click('text="Voir avec des données fictives"');
  await depart.waitForSelector(".fictif");
  const journal = await depart.evaluate(() => JSON.parse(localStorage["nisshin2.journalFictif"]));
  Object.assign(journal, {
    lang: LANGUE,
    ...(UNIVERS ? { univ: STYLE, univOn: "1" } : { skin: STYLE }),
    ...(TEXTE != "100" && { fs: +TEXTE }),
  });
  await depart.close();

  const ouvrir = async ([nom, ...etapes]) => {
    const contexte = await navigateur.newContext({
        viewport: { width, height },
        reducedMotion: "reduce",
        serviceWorkers: "block",
      }),
      page = await contexte.newPage();
    page.setDefaultTimeout(4_000);
    page.on("pageerror", e => noter(nom, "ERREUR " + e.message));
    page.on("filechooser", () => {});
    page.on("dialog", d => d.dismiss());
    await contexte.route(/^https:/, r => r.abort());
    await page.addInitScript(FAUX_TELEPHONE);
    await page.addInitScript(j => {
      localStorage["nisshin2.journal"] = j;
      localStorage["nisshin2.joursExpliques"] = 1;
      window.open = () => null;
      document.addEventListener("click", e => e.target.closest?.("a") && e.preventDefault(), true);
    }, JSON.stringify(journal));
    const revenir = async () => {
      await page.goto(adresse);
      for (const etape of etapes) {
        const bouton = page.locator(etape).first();
        // Un menu plus long que l'écran cache ses dernières pages : on va droit au bouton.
        if (etape.startsWith("nav")) await bouton.dispatchEvent("click");
        else await bouton.click();
      }
      await page.waitForTimeout(60);
    };
    await revenir();
    return { page, contexte, revenir };
  };
  /** Ce qui compte pour savoir où l'on est : le titre, les fenêtres ouvertes. */
  const etat = page =>
    page.evaluate(() => ({
      titre: document.querySelector("main h1")?.textContent ?? (document.querySelector(".home") ? "accueil" : "tuiles"),
      volets: document.querySelectorAll(".fond-de-fiche, dialog[open]").length,
      retour: document.querySelectorAll("#back").length,
    }));
  const mesurer = page =>
    page.evaluate(() => {
      const vus = [];
      if (document.documentElement.scrollWidth > innerWidth) vus.push("la page déborde");
      const visible = e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
      for (const e of document.querySelectorAll("main *, .fond-de-fiche *, nav *")) {
        if (e.closest("svg") && e.tagName != "svg") continue;
        const c = e.getBoundingClientRect(),
          s = getComputedStyle(e),
          nom = (e.className?.baseVal ?? e.className ?? "") + " " + e.textContent.trim().slice(0, 24);
        if (!c.width || !visible(e)) continue;
        let glisse = false;
        for (let p = e; p; p = p.parentElement)
          if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) glisse = p != e || glisse;
        if (!glisse && (c.right > innerWidth + 1 || c.left < -1)) vus.push(`sort de l'écran : ${e.tagName} ${nom}`);
        // Un texte coupé net, sans points de suspension.
        if (
          e.scrollWidth > e.clientWidth + 2 &&
          s.overflowX == "hidden" &&
          s.textOverflow != "ellipsis" &&
          e.textContent.trim() &&
          !e.matches(".cache")
        )
          vus.push(`texte coupé : ${e.tagName} ${nom}`);
        if (e.matches("button, a.btn, label.btn, select") && c.height < 30 && !e.matches(".fictif, .cache"))
          vus.push(`petit à toucher (${Math.round(c.height)} px) : ${nom}`);
      }
      return vus;
    });

  const file = [...CHEMINS];
  const ouvrier = async () => {
    for (let chemin; (chemin = file.shift());) {
      const nom = chemin[0];
      let ici;
      try {
        ici = await ouvrir(chemin);
      } catch (e) {
        noter(nom, "n'a pas pu s'ouvrir : " + e.message.split("\n")[0]);
        continue;
      }
      const { page, contexte, revenir } = ici,
        avant = await etat(page);
      for (const d of await mesurer(page)) noter(nom, d);
      const n = await page.locator("main button:visible").count();
      for (let i = 0; i < Math.min(n, 60); i++) {
        try {
          const bouton = page.locator("main button:visible").nth(i),
            classe = (await bouton.getAttribute("class", { timeout: 400 })) ?? "",
            texte = ((await bouton.getAttribute("aria-label")) ?? (await bouton.innerText())).trim().slice(0, 40);
          if (
            PAS_TOUCHER.test(classe) ||
            (await bouton.getAttribute("id")) == "back" ||
            (await bouton.isDisabled()) ||
            PAS_DIRE.test(texte)
          )
            continue;
          boutons++;
          await bouton.dispatchEvent("click");
          await page.waitForTimeout(40);
          const apres = await etat(page),
            ou = `${nom} › ${texte}`;
          if (apres.volets > avant.volets) {
            for (const d of await mesurer(page)) noter(ou, d);
          }
          if (apres.volets > avant.volets || apres.titre != avant.titre) {
            await page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
            await page.waitForTimeout(40);
            const fin = await etat(page);
            if (fin.volets != avant.volets || fin.titre != avant.titre) {
              noter(ou, `Retour ramène à « ${fin.titre} » (${fin.volets} fenêtre) au lieu de « ${avant.titre} »`);
              await revenir();
            }
          }
          // La page a pu se vider ou se réorganiser : repartir du même point.
          if ((await page.locator("main button:visible").count()) != n) await revenir();
        } catch (e) {
          if (!/Timeout/.test(e.message)) noter(nom, "ESSAI " + e.message.split("\n")[0]);
          await revenir().catch(() => {});
        }
      }
      await contexte.close().catch(() => {});
    }
  };
  await Promise.all([1, 2, 3, 4].map(ouvrier));
  for (const [quoi, ou] of [...defauts].sort())
    console.log(`${quoi}  ←  ${[...new Set(ou)].slice(0, 4).join(" ; ")}${ou.length > 4 ? ` … (${ou.length})` : ""}`);
  console.log(
    `${boutons} boutons touchés sur ${CHEMINS.length} pages, ${defauts.size} remarques (${TAILLE}, ${LANGUE}, ${TEXTE} %)`,
  );
  process.exit();
})().catch(e => {
  console.log(e);
  process.exit(1);
});
