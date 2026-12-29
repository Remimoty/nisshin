// Essai de la version web au format iPhone.
// Usage : navigateur.cjs dossier-du-site chromium|webkit dossier-des-captures [styles|usage]
// Sans dernier mot, tout est essayé ; avec, seulement cette moitié (deux petites machines en parallèle vont plus vite).
const [, , SITE, MOTEUR, CAPTURES, MOITIE] = process.argv;
const playwright = require("playwright"),
  assert = require("assert"),
  http = require("http"),
  fs = require("fs");
fs.mkdirSync(CAPTURES, { recursive: true });

const TYPES = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};
const ADRESSE = "http://localhost:8124/nisshin/";
const serveur = http
  .createServer((question, reponse) => {
    const fichier = question.url.split("?")[0].replace("/nisshin/", "") || "index.html";
    fs.readFile(SITE + "/" + fichier, (erreur, contenu) => {
      reponse.writeHead(erreur ? 404 : 200, { "content-type": TYPES[fichier.split(".").pop()] || "text/plain" });
      reponse.end(contenu);
    });
  })
  .listen(8124);
setTimeout(() => {
  console.error("trop long");
  process.exit(1);
}, 1_200_000).unref();

const STYLES = ["", "clay", "flat", "japan", "liquid", "material", "spotify", "notion", "noir", "mono", "min"].concat([
  "ultramin",
  "max",
  "papier",
  "cyber",
  "deco",
]);
const journal = {
  d: {},
  w: {},
  name: "Alix",
  anim: "none",
  people: ["Paul", "Léa", "Marie-Claire", "Sam", "Inès", "Noé"].map((name, i) => ({
    name,
    rel: i % 2 ? "Amis" : "Famille proche",
  })),
};

/** Un petit fichier ZIP compressé, comme en produit Letterboxd. */
function faireUnZip(fichiers) {
  const corps = [],
    table = [];
  let place = 0;
  for (const [nom, texte] of Object.entries(fichiers)) {
    const donnees = require("zlib").deflateRawSync(texte),
      entete = Buffer.alloc(30),
      ligne = Buffer.alloc(46);
    entete.writeUInt32LE(0x04034b50, 0);
    entete.writeUInt16LE(nom.length, 26);
    ligne.writeUInt32LE(0x02014b50, 0);
    ligne.writeUInt16LE(8, 10);
    ligne.writeUInt32LE(donnees.length, 20);
    ligne.writeUInt16LE(nom.length, 28);
    ligne.writeUInt32LE(place, 42);
    corps.push(entete, Buffer.from(nom), donnees);
    table.push(ligne, Buffer.from(nom));
    place += 30 + nom.length + donnees.length;
  }
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(fichiers).length, 10);
  fin.writeUInt32LE(place, 16);
  return Buffer.concat([...corps, ...table, fin]);
}

(async () => {
  const navigateur = await playwright[MOTEUR].launch(),
    { defaultBrowserType, ...iphone } = playwright.devices["iPhone 14"],
    erreurs = [];
  async function ouvrir(options, depart, avant) {
    const contexte = await navigateur.newContext({ ...iphone, acceptDownloads: true, ...options }),
      page = await contexte.newPage();
    page.setDefaultTimeout(20_000);
    page.on("pageerror", e => erreurs.push(e.message));
    page.on("console", m => m.type() == "error" && erreurs.push(m.text()));
    // La machine d'essai n'a pas de sortie audio, et le moteur de Safari s'y fige au premier son.
    if (MOTEUR == "webkit") await page.addInitScript(() => delete window.AudioContext);
    if (depart) await page.addInitScript(j => (localStorage["nisshin2.journal"] ??= j), JSON.stringify(depart));
    if (avant) await page.addInitScript(avant);
    await page.goto(ADRESSE);
    if (!avant) await page.click("text=Juste essayer");
    return page;
  }
  const garde = page => page.evaluate(() => JSON.parse(localStorage["nisshin2.journal"]));

  /** Première utilisation, copie, restauration et marche hors ligne. */
  async function usage() {
    const page = await ouvrir({});
    const image = nom => page.screenshot({ path: `${CAPTURES}/${nom}.png` });
    // La page de bienvenue, vue une seule fois ; quittée en cours de route, elle revient.
    await page.locator('[aria-label="Prénom"]').fill("Alix <b>");
    assert.equal(await page.locator("text=Agenda").count(), 0);
    await image("bienvenue");
    await page.reload();
    await page.click("text=Juste essayer");
    assert.equal(await page.locator('[aria-label="Prénom"]').inputValue(), "Alix <b>");
    await page.click("text=C'est parti");
    await page.locator(".dawn").waitFor();
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.locator('h3:has-text("Alix <b>")').waitFor();
    await page.click(".start");
    await page.click(".tile >> nth=2");
    await page.click('text="Joie"');
    await page.locator('[aria-label="Joie : pourquoi ?"]').fill("Du soleil");
    await page.click('[aria-label="Raconte"]');
    await page.locator(".orb").click({ force: true });
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "TEXTAREA");
    await page.locator("textarea").fill("Aujourd'hui j'ai couru 30 minutes.");
    await page.click('text="Ranger"');
    await page.click('text="Enregistrer dans ma journée"');
    await page.locator("text=Enregistré dans").waitFor();
    await image("raconte");
    await page.click('[aria-label="Cercle"]');
    await page.waitForTimeout(1500);
    await page.click(".node .base >> nth=0", { force: true });
    await page.locator('[aria-label="Prénom ou surnom"]').fill("Paul");
    await page.click('text="Ajouter"');
    await page.locator('[aria-label^="Paul,"]').waitFor();
    // La fiche s'est ouverte : une photo, que la copie doit garder.
    await page.setInputFiles(".portrait input", SITE + "/icone-180.png");
    await page.locator(".portrait img").waitFor();
    await page.click('text="Fermer"');
    await image("cercle");
    await page.click('[aria-label="Réglages"]');
    // Ouvrir un menu referme l'autre.
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Sauvegarde en texte")');
    await page.click('summary:has-text("Copie dans un fichier")');
    assert.equal(await page.locator("details[open]").count(), 1);
    const [copie] = await Promise.all([page.waitForEvent("download"), page.click('text="Enregistrer une copie"')]);
    const lue = JSON.parse(fs.readFileSync(await copie.path()));
    assert.equal(lue.name, "Alix <b>");
    assert.equal(lue.people[0].name, "Paul");
    assert.match(lue.people[0].img, /^data:image\/jpeg;base64,/);
    const jour = Object.keys(lue.d)[0];
    assert.deepEqual(lue.d[jour].men["Émotions"], ["Joie"]);
    assert.equal(lue.why[jour].men.Joie, "Du soleil");
    assert.equal(lue.d[jour].spo["Durée cardio"], 30);
    await page.locator("text=Dernière copie").waitFor();

    const restaurer = async (nom, contenu) => {
      fs.writeFileSync(`${CAPTURES}/${nom}`, contenu);
      const [choix] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.click('text="J\'ai déjà une sauvegarde"'),
      ]);
      await choix.setFiles(`${CAPTURES}/${nom}`);
    };
    // Une vieille copie de la version 1, d'avant le choix du prénom.
    await restaurer("vieille.json", JSON.stringify({ d: { "2026-01-01": { men: {} } } }));
    await page.click("text=Remplacer par");
    await page.waitForFunction(() => JSON.parse(localStorage["nisshin2.journal"]).name == "Rémi");
    await restaurer("fausse.json", "coucou");
    await page.locator("text=n'est pas une sauvegarde").waitFor();

    const medias = fs.readdirSync(SITE + "/fonts").length + fs.readdirSync(SITE + "/oeuvres").length;
    await page.waitForFunction(async n => (await (await caches.open("nisshin2-medias")).keys()).length >= n, medias, {
      timeout: 30_000,
    });
    serveur.close();
    serveur.closeAllConnections();
    await page.reload();
    await page.click("text=Juste essayer");
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.locator(".btn.start").waitFor();
    await page.waitForFunction(() =>
      [...document.images].filter(i => !i.closest(".guide")).every(i => i.complete && i.naturalWidth > 0),
    );
    await image("hors-ligne");
  }

  /** Chaque style, sur chaque page : rien ne plante, rien ne dépasse, les polices sont là. */
  async function styles(liste) {
    const defauts = [];
    for (const skin of liste)
      for (const pal of ["", "mono"]) {
        const page = await ouvrir({ reducedMotion: "reduce" }, { ...journal, skin, pal });
        const verifier = async nom => {
          const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (large > 0) defauts.push([skin, pal, nom, large].join(" "));
        };
        await verifier("accueil");
        await page.click(".start");
        await verifier("tuiles");
        for (let i = 0; i < 8; i++) {
          await page.locator(".tile").nth(i).click();
          await verifier("tuile " + i);
          await page.click("#back");
        }
        for (let i = 1; i < 5; i++) {
          await page.locator("nav button").nth(i).click();
          await verifier("menu " + i);
        }
        if (skin == "papier" || skin == "deco") await page.screenshot({ path: `${CAPTURES}/${skin}${pal}.png` });
        if (!skin && !pal)
          defauts.push(
            ...(await page.evaluate(async () => {
              const absentes = [];
              for (const f of document.fonts) await f.load().catch(() => absentes.push("police " + f.family));
              return absentes;
            })),
          );
        await page.context().close();
      }
    assert.deepEqual(defauts, []);
  }

  /** La musique et les sons au toucher démarrent, et la sortie s'éteint quand tout s'est tu. */
  async function sons() {
    const page = await ouvrir({}, journal, () => {
      const Vrai = window.AudioContext;
      window.AudioContext = class extends Vrai {
        constructor(...options) {
          super(...options);
          window.sortie = this;
        }
      };
    });
    await page.click("text=Juste essayer");
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.click(".start");
    const etat = voulu => page.waitForFunction(v => window.sortie?.state == v, voulu);
    await etat("running");
    await etat("suspended");
    await page.click('[aria-label="Musique"]');
    await etat("running");
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.sortie.state), "running");
    await page.click('[aria-label="Pause"]');
    await etat("suspended");
    await page.context().close();
  }

  /** Sur iPhone, un journal de la version 1 (même adresse) est repris tout seul, sans page de bienvenue. */
  async function reprendreLaVersion1() {
    const contexte = await navigateur.newContext(iphone),
      page = await contexte.newPage(),
      ancien = { d: { "2026-01-01": { men: { Émotions: ["Joie"] } } }, w: {}, name: "Alix" };
    await page.addInitScript(a => (localStorage.givre = a), JSON.stringify(ancien));
    await page.goto(ADRESSE);
    await page.click("text=Juste essayer");
    await page.locator('h3:has-text("Alix")').waitFor();
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.click(".start");
    await page.click('[aria-label="Réglages"]');
    await page.locator('[aria-label="Prénom"]').fill("Alix B");
    const repris = await garde(page);
    assert.deepEqual([repris.name, repris.d], ["Alix B", ancien.d]);
    // L'ancien reste en place, par prudence.
    assert.equal(await page.evaluate(() => localStorage.givre), JSON.stringify(ancien));
    await contexte.close();
  }

  /** Dans l'app Android : reprendre le fichier de la version 1 ne doit jamais faire écrire dedans. */
  async function copieDeLaVersion1() {
    const page = await ouvrir({ reducedMotion: "reduce" }, journal, () => {
      window.appels = [];
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        copieAdopter: () => void window.appels.push("adopter"),
        copieEcrire: () => void window.appels.push("ecrire"),
      };
    });
    await page.click(".start");
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Google Drive")');
    const reprendre = async fichier => {
      await page.evaluate(texte => window.copie("lu", texte), JSON.stringify(fichier));
      await page.click('text="Remplacer par la sauvegarde"');
      return page.evaluate(() => window.appels.splice(0));
    };
    const ancien = { d: { "2026-01-01": { men: {} } }, name: "Alix" };
    assert.deepEqual(await reprendre(ancien), []);
    await page.locator("text=Le fichier de l'ancienne app n'est pas touché").waitFor();
    assert.deepEqual(await reprendre({ app: "nisshin2", ...ancien }), ["adopter"]);
    await page.context().close();
  }

  /** Le Cercle : la carte garde sa taille, chaque lien son « + », et la corbeille se rattrape. */
  async function cercle() {
    const page = await ouvrir({}, { ...journal, people: [{ name: "Paul", rel: "Famille proche" }] });
    const noms = async () => (await garde(page)).people.map(p => p.name).join();
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.click(".start");
    await page.click('[aria-label="Cercle"]');
    await page.waitForTimeout(2500);
    const cadre = () => page.locator(".web").boundingBox(),
      avant = await cadre();
    assert.equal(await page.locator('.node[aria-label^="Ajouter : "]').count(), 7);
    await page.locator('[aria-label="Ajouter : Famille proche"]').click({ force: true });
    await page.locator('[aria-label="Prénom ou surnom"]').fill("Léa");
    await page.click('text="Ajouter"');
    await page.click('text="Fermer"');
    assert.deepEqual(await cadre(), avant);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0);
    await page.waitForTimeout(1200);
    const bulle = await page.locator('[aria-label^="Paul,"] .base').boundingBox();
    await page.mouse.move(bulle.x + bulle.width / 2, bulle.y + bulle.height / 2);
    await page.mouse.down();
    await page.locator(".corbeille").waitFor();
    const corbeille = await page.locator(".corbeille").boundingBox();
    await page.mouse.move(corbeille.x + 31, corbeille.y + 31, { steps: 5 });
    await page.mouse.up();
    assert.equal(await noms(), "Léa");
    await page.click('text="Annuler"');
    assert.equal(await noms(), "Paul,Léa");
    await page.context().close();
  }

  /** La bibliothèque lit le ZIP de Letterboxd sans qu'on l'ouvre, et les séries se cochent. */
  async function bibliotheque() {
    // Sans la copie hors ligne : dans le moteur de Safari, elle empêche l'essai de répondre à la place de Wikipédia.
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal);
    await page.click(".start");
    await page.click('[aria-label="Bibliothèque"]');
    await page.click('text="Films"');
    const zip = `${CAPTURES}/letterboxd.zip`;
    fs.writeFileSync(
      zip,
      faireUnZip({
        "profile.csv": "Username\nalix",
        "ratings.csv": "Date,Name,Year,Letterboxd URI,Rating\n2024-01-01,Dune,2021,x,4.5",
        "watched.csv": 'Date,Name,Year,Letterboxd URI\n2024-01-01,Dune,2021,x\n2024-01-01,"Le Bon, la Brute",1966,x',
      }),
    );
    for (const attendu of ["2 titre", "0 titre"]) {
      await page.setInputFiles('[aria-label="Importer mon fichier"]', zip);
      await page.locator(`text=${attendu}`).waitFor();
    }
    await page.locator("text=2021 · ★ 4,5").waitFor();
    // Les affiches : rien ne part vers Wikipédia sans accord ; ensuite, une seule question pour tous les films.
    let questions = 0;
    await page.route("https://en.wikipedia.org/**", route => {
      questions++;
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          query: {
            pages: [
              {
                title: "Dune (2021 film)",
                description: "Film by Denis Villeneuve",
                thumbnail: { source: "https://upload.wikimedia.org/dune.png" },
              },
            ],
          },
        },
      });
    });
    await page.route("https://upload.wikimedia.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.click('text="Grille"');
    await page.click('text="Filtrer"');
    await page.click('text="★ 4 et plus"');
    assert.equal(await page.locator(".grille button").count(), 1);
    assert.equal(questions, 0);
    await page.click("text=Afficher les affiches");
    await page.locator(".grille img").waitFor();
    assert.equal(questions, 1);
    await page.click('text="Séries"');
    await page.click("text=Ouvrir la liste");
    await page.click('text="Dark"');
    await page.click('text="Lost : Les Disparus"');
    await page.click('.chip.on:text-is("Dark")');
    const { lib } = await garde(page);
    assert.deepEqual(
      lib.map(o => o.title),
      ["Dune", "Le Bon, la Brute", "Lost : Les Disparus"],
    );
    await page.context().close();
  }

  /** Les cadres peints n'habillent que Nisshin, sauf si on les demande. */
  async function cadres() {
    for (const [skin, cad, attendu] of [
      ["", undefined, "encre"],
      ["clay", undefined, ""],
      ["clay", "1", "encre"],
      ["", "0", ""],
    ]) {
      const page = await ouvrir({ reducedMotion: "reduce" }, { ...journal, mouv: "encre", skin, cad });
      assert.equal(await page.evaluate(() => document.body.dataset.a), attendu);
      await page.context().close();
    }
  }

  /** Les façons de bouger : l'ouverture se termine, la carte et l'orbe répondent. */
  async function mouvements(mouv) {
    const page = await ouvrir({}, { ...journal, mouv });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${CAPTURES}/ouverture-${mouv || "organique"}.png` });
    await page.locator(".dawn").waitFor({ state: "detached" });
    await page.click(".start");
    await page.click('[aria-label="Raconte"]');
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${CAPTURES}/orbe-${mouv || "organique"}.png` });
    await page.click('[aria-label="Cercle"]');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${CAPTURES}/carte-${mouv || "organique"}.png` });
    await page.locator(".node:not(.ghost) .base").nth(2).click({ force: true });
    await page.locator(".card").waitFor();
    // La barre du bas peut recouvrir le bouton : on le remonte d'abord.
    await page.locator('text="Fermer"').evaluate(b => b.scrollIntoView({ block: "center" }));
    await page.click('text="Fermer"');
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Style")');
    await page.click('summary:has-text("Particules et vitesse")');
    await page.click("text=Revoir l'ouverture");
    await page.locator(".dawn").waitFor();
    await page.click(".dawn");
    await page.locator(".dawn").waitFor({ state: "detached" });
    // Rejouer l'ouverture ne touche pas au journal.
    assert.equal((await garde(page)).people.length, 6);
    await page.context().close();
  }

  if (MOITIE != "usage") {
    await Promise.all([styles(STYLES.slice(0, 8)), styles(STYLES.slice(8))]);
    await cadres();
  }
  if (MOITIE != "styles") {
    // Une à la fois : plusieurs animations en même temps étouffent une petite machine.
    for (const mouv of ["", "encre", "jarvis", "classique"]) await mouvements(mouv);
    await cercle();
    await bibliotheque();
    await reprendreLaVersion1();
    await copieDeLaVersion1();
    if (MOTEUR != "webkit") await sons();
    await usage();
  }
  assert.deepEqual(
    erreurs.filter(e => !/open-meteo|Failed to load resource/.test(e)),
    [],
  );
  console.log("Version web : tout passe");
  process.exit();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
