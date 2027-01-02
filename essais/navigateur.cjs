// Essai de la version web au format iPhone.
// Usage : navigateur.cjs dossier-du-site chromium|webkit dossier-des-captures [styles|usage|un seul essai]
// Sans dernier mot, tout est essayé ; avec, seulement cette moitié (deux petites machines en parallèle vont plus vite), ou
// un seul essai par son nom : voir SEULS, tout en bas. PORT change de port, pour en lancer plusieurs à la fois.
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
/** L'app Android sert la page avec sa propre règle de sécurité, plus stricte : on l'applique ici aussi, telle qu'écrite en Java. */
const REGLE = [
  ...fs
    .readFileSync(__dirname + "/../android/app/src/main/java/fr/nisshin/app/MainActivity.java", "utf8")
    .match(/String CSP =([^;]|;(?=[ "]))*?none'";/)[0]
    .replace(/^\s*\/\/.*$/gm, "")
    .matchAll(/"([^"]*)"/g),
]
  .map(m => m[1])
  .join("");
assert(/connect-src 'self'.*form-action 'none'$/.test(REGLE), "Règle illisible : " + REGLE);
/** La page web a en plus sa fiche d'installation et sa marche hors ligne, qui n'existent pas dans l'app Android. */
const REGLE_ET_WEB = REGLE + "; manifest-src 'self'; worker-src 'self'";
const PORT = +(process.env.PORT || 8124),
  ADRESSE = `http://localhost:${PORT}/nisshin/`;
const serveur = http
  .createServer((question, reponse) => {
    const fichier = question.url.split("?")[0].replace("/nisshin/", "") || "index.html";
    fs.readFile(SITE + "/" + fichier, (erreur, contenu) => {
      reponse.writeHead(erreur ? 404 : 200, {
        "content-type": TYPES[fichier.split(".").pop()] || "text/plain",
        "content-security-policy": REGLE_ET_WEB,
      });
      reponse.end(contenu);
    });
  })
  .listen(PORT);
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

const { FAUX_TELEPHONE } = require("./outils/serveur.cjs");
const PHRASE_DITE = () => {
  const d = new Date(),
    jour = new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  localStorage["nisshin2.phraseRare"] = "1";
  localStorage["nisshin2.phrases"] ??= JSON.stringify([[jour, "7"]]);
};

(async () => {
  const navigateur = await playwright[MOTEUR].launch(
      // Un faux micro, qui fait bip.
      MOTEUR == "chromium"
        ? { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }
        : undefined,
    ),
    { defaultBrowserType, ...iphone } = playwright.devices["iPhone 14"],
    erreurs = [];
  let enCours = "";
  /** phrase : la laisser s'écrire. Sinon elle est notée comme déjà dite, pour ne pas attendre cinq secondes à chaque essai. */
  async function ouvrir({ phrase, ...options }, depart, avant) {
    const contexte = await navigateur.newContext({ ...iphone, acceptDownloads: true, ...options }),
      page = await contexte.newPage();
    if (!phrase) await page.addInitScript(PHRASE_DITE);
    page.setDefaultTimeout(20_000);
    // D'où vient l'erreur : l'essai en cours, et le chemin dans le code fabriqué.
    page.on("pageerror", e =>
      erreurs.push(`${enCours} : ${e.message} ${(e.stack ?? "").split("\n").slice(0, 7).join(" < ")}`),
    );
    page.on("console", m => m.type() == "error" && erreurs.push(`${enCours} : ${m.text()}`));
    // La machine d'essai n'a pas de sortie audio, et le moteur de Safari s'y fige au premier son.
    if (MOTEUR == "webkit") await page.addInitScript(() => delete window.AudioContext);
    if (depart) await page.addInitScript(j => (localStorage["nisshin2.journal"] ??= j), JSON.stringify(depart));
    if (avant) await page.addInitScript(avant);
    await page.goto(ADRESSE);
    if (!avant) await page.click("text=Juste essayer");
    return page;
  }
  /** Ce qui est tapé ne s'enregistre qu'à la pause : on fait comme si l'app passait derrière. */
  const garde = page =>
    page.evaluate(() => {
      dispatchEvent(new Event("pagehide"));
      return JSON.parse(localStorage["nisshin2.journal"]);
    });

  /** La place d'un dessin, une fois qu'il ne bouge plus. Sur une machine lente, la page glisse encore quand l'essai arrive : le geste partait à côté. */
  const placeDe = async cible => {
    let avant = "";
    for (let n = 0; n < 50; n++) {
      const b = await cible.boundingBox(),
        ici = JSON.stringify(b);
      if (b && ici == avant) return b;
      avant = ici;
      await new Promise(fin => setTimeout(fin, 120));
    }
    assert.fail("ne s'arrête pas de bouger : " + cible);
  };

  /** L'ampoule : en grand sous les habitudes tant que l'idée n'est pas lue, en petit ensuite. */
  const AMPOULE = ':is(.pastille-de-decouverte, .case-du-jour[aria-label="Idée du jour"])';
  /** La photo du jour : la case, le choix, puis le fichier. */
  const prendreLaPhoto = async (page, fichier = SITE + "/icone-180.png") => {
    await page.click('[aria-label="Photo ou film"]');
    await page.setInputFiles('[role="dialog"] input', fichier);
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    await page.locator(".case-du-jour img, .photo-du-jour img").waitFor();
  };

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
    await page.click('[aria-label="Passer la visite"]');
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
    // Tout peut se remplir dès l'ajout, si l'on veut : ici une photo, que la copie doit garder.
    assert.equal(await page.locator(".portrait").count(), 0);
    await page.click("text=Plus d’infos");
    await page.setInputFiles(".portrait input", SITE + "/icone-180.png");
    await page.locator(".portrait img").waitFor();
    // Des propositions toutes prêtes, et ses propres mots en plus.
    await page.locator('[aria-label="Anniversaire, Jour"]').fill("31");
    await page.locator('[aria-label="Anniversaire, Mois"]').fill("4");
    await page.locator("text=Cette date n'existe pas.").waitFor();
    await page.locator('[aria-label="Anniversaire, Jour"]').fill("30");
    await page.locator("text=/✓ .*fête son anniversaire/").waitFor();
    await page.click('.chip:text-is("Enfance")');
    await page.click('.chip:text-is("Voyage") >> nth=1');
    await page.click('.chip:text-is("Fou rire")');
    await page.click('[aria-label="Écrire autre chose"] >> nth=2');
    await page.locator('textarea[aria-label="Moments marquants"]').fill("Le lac gelé");
    await page.click('text="Ajouter"');
    await page.locator('[aria-label^="Paul,"]').waitFor();
    const { since, marks, anniv } = (await garde(page)).people[0];
    assert.deepEqual([since, anniv, marks], ["Enfance", "04-30", "Fou rire, Voyage\nLe lac gelé"]);
    await image("cercle");
    await page.click('[aria-label="Réglages"]');
    // Ouvrir un menu referme l'autre.
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Revenir en arrière")');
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
          // En haut de la page, tout est sur la même ligne, et rien ne se touche ni ne descend sur le premier panneau.
          const mal = await page.evaluate(() => {
            const tete = document.querySelector("main header, .home .logo")?.parentElement.matches(".home")
                ? [document.querySelector(".home .logo"), ...document.querySelectorAll(".tools .btn")]
                : [...document.querySelectorAll("main header > *, main header .musique > *")].filter(
                    e => !e.matches(".musique"),
                  ),
              boites = tete.filter(e => e?.offsetWidth).map(e => e.getBoundingClientRect()),
              boutons = [...document.querySelectorAll("main header .btn, .tools .btn")].map(e =>
                e.getBoundingClientRect(),
              ),
              milieu = b => b.y + b.height / 2,
              panneau = document.querySelector("main .panel, main .tile, main .segment, main .onglets"),
              haut = panneau?.getBoundingClientRect().y ?? Infinity;
            if (boutons.some(b => Math.abs(milieu(b) - milieu(boutons[0])) > 1)) return "boutons du haut pas alignés";
            if (boites.some(b => b.bottom > haut + 1)) return "le haut touche le premier panneau";
            if (
              boites.some((a, i) =>
                boites.some(
                  (b, k) => k > i && a.right > b.x + 1 && b.right > a.x + 1 && a.bottom > b.y + 1 && b.bottom > a.y + 1,
                ),
              )
            )
              return "le logo ou les boutons se chevauchent";
          });
          if (mal) defauts.push([skin, pal, nom, mal].join(" "));
        };
        await verifier("accueil");
        await page.click(".start");
        await verifier("tuiles");
        for (let i = 0; i < 8; i++) {
          await page.locator(".tile").nth(i).click();
          await verifier("tuile " + i);
          await page.click("#back");
        }
        for (let i = 1; i < 6; i++) {
          await page.locator("nav button").nth(i).click();
          await verifier("menu " + i);
        }
        // Les six parties du Planner.
        for (let i = 0; i < 6; i++) {
          await page.click('nav [aria-label="Planner"]');
          await page.locator(".planner .tile").nth(i).click();
          await page.locator("main > .planner:not(.grid)").waitFor();
          await verifier("planner " + i);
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
    assert.deepEqual(await cadre(), avant);
    // La fiche garde son cadre entier dans l'écran, même quand elle défile.
    await page.locator('[aria-label^="Léa,"]').dispatchEvent("click");
    await page.click('[role="dialog"] >> text="Modifier"');
    await page.click("text=Plus d’infos");
    await page.waitForTimeout(500);
    const fiche = await page.locator(".card").boundingBox(),
      ecran = page.viewportSize();
    assert.ok(fiche.x > 5 && fiche.x + fiche.width < ecran.width - 5 && fiche.y + fiche.height < ecran.height - 5);
    assert.ok(await page.evaluate(() => document.querySelector(".card").scrollHeight <= innerHeight));
    await page.click('text="Valider"');
    // Au plus large, seul « + » sert.
    assert.equal(await page.locator('[aria-label="Dézoomer"]').count(), 0);
    await page.click('[aria-label="Zoomer"]');
    await page.click('[aria-label="Tout revoir"]');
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

    // Beaucoup de monde : aucune bulle n'en couvre une autre, et de loin seuls les prénoms importants sont écrits.
    const liens = ["Famille proche", "Famille éloignée", "Meilleurs amis", "Amis proches", "Amis", "Connaissances"],
      foule = Array.from({ length: 80 }, (_, i) => ({
        name: "Personne " + i,
        rel: liens[(i * i) % 6],
        prio: i % 9 ? 1 + (i % 2) : 3,
      })),
      grande = await ouvrir({ reducedMotion: "reduce" }, { ...journal, people: foule });
    await grande.click(".start");
    await grande.click('[aria-label="Cercle"]');
    await grande.locator('[aria-label^="Personne 79,"]').waitFor({ state: "attached" });
    const chocs = () =>
      grande.evaluate(() => {
        const boites = [...document.querySelectorAll(".node:not(.ghost) .base")].map(b => b.getBoundingClientRect());
        return boites.filter((a, i) =>
          boites.some(
            (b, k) =>
              k > i &&
              Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) <
                (a.width + b.width) / 2 - 1,
          ),
        ).length;
      });
    assert.equal(await chocs(), 0);
    const ecrits = () => grande.locator(".node:not(.ghost) .cap").count();
    assert.equal(await ecrits(), foule.filter(p => p.prio == 3).length);
    await grande.click('[aria-label="Zoomer"]');
    await grande.click('[aria-label="Zoomer"]');
    assert.equal(await ecrits(), foule.length);
    await grande.context().close();
  }

  /** Le tiroir de la bibliothèque, puis une de ses trois façons de la remplir. */
  async function remplir(page, facon) {
    await page.click("header .outil");
    await page.click(`.facon:has-text("${facon}")`);
  }
  /** Le dessin doré : un toucher l'ouvre, un autre choisit. */
  async function laVue(page, vue) {
    await page.click(".dessin.dore");
    await page.click(`[data-vue]:has-text("${vue}")`);
    await page.locator(".menu-flottant").waitFor({ state: "detached" });
  }
  /** La loupe d'abord. Le champ reste le même du premier au dernier caractère : on tape lettre à lettre pour le prouver. */
  async function chercher(page, texte) {
    await page.click('button[aria-label="Chercher ou ajouter"]');
    await page.locator('input[aria-label="Chercher ou ajouter"]').pressSequentially(texte);
    assert.equal(await page.inputValue('input[aria-label="Chercher ou ajouter"]'), texte);
  }
  /** Ce que le titre ouvre : une playlist, ou « À écouter ». */
  async function leChoix(page, nom) {
    await page.click(".titre-a-menu");
    await page.click(`.menu-flottant button:has(span:text-is("${nom}"))`);
  }
  /** Le rayon « Musique », et l'une de ses quatre vues. */
  async function musique(page, vue) {
    await page.click('.rayons >> text="Musique"');
    await laVue(page, vue);
  }
  /** La bibliothèque lit le ZIP de Letterboxd sans qu'on l'ouvre, et les séries se cochent. */
  async function bibliotheque() {
    // Sans la copie hors ligne : dans le moteur de Safari, elle empêche l'essai de répondre à la place de Wikipédia.
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal);
    await page.click(".start");
    await page.click('[aria-label="Bibliothèque"]');
    await page.click('text="Films"');
    await remplir(page, "Lire un fichier");
    const zip = `${CAPTURES}/letterboxd.zip`;
    fs.writeFileSync(
      zip,
      faireUnZip({
        "profile.csv": "Username\nalix",
        "ratings.csv": "Date,Name,Year,Letterboxd URI,Rating\n2024-01-01,Dune,2021,x,4.5",
        "watched.csv": 'Date,Name,Year,Letterboxd URI\n2024-01-01,Dune,2021,x\n2024-01-01,"Le Bon, la Brute",1966,x',
        "watchlist.csv": "Date,Name,Year,Letterboxd URI\n2024-01-01,Dune,2021,x\n2024-01-01,Ran,1985,x",
      }),
    );
    await page.setInputFiles('[aria-label="Choisir mon fichier"]', zip);
    await page.click('text="Ranger les 3 dans mes films"');
    // Le même fichier, une seconde fois : tout y est déjà.
    await remplir(page, "Lire un fichier");
    await page.setInputFiles('[aria-label="Choisir mon fichier"]', zip);
    await page.locator('text="3 titres y étaient déjà."').waitFor();
    await page.click("#back");
    await page.locator("text=2021 · ★ 4,5").waitFor();
    // Ceux à voir ont leur rayon ; un film vu passe tout seul de l'un à l'autre.
    await leChoix(page, "À voir");
    assert.equal(await page.locator(".vu").count(), 1);
    await chercher(page, "Stalker");
    await page.click('text="Ajouter"');
    await page.click('.vu:has-text("Stalker")');
    await page.click('.card >> text="Terminé"');
    await page.click('text="Fermer"');
    assert.equal(await page.locator(".vu").count(), 1);
    await leChoix(page, "Vus");
    await page.click('.vu:has-text("Stalker")');
    await page.click('.card >> text="Supprimer"');
    await page.click('.card >> text="Confirmer la suppression"');
    // Un appui long : à voir de nouveau, puis supprimé. Le doigt relevé ne touche pas ce qui s'est ouvert.
    const tenir = async titre => {
      await page.locator(`.vu:has-text("${titre}")`).hover();
      await page.mouse.down();
      await page.locator(".card").waitFor();
      await page.mouse.up();
      await page.waitForTimeout(120);
    };
    await tenir("Le Bon");
    await page.click('.card >> text="Remettre dans « À voir »"');
    assert.equal(await page.locator(".vu").count(), 1);
    await leChoix(page, "À voir");
    await tenir("Le Bon");
    await page.click('.card >> text="Marquer comme vu"');
    await leChoix(page, "Vus");
    assert.equal(await page.locator(".vu").count(), 2);
    // Le top 5 : prendre une place occupée fait descendre l'autre d'une marche.
    for (const titre of ["Dune", "Le Bon"]) {
      await tenir(titre);
      await page.click('.rangs .chip:text-is("1")');
      await page.click('.card >> text="Fermer"');
    }
    await page.click('[aria-label="Hall of Fame"]');
    assert.equal(await page.locator(".etagere").count(), 9);
    await page.click('.nom-de-l-etagere:has-text("Films")');
    await page.locator('.m1:has-text("Le Bon")').waitFor();
    await page.locator('.m2:has-text("Dune")').waitFor();
    // Une marche se remplit aussi depuis le podium ; Retour quitte la liste, pas le podium.
    await page.click(".m3 .vide");
    await page.evaluate(() => document.getElementById("back").click());
    await page.click(".m3 .socle");
    await page.fill('[aria-label="Chercher un titre"]', "dun");
    await page.click('.card .vu:has-text("Dune")');
    // Il était deuxième : on le demande d'abord, et la troisième marche est libre.
    await page.click('text="Le déplacer"');
    await page.locator('.m3:has-text("Dune")').waitFor();
    // Ce qui m'a marqué, dans la fiche seulement.
    await page.click('.m3 [aria-label="Dune"]');
    await page.click('text="Ce qui m\'a marqué"');
    await page.click('.ressenti .chip:has-text("Frissons")');
    await page.fill('[aria-label="Mon avis"]', "Le désert.");
    // Retour enlève une couche à la fois : la fiche, le podium, la vitrine. On reste dans la bibliothèque.
    const reculer = () => page.evaluate(() => document.getElementById("back").click());
    await reculer();
    await page.locator(".podium").first().waitFor();
    await reculer();
    await page.locator(".vitrine").waitFor();
    // Une place vide mène droit au choix, puis revient à la vitrine.
    await page.click('[aria-label="Films, 1 : Le Bon, la Brute"]');
    await reculer();
    await page.click('[aria-label="Films, 2"]');
    await page.locator('[aria-label="Chercher un titre"]').waitFor();
    await reculer();
    await page.locator(".vitrine").waitFor();
    assert.equal(await page.locator(".card").count(), 0);
    await reculer();
    await page.locator(".rayons").waitFor();
    // Repartir vers Letterboxd : un titre avec une virgule reste entier.
    await remplir(page, "Envoyer vers une autre appli");
    const [export_] = await Promise.all([page.waitForEvent("download"), page.click('.card >> text="Déjà faits · 2"')]);
    assert.equal(
      fs
        .readFileSync(await export_.path(), "utf8")
        .split("\n")
        .sort()
        .join("\n"),
      `,"Le Bon, la Brute",1966,,${new Date().toLocaleDateString("sv")},\n,Dune,2021,4.5,,\ntmdbID,Title,Year,Rating,WatchedDate,Review`,
    );
    await page.click('.card >> text="Retour"');
    await page.click('.card >> text="Fermer"');
    // La recherche passe par tous les rayons, et trouve aussi une année.
    await chercher(page, "1985");
    assert.equal(await page.locator(".vu").count(), 1);
    await page.click('[aria-label="Fermer la recherche"]');
    // Chaque tri a deux sens.
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('.filtres .chip:text-is("Année")');
    const premier = () => page.locator(".vu span").first().textContent();
    assert.equal(await premier(), "Dune");
    await page.click('.tri [aria-label="Décroissant"]');
    assert.equal(await premier(), "Le Bon, la Brute");
    await page.click('.filtres .chip:text-is("Ajout")');
    await page.click('[aria-label="Filtrer et trier"]');
    // La liste à cocher reconnaît un film importé sous son nom anglais, et ne l'efface pas : il a une note.
    await remplir(page, "Choisir parmi");
    await page.click('.chip.on:text-is("Dune : Première partie")');
    assert.equal(await page.locator(".card .chip.on").count(), 1);
    await page.click('.chip:text-is("Whiplash")');
    await page.click('.chip.on:text-is("Whiplash")');
    await page.click('text="Valider"');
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
    await page.click('[aria-label="Voir en grille"]');
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('text="★ 4 et plus"');
    assert.equal(await page.locator(".grille button").count(), 1);
    assert.equal(questions, 0);
    await page.click("text=Afficher les affiches");
    await page.locator(".grille img").waitFor();
    assert.equal(questions, 1);
    // Les séries viennent de TVmaze, et une série inconnue n'arrête pas les autres.
    await page.route("https://api.tvmaze.com/**", route => {
      const connue = new URL(route.request().url()).searchParams.get("q") == "Lost";
      route.fulfill({
        status: connue ? 200 : 404,
        headers: { "access-control-allow-origin": "*" },
        json: connue ? { image: { medium: "http://static.tvmaze.com/lost.jpg" }, genres: ["Drama", "Mystery"] } : {},
      });
    });
    await page.route("https://static.tvmaze.com/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.click('text="Séries"');
    await remplir(page, "Choisir parmi");
    await page.click('text="Dark"');
    await page.click('text="Lost : Les Disparus"');
    await page.click('text="Valider"');
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('text="Toutes"');
    await page.locator(".grille img").waitFor();
    await page.click('.chip:text-is("Mystère 1")');
    assert.equal(await page.locator(".grille button").count(), 1);
    // Passer à l'art ne fait pas bouger la rangée du haut.
    const hautDesRayons = async () => {
      const { y, height } = await page.locator(".rayons .chip").first().boundingBox();
      return [y, height];
    };
    await page.evaluate(() => scrollTo(0, 0));
    const avant = await hautDesRayons();
    await page.click('text="Art"');
    assert.deepEqual(await hautDesRayons(), avant);
    await page.click('text="Séries"');
    await remplir(page, "Choisir parmi");
    await page.click('.chip.on:text-is("Dark")');
    await page.click('text="Valider"');
    // Un album : l'artiste et la pochette viennent de Wikipédia, dont on lit la description.
    await page.unroute("https://en.wikipedia.org/**");
    await page.route("https://en.wikipedia.org/**", route =>
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          batchcomplete: true,
          query: {
            pages: [
              { index: 1, title: "Rust in Peace… Polaris", description: "Song by Megadeth" },
              {
                index: 2,
                title: "Rust in Peace",
                description: "1990 studio album by Megadeth",
                thumbnail: { source: "https://upload.wikimedia.org/rust.jpg" },
              },
            ],
          },
        },
      }),
    );
    // MusicBrainz donne les genres et les albums que Wikipédia n'a pas ; les doublons n'en font qu'un.
    await page.route("https://musicbrainz.org/**", route =>
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          "release-groups": [
            {
              id: "b",
              score: 90,
              title: "Rust in Peace Live",
              "artist-credit": [{ name: "Megadeth" }],
              "secondary-types": ["Live"],
            },
            {
              ...{ id: "a", score: 90, title: "Rust in Peace", "first-release-date": "1990-09-24" },
              ...{ "artist-credit": [{ name: "Megadeth" }], tags: [{ name: "thrash metal", count: 9 }] },
            },
          ],
        },
      }),
    );
    await page.route("https://coverartarchive.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await musique(page, "Albums");
    // Choisi dans ce que la recherche en ligne propose ; ce qui est déjà là ne se propose plus.
    await chercher(page, "rust in pea");
    await page.locator(".proposition").nth(1).waitFor();
    // Safari finit ces textes par un retour à la ligne.
    const proposees = await page.locator(".proposition > span:not(.affiche)").allInnerTexts();
    assert.deepEqual(
      proposees.map(t => t.trim()),
      ["Rust in Peace\n1990 · Megadeth", "Rust in Peace Live\nMegadeth"],
    );
    await page.click('[aria-label="Écouté : Rust in Peace"]');
    await page.locator('.proposition small:text-is("Écouté")').waitFor();
    await page.fill('[aria-label="Chercher ou ajouter"]', "");
    await page.locator('.grille button:has(.affiche.carre):has-text("Megadeth · 1990")').waitFor();
    // La galerie : l'œuvre du jour y est accrochée, et Retour referme le tableau avant la page.
    await page.click('text="Art"');
    await page.locator(".mur button").first().click();
    await page.locator(".accrochee img").waitFor();
    // Le tableau s'agrandit de deux petits coups ; la page, elle, ne zoome jamais.
    await page.dblclick(".loupe");
    await page.waitForFunction(() => /scale\(2.5\)/.test(document.querySelector(".loupe > div").style.transform));
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction), "pan-x pan-y");
    await page.evaluate(() => document.getElementById("back").click());
    assert.equal(await page.locator(".accrochee").count(), 0);
    assert.ok((await page.locator(".mur button").count()) >= 1);
    // Un appui long donne sa place à un tableau, sans l'ouvrir.
    await page.locator(".mur button").first().hover();
    await page.mouse.down();
    await page.locator(".card .rangs").waitFor();
    await page.mouse.up();
    await page.waitForTimeout(120);
    assert.equal(await page.locator(".accrochee").count(), 0);
    await page.click('.card >> text="Fermer"');
    // On y cherche un peintre ; un tableau monte au Hall of Fame depuis sa fiche.
    await page.fill('[aria-label="Chercher un titre, un peintre, un style"]', "zzz");
    assert.equal(await page.locator(".mur button").count(), 0);
    await page.fill('[aria-label="Chercher un titre, un peintre, un style"]', "");
    await page.locator(".mur button").first().click();
    await page.click('.rangs .chip:text-is("1")');
    await page.click('text="Fermer"');
    await page.click('[aria-label="Hall of Fame"]');
    await page.click('[aria-label^="Art, 1 : "]');
    await page.locator(".accrochee").waitFor();
    await page.evaluate(() => document.getElementById("back").click());
    await page.locator(".vitrine").waitFor();
    const { lib } = await garde(page);
    assert.deepEqual([lib[1].top, lib[1].emo, lib[1].avis], [3, "frissons", "Le désert."]);
    assert.deepEqual(
      lib.map(o => o.title),
      ["Rust in Peace", "Dune", "Le Bon, la Brute", "Ran", "Lost : Les Disparus"],
    );
    await page.context().close();
  }

  /** Le Cercle demande l'empreinte, mais pas pour un aller-retour ; quitter l'app l'oublie. */
  async function empreinte() {
    const page = await ouvrir({ reducedMotion: "reduce" }, journal, () => {
      window.demandes = 0;
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => JSON.stringify({ possible: true, verrou: window.verrouMis }),
        verrouiller(oui) {
          window.verrouMis = oui;
          setTimeout(() => window.verrou("regle"));
        },
        identite() {
          window.demandes++;
          setTimeout(() => window.verrou("ok"));
        },
      };
    });
    const allerRetour = async () => {
      await page.click('[aria-label="Cercle"]');
      await page.locator('[aria-label="Zoomer"]').waitFor();
      await page.click('[aria-label="Bibliothèque"]');
      return page.evaluate(() => window.demandes);
    };
    await page.click(".start");
    // La toute première fois, il demande d'abord de choisir le verrou.
    await page.click('[aria-label="Cercle"]');
    assert.equal(await page.locator('[aria-label="Zoomer"]').count(), 0);
    await page.click('text="Activer le verrou"');
    assert.equal(await allerRetour(), 0);
    await page.evaluate(() => {
      const maintenant = Date.now;
      Date.now = () => maintenant() + 61_000;
    });
    assert.equal(await allerRetour(), 1);
    assert.equal(await allerRetour(), 1);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    assert.equal(await allerRetour(), 2);
    await page.context().close();
  }

  /** Jours de travail : trois questions, l'agenda qui apprend, la flamme, et le réglage qui coupe tout. */
  async function travail() {
    const jourDans = n => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      },
      jour = jourDans(0),
      hier = jourDans(-1);
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal, () => {
      // Chaque jour, une longue journée et un rendez-vous court : seule la première est du travail.
      const du = jour => {
        const a = heure => +new Date(jour + "T" + heure);
        return JSON.stringify({
          etat: "ok",
          evenements: [
            { titre: "Dentiste", debut: a("06:00"), fin: a("06:30"), jour: false },
            { titre: "Usine ", debut: a("07:00"), fin: a("19:00"), jour: false },
          ],
        });
      };
      window.Telephone = {
        barres() {},
        agenda: () => du(new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)),
        agendaDu: du,
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        rappels: texte => (window.rappelsRecus = JSON.parse(texte)),
        rappelsPermis: () => true,
        widget: texte => (window.widgetRecu = JSON.parse(texte)),
      };
    });
    const mallette = '[aria-label="Jour de travail"]',
      montagne = '[aria-label="Jour libre"]';
    // Rien de choisi : jour libre. Le premier toucher explique, une seule fois, et Retour referme.
    await page.click(montagne);
    await page.locator('[role="dialog"]').waitFor();
    await page.click('[role="dialog"] #back');
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    assert.deepEqual((await garde(page)).boulot, ["usine"]);
    // Changer d'avis fait oublier, choisir de nouveau rapprend.
    await page.click(mallette);
    assert.equal(await page.locator('[role="dialog"]').count(), 0);
    assert.deepEqual((await garde(page)).boulot, []);
    await page.click(montagne);
    await page.click(".start");
    await page.locator("header " + mallette).waitFor();
    assert.equal(await page.locator(".tile").count(), 0);
    assert.equal(await page.locator("main .row").count(), 3);
    assert.equal(await page.locator('text="Pas travaillé"').count(), 0);
    await page.click('.chip:text-is("En forme")');
    await page.click('.chip:text-is("Bonne journée")');
    await page.locator('input[type="range"]').focus();
    await page.keyboard.press("ArrowRight");
    // Rien ne se referme sous le doigt ; « Terminer » le fait, et un retour plus tard aussi.
    assert.equal(await page.locator("main .row").count(), 3);
    await page.click('main .btn:text-is("Terminer")');
    await page.locator('text="Ta journée est gardée"').waitFor();
    await page.waitForFunction(() => /3 réponses|bouclée/.test(window.widgetRecu?.etat));
    await page.waitForFunction(jour => window.rappelsRecus.faite == jour, jour);
    await page.click('text="Revoir mes réponses"');
    await page.locator('.chip.on:text-is("Bonne journée")').waitFor();
    // De l'énergie : toutes les tuiles, et c'est toujours un jour de travail.
    await page.click('main .btn:text-is("Terminer")');
    await page.click(".energie");
    assert.equal(await page.locator(".tile").count(), 8);
    await page.locator("header " + mallette).waitFor();
    // Hier, l'agenda le devine. Une réponse suffit pour que ce jour le reste.
    await page.click('[aria-label="Calendrier"]');
    assert.equal((await garde(page)).jours[hier], undefined);
    await page.evaluate(() => (localStorage["nisshin2.essai"] = 1));
    const j = await garde(page);
    delete j.jours[jour];
    await page.addInitScript(j => {
      if (localStorage["nisshin2.essai"]) localStorage["nisshin2.journal"] = JSON.stringify(j);
      delete localStorage["nisshin2.essai"];
    }, j);
    await page.reload();
    await page.locator(mallette).waitFor();
    // Deviné par l'agenda et laissé vide, hier est retenu ; le calendrier le montre d'un trait.
    assert.equal((await garde(page)).jours[hier], "t");
    await page.click(".start");
    await page.click('[aria-label="Calendrier"]');
    await page.locator(".mois .ce-jour .travail").waitFor();
    await page.locator('.tete-du-jour small:text-is("Jour de travail")').waitFor();
    assert.match(await page.locator(".entre small").innerText(), /· [12]\stravaillés?\s*$/);
    await page.reload();
    // Une copie restaurée garde tout ça, et rien de trafiqué.
    await page.evaluate(jour => {
      window.copie(
        "lu",
        JSON.stringify({
          d: { [jour]: { men: { Joie: true } } },
          jours: { [jour]: "e", x: "t" },
          boulot: ["usine", 3],
        }),
      );
    }, jour);
    await page.click(".start");
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Google Drive")');
    await page.click('text="Remplacer par la sauvegarde"');
    const reprise = await garde(page);
    assert.deepEqual([reprise.jours, reprise.boulot], [{ [jour]: "e" }, ["usine"]]);
    // Coupé dans les réglages : plus de dessin, toutes les tuiles, et la formule reste « Complet ».
    await page.click('.onglet:has-text("Contenu")');
    await page.click('[role="switch"]:has-text("Jours de travail")');
    await page.locator('.formules .on:has-text("Complet")').waitFor();
    await page.click('.formules button:has-text("Essentiel")');
    await page.click('.formules button:has-text("Complet")');
    assert.equal((await garde(page)).pan.jours, "0");
    await page.click('[aria-label="Accueil"]');
    assert.equal(await page.locator(mallette + "," + montagne).count(), 0);
    assert.equal(await page.locator(".tile").count(), 8);
    await page.context().close();
  }

  /** La montre : elle remplit les cases vides, suit ses propres valeurs, et ne touche jamais à ce qu'on écrit. */
  async function sante() {
    const jourDans = n => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      },
      jour = jourDans(0),
      [hier, avantHier, vieux] = [-1, -2, -9].map(jourDans),
      depart = { ...journal, d: { [avantHier]: { som: { "Heure du coucher": "22:00" } } } };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.etat = localStorage["nisshin2.essaiSante"] ? "ok" : "permission";
      window.lectures = 0;
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        santeEtat: () => window.etat,
        santeLire: () => window.lectures++,
        santeAutoriser() {
          window.etat = "ok";
          localStorage["nisshin2.essaiSante"] = 1;
          setTimeout(() => window.revenir());
        },
      };
    });
    const envoyer = (nuits, pas) =>
        page.evaluate(
          ([nuits, pas]) => {
            const f = nuits.map(([a, b]) => ({ d: +new Date(a), f: +new Date(b) }));
            window.sante(JSON.stringify({ nuits: f, pas }));
          },
          [nuits, pas],
        ),
      sommeil = async j => (await garde(page)).d[j]?.som;
    await page.click(".start");
    assert.equal(await page.evaluate(() => window.lectures), 0);
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Moi")');
    await page.click('summary:has-text("Montre et santé")');
    await page.click('text="Connecter Health Connect"');
    await page.locator('[role="switch"]:has-text("Remplir mon sommeil")').waitFor();
    assert(await page.evaluate(() => window.lectures > 0));
    // Une nuit coupée par un réveil, une sieste, une nuit plus vieille que la semaine.
    await envoyer(
      [
        [hier + "T23:10", jour + "T02:00"],
        [jour + "T02:30", jour + "T06:25"],
        [jour + "T14:00", jour + "T14:40"],
        [avantHier + "T09:00", avantHier + "T16:00"],
        [vieux + "T01:00", vieux + "T07:00"],
      ],
      { [jour]: 1200, [hier]: 8431, [vieux]: 5000 },
    );
    await page.locator("details[open] >> text=/23:10 → 06:25/").waitFor();
    assert.deepEqual(await sommeil(jour), { "Heure du coucher": "23:10", "Heure du réveil": "06:25" });
    // Un coucher écrit à la main reste ; le réveil vide se remplit, même après une nuit de travail.
    assert.deepEqual(await sommeil(avantHier), { "Heure du coucher": "22:00", "Heure du réveil": "16:00" });
    let j = await garde(page);
    assert.equal(j.d[hier].spo.Pas, 8431);
    assert.equal(j.d[hier].spo.Marche, undefined);
    assert.equal(j.d[vieux], undefined);
    // Les pas du jour montent ; ils se voient sans que « Marche » soit cochée. Corrigés à la main, ils ne bougent plus.
    await envoyer([], { [jour]: 3400 });
    await page.click('[aria-label="Accueil"]');
    await page.click('.tile:has-text("Santé et sport")');
    const vus = page.locator('.ligne-rangee:has-text("de ta montre")');
    assert.equal((await vus.innerText()).replace(/\D/g, ""), "3400");
    assert.equal((await garde(page)).d[jour].spo.Marche, undefined);
    await vus.click();
    const pas = page.locator('.oeuvre-du-jour [aria-label="Pas"]');
    await pas.fill("5000");
    await pas.blur();
    await envoyer([], { [jour]: 6000 });
    assert.equal((await garde(page)).d[jour].spo.Pas, 5000);
    // Une case vidée exprès reste vide.
    await page.evaluate(() => 0);
    await pas.fill("");
    await pas.blur();
    await envoyer([], { [jour]: 7000 });
    assert.equal((await garde(page)).d[jour].spo.Pas, undefined);
    // Une journée que seule la montre a remplie n'est pas une journée écrite ; une panne ne casse rien.
    await page.evaluate(() => window.sante('{"erreur":"code 3"}'));
    // Coupée : on ne lit plus, on ne remplit plus.
    await page.click('[aria-label="Réglages"]');
    await page.locator("details[open] >> text=code 3").waitFor();
    await page.click('[role="switch"]:has-text("Remplir mon sommeil")');
    await envoyer([], { [hier]: 9999 });
    j = await garde(page);
    assert.equal(j.d[hier].spo.Pas, 8431);
    // Android demande pourquoi : la page de l'explication.
    await page.click('[aria-label="Accueil"]');
    await page.evaluate(() => window.ouvrirPage("Sante"));
    await page.locator('details[open]:has-text("Montre et santé")').waitFor();
    await page.context().close();
  }

  /** La ligne de la semaine, la capsule, les expériences, les voyages, puis la remise à zéro. */
  async function projets() {
    const jourDans = n => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      },
      d = {},
      hd = {};
    // Trente jours : guitare un jour sur deux, et une heure de sommeil de plus la nuit qui suit.
    for (let i = -30; i <= 0; i++) {
      const joue = (i + 30) % 2 == 0;
      d[jourDans(i)] = {
        som: { "Heure du coucher": "23:00", "Heure du réveil": joue ? "06:00" : "07:00" },
        bil: { "Note de la journée": joue ? 8 : 6 },
        men: { "Petit bonheur du jour": "Un café numéro " + (i + 30) },
      };
      if (joue) hd[jourDans(i)] = { g: 1 };
    }
    const depart = {
      ...journal,
      d,
      hd,
      mode: "light",
      hab: [{ id: "g", nom: "Guitare", ico: "guitare", fois: 3 }],
      told: { [jourDans(-9)]: [{ t: "loi", x: "Le fjord au petit matin" }] },
    };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, null, () => {
      // Le journal de la version 1, encore sur l'iPhone : il ne doit pas revenir après une remise à zéro.
      localStorage.givre = JSON.stringify({ d: { "2020-01-01": { men: { Joie: true } } }, name: "Ancien" });
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => (localStorage["essai.oubliee"] ? null : "Google Drive"),
        copieOublier: () =>
          (localStorage["essai.oubliee"] = Object.keys(JSON.parse(localStorage["nisshin2.journal"]).d).length),
        copieEcrire: texte => (localStorage["essai.copie"] = texte),
        copieChiffree: () => "non",
        protection: () => "{}",
      };
    });
    // Posé une seule fois, et non à chaque ouverture : la remise à zéro doit pouvoir l'effacer pour de bon.
    await page.evaluate(j => {
      localStorage.clear();
      localStorage["nisshin2.journal"] = JSON.stringify(j);
      localStorage["nisshin2.joursExpliques"] = 1;
    }, depart);
    await page.reload();
    /** Change le journal comme si le temps avait passé, puis rouvre l'app. */
    const plusTard = async changer => {
      const j = await garde(page);
      changer(j);
      await page.evaluate(j => {
        localStorage["nisshin2.journal"] = JSON.stringify(j);
      }, j);
      await page.reload();
    };
    const geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    const reglage = async onglet => {
      await page.click('[aria-label="Réglages"]');
      await page.click(`.onglet:has-text("${onglet}")`);
    };
    const volet = page.locator('[role="dialog"]');
    await page.click(".start");

    // La semaine : une ligne, rangée à son lundi.
    await page.click('[aria-label="Calendrier"]');
    await page.click('.segment >> text="Tendances"');
    await page.fill('[aria-label="Ce que je garde de cette semaine"]', "La lumière sur le port");
    const lundi = new Date();
    lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
    const cleDuLundi = new Date(lundi - lundi.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    assert.deepEqual((await garde(page)).sem, { [cleDuLundi]: "La lumière sur le port" });

    // L'expérience : pas de résultat avant la fin, puis le bon, lu dans la nuit d'après.
    await page.click('text="Essayer quelque chose trois semaines"');
    await volet.waitFor();
    await geste();
    await volet.waitFor({ state: "detached" });
    await page.locator('.segment .on:text-is("Tendances")').waitFor();
    await page.click('text="Essayer quelque chose trois semaines"');
    await volet.locator('.chip.on:text-is("Guitare")').waitFor();
    await volet.locator('text="Commencer"').click();
    await page.locator('text="Mon expérience"').waitFor();
    assert.equal(await page.locator(".chiffres.deux").count(), 0);
    await plusTard(j => (j.essai.debut = jourDans(-22)));
    await page.click(".start");
    await page.click('[aria-label="Calendrier"]');
    await page.click('.segment >> text="Tendances"');
    assert.deepEqual(await page.locator(".chiffres.deux b").allTextContents(), ["8 h 00", "7 h 00"]);
    await page.locator('text="1 h 00 de sommeil en plus."').waitFor();
    await page.click('text="Terminer l\'expérience"');
    assert.equal((await garde(page)).essai, undefined);

    // Un voyage : un nom, deux dates ; il devient un livre, et l'effacer ne touche pas aux journées.
    await page.click('.segment >> text="Année"');
    const annee = page.locator(".entre h3");
    if ((await annee.textContent()) != jourDans(-10).slice(0, 4)) await page.click('.entre [aria-label="Avant"]');
    await page.click('text="Ajouter un voyage"');
    assert(await volet.locator('.btn:text-is("Enregistrer")').isDisabled());
    await page.fill('[aria-label="Nom du voyage"]', "Norvège");
    await volet.locator("input[type=date]").nth(0).fill(jourDans(-10));
    await volet.locator("input[type=date]").nth(1).fill(jourDans(-12));
    assert(await volet.locator('.btn:text-is("Enregistrer")').isDisabled(), "Un voyage finit avant de commencer");
    await volet.locator("input[type=date]").nth(1).fill(jourDans(-8));
    await volet.locator('.btn:text-is("Enregistrer")').click();
    await page.locator('.voyages button:has-text("3 jours")').waitFor();
    assert((await page.locator(".annee i.parti").count()) > 0);
    await page.click(".voyages button");
    await page.click('text="Ouvrir le carnet"');
    await page.locator('.livre h1:text-is("Norvège")').waitFor();
    await page.locator('.livre >> text="Le fjord au petit matin"').waitFor();
    assert.equal(await page.locator('.livre >> text="La lumière sur le port"').count(), 0);
    await geste();
    await page.click(".voyages button");
    await volet.locator('text="Supprimer"').click();
    await volet.locator('text="Confirmer la suppression"').click();
    assert.deepEqual((await garde(page)).voyages, []);
    assert.equal(Object.keys((await garde(page)).d).length, 31);

    // Les graines : plusieurs sortes, chacune avec ses étapes. Une vieille graine sans sorte est un film.
    await plusTard(j => (j.graines = [{ id: "v", x: "Un phare", e: 1 }]));
    await page.click(".start");
    await page.click('[aria-label="Raconte"]');
    await page.click('[aria-label="Mes graines"]');
    await volet.locator('.chip:text-is("Personnel")').click();
    await volet.locator('.chip:text-is("Cinéma")').click();
    await page.click('text="C\'est parti"');
    await volet.locator('.sortes .chip:text-is("Personnel")').click();
    await page.fill('[aria-label="Une nouvelle idée"]', "Apprendre un solo");
    await page.click('text="Semer"');
    assert.deepEqual(await volet.locator(".graine small").allTextContents(), ["Personnel", "Cinéma"]);
    await page.click(".graine > button >> nth=0");
    await volet.locator('.graine .chip:text-is("Aboutie")').click();
    await volet.locator('.graine .chip:text-is("Cinéma")').click();
    await volet.locator('.graine .chip.on:text-is("Tournée")').waitFor();
    assert.deepEqual(
      [(await garde(page)).sortes, (await garde(page)).graines.map(g => [g.k, g.e])],
      [
        ["film", "perso"],
        [
          ["film", 2],
          [undefined, 1],
        ],
      ],
    );
    // Retour depuis le choix ramène aux graines ; encore une fois, il ferme.
    await page.click('text="Changer ce que je fais pousser"');
    await geste();
    await volet.locator('[aria-label="Une nouvelle idée"]').waitFor();
    await geste();
    await volet.waitFor({ state: "detached" });

    // La découverte : rien avant la moitié des habitudes, puis une pastille, avec un point tant qu'elle n'est pas lue.
    await plusTard(j => {
      j.hab.push(
        { id: "l", nom: "Lire", ico: "lecture", fois: 3 },
        { id: "m", nom: "Marcher", ico: "marche", fois: 7 },
      );
      j.hd[jourDans(0)] = {};
      delete j.dec;
    });
    await page.click(".start");
    const pastille = page.locator(AMPOULE);
    await page.click('.rond-habitude[aria-label="Lire"]');
    // L'ampoule est déjà là pour la phrase du matin, mais sans son point.
    assert.equal(await pastille.locator(".pastille").count(), 0);
    await page.click('.rond-habitude[aria-label="Guitare"]');
    await pastille.locator(".pastille").waitFor();
    await pastille.click();
    await volet.locator('text="Ta découverte du jour"').waitFor();
    // La première se gratte ; au clavier, un appui suffit.
    await volet.locator("canvas").press("Enter");
    await geste();
    await volet.waitFor({ state: "detached" });
    assert.deepEqual([await pastille.count(), await pastille.locator(".pastille").count()], [1, 0]);
    await page.click('.rond-habitude[aria-label="Marcher"]');
    await page.locator(".tout-fait").waitFor();
    assert.equal(await pastille.count(), 1);

    // La capsule : une seule, qu'on ne relit pas ; l'effacer demande le mot.
    await page.click('[aria-label="Raconte"]');
    const zone = '[aria-label="Raconte-moi ta journée"]';
    // La zone grandit avec le texte sans pousser l'orbe, puis défile ; effacer se rattrape d'un appui.
    const mesurer = () =>
      page.evaluate(() => {
        const t = document.querySelector("textarea");
        return { orbe: document.querySelector(".orb").offsetTop, zone: t.offsetHeight, contenu: t.scrollHeight };
      });
    const vide = await mesurer();
    await page.fill(zone, "Une longue journée au bord de l'eau, avec du vent. ".repeat(40));
    const plein = await mesurer();
    assert.equal(plein.orbe, vide.orbe);
    if (await page.evaluate(() => CSS.supports("field-sizing", "content"))) assert(plein.zone > vide.zone * 1.5);
    assert(plein.zone < 320 && plein.contenu > plein.zone, "La zone devrait défiler");
    await page.fill(zone, "À garder");
    await page.click('[aria-label="Effacer tout le texte"]');
    assert.equal(await page.inputValue(zone), "");
    await page.click('[aria-label="Remettre le texte"]');
    assert.equal(await page.inputValue(zone), "À garder");
    await page.fill(zone, "Le film sera tourné");
    await page.click('text="Sceller"');
    await volet.locator('.chip:text-is("6 mois")').click();
    await geste();
    await volet.waitFor({ state: "detached" });
    assert.equal((await garde(page)).capsule, undefined);
    await page.click('text="Sceller"');
    await volet.locator('.btn:text-is("Sceller")').click();
    assert.equal(await page.inputValue(zone), "");
    assert.equal(await page.locator('text="Sceller"').count(), 0);
    await page.fill('[aria-label="Chercher dans ton carnet"]', "tourné");
    assert.equal(await page.locator(".jour-trouve").count(), 0);
    await page.fill('[aria-label="Chercher dans ton carnet"]', "");
    await reglage("Données");
    assert(!(await page.locator("main").textContent()).includes("Le film sera"));
    const mot = '[aria-label="Écris « nisshin » pour confirmer"]';
    await page.click('text="Effacer la capsule"');
    await page.fill(mot, "nishin");
    assert(await volet.locator(".danger").isDisabled());
    await geste();
    await volet.waitFor({ state: "detached" });
    assert((await garde(page)).capsule);
    // Le jour venu : à l'accueil, puis parmi les récits.
    await plusTard(j => Object.assign(j.capsule, { le: "2026-06-30", ouvre: jourDans(0) }));
    await page.click('text="Ta capsule temporelle s\'ouvre"');
    await volet.locator('text="Le film sera tourné"').waitFor();
    await geste();
    await volet.waitFor({ state: "detached" });
    await page.click('text="Ta capsule temporelle s\'ouvre"');
    await page.click('text="Ranger dans mon journal"');
    let j = await garde(page);
    assert.equal(j.capsule, undefined);
    assert.match(j.told[jourDans(0)][0].x, /30 juin 2026 : Le film sera tourné/);

    // Une copie restaurée garde tout, et écarte ce qui est de travers.
    await page.click(".start");
    await prendreLaPhoto(page);
    const bonne = {
      ...{ d: { [jourDans(0)]: { men: { Joie: true } } }, name: "Alix", mode: "light", mur: "t" },
      ...{ sem: { "2026-12-28": "Oui", x: "Non" }, capsule: { x: "Chut", le: "2026-12-30", ouvre: "2099-01-01" } },
      essai: { h: "g", m: "som", debut: "pas une date", n: 21 },
      voyages: [
        { id: "a", nom: "Japon", du: "2027-05-03", au: "2027-05-17" },
        { id: "b", nom: "À l'envers", du: "2027-05-17", au: "2027-05-03" },
      ],
    };
    await page.evaluate(b => window.copie("lu", JSON.stringify(b)), bonne);
    await reglage("Données");
    await page.click('summary:has-text("Google Drive")');
    await page.click('text="Remplacer par la sauvegarde"');
    j = await garde(page);
    assert.deepEqual(
      [j.sem, j.capsule.x, j.essai, j.voyages.map(v => v.nom)],
      [{ "2026-12-28": "Oui" }, "Chut", undefined, ["Japon"]],
    );

    // Repartir de zéro : Drive d'abord lâché, tant que le journal est plein ; les goûts restent.
    const base = () =>
      page.evaluate(
        () =>
          new Promise(bien => {
            const o = indexedDB.open("nisshin2", 1);
            o.onupgradeneeded = () => o.result.createObjectStore("rayon");
            o.onsuccess = () => {
              const d = o.result.transaction("rayon").objectStore("rayon").count();
              d.onsuccess = () => (o.result.close(), bien(d.result));
            };
          }),
      );
    assert((await base()) > 0);
    await page.click('text="Tout effacer…"');
    assert(await volet.locator(".danger").isDisabled());
    await page.fill(mot, " Nisshin ");
    await Promise.all([page.waitForEvent("load"), volet.locator(".danger").click()]);
    await page.locator(".start").waitFor();
    j = await garde(page);
    assert.deepEqual(
      [j.d, j.name, j.mode, j.mur, j.capsule, j.voyages],
      [{}, "Alix", "light", "t", undefined, undefined],
    );
    assert.equal(await page.evaluate(() => localStorage["essai.oubliee"]), "1");
    assert.equal(await base(), 0);
    // Tout, réglages compris : la page de bienvenue, et rien de l'ancienne version.
    await page.click(".start");
    await reglage("Données");
    await page.click('text="Tout effacer…"');
    await volet.locator('.chip:text-is("Tout, réglages compris")').click();
    await page.fill(mot, "nisshin");
    await Promise.all([page.waitForEvent("load"), volet.locator(".danger").click()]);
    await page.locator('text="Bienvenue sur Nisshin"').waitFor();
    j = await page.evaluate(() => JSON.parse(localStorage["nisshin2.journal"] ?? '{"d":{}}'));
    assert.deepEqual([j.d, j.name || "", j.mode], [{}, "", undefined]);
    await page.context().close();
  }

  /** La phrase du matin, la découverte à retourner ou à gratter, et l'onglet Planner avec son interrupteur. */
  async function planner() {
    const jour = "2027-01-03";
    const depart = {
      ...journal,
      hab: [{ id: "a", nom: "Lire", ico: "lecture", fois: 5 }],
      hd: { "2027-01-02": { a: 1 }, [jour]: { a: 1 } },
      dec: { "2027-01-01": "2", "2027-01-02": "3", [jour]: "1" },
    };
    const page = await ouvrir({ phrase: true, timezoneId: "Europe/Paris", serviceWorkers: "block" }, depart);
    const rouvrir = async () => {
      await page.reload();
      await page.click("text=Juste essayer");
    };
    const horloge = async quand => {
      await page.clock.setFixedTime(new Date(quand + "T09:00:00+01:00"));
      await rouvrir();
    };
    const geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    const plan = async () => (await garde(page)).plan ?? {};
    const partie = async nom => {
      await page.click('nav [aria-label="Planner"]');
      await page.click(`.planner .tile:has-text("${nom}")`);
      await page.locator(`h1:text-is("${nom}")`).waitFor();
    };
    await page.emulateMedia({ reducedMotion: "reduce" });
    await horloge(jour);

    // L'adage s'écrit, l'app attend derrière, puis il s'en va seul. Le même revient à chaque ouverture.
    await page.click(".start");
    await page.locator(".phrase .pinceau").nth(1).waitFor();
    assert.equal(await page.evaluate(() => document.getElementById("racine").inert), true);
    const dit = await page.locator(".phrase b").innerText();
    await page.locator(".phrase").waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.getElementById("racine").inert), false);
    await rouvrir();
    await page.click(".start");
    assert.equal(await page.locator(".phrase b").innerText(), dit);
    await page.click(".phrase");
    await page.locator(".phrase").waitFor({ state: "detached" });
    // Réglée sur une fois par jour, elle se tait ensuite.
    await page.evaluate(() => (localStorage["nisshin2.phraseRare"] = "1"));
    await rouvrir();
    await page.click(".start");
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".phrase").count(), 0);
    // Relu sous l'ampoule, réécrit sur demande, et Retour le passe sans quitter la page.
    await page.click(AMPOULE);
    assert.equal(await page.locator(".phrase-relue p").innerText(), dit);
    await page.click("text=La revoir s'écrire");
    await page.locator(".phrase").waitFor();
    await geste();
    await page.locator(".phrase").waitFor({ state: "detached" });
    await page.locator(".tile").first().waitFor();

    // Une carte ordinaire se retourne ; le point rouge ne part qu'alors, et la fois d'après le texte est là.
    await page.locator(AMPOULE + " .pastille").waitFor();
    await page.click(AMPOULE);
    await page.click("button.carte-du-jour");
    await page.locator("button.carte-du-jour.retournee").waitFor();
    await geste();
    assert.equal(await page.locator(AMPOULE + " .pastille").count(), 0);
    await page.click(AMPOULE);
    await page.locator(".decouverte-connue").waitFor();
    await geste();

    // Un objectif, ses étapes, et trois au plus.
    await partie("Objectifs");
    await page.click('text="Un nouvel objectif"');
    const fiche = page.locator('[role="dialog"]');
    await fiche.locator("input").first().fill("Finir mon solo");
    await fiche.locator("textarea").fill("Le début\n\nLa fin");
    await fiche.locator('text="Enregistrer"').click();
    await page.click(".objectif");
    await page.click('.etape:has-text("Le début")');
    await page.fill('[aria-label="Une étape de plus"]', "Le jouer");
    await page.click('text="Ajouter"');
    // Corriger garde ce qui était coché.
    await page.click('text="Modifier"');
    await fiche.locator("textarea").fill("Le début\nLe pont\nLa fin");
    await fiche.locator('text="Enregistrer"').click();
    assert.deepEqual((await plan()).obj[0].etapes, [
      { x: "Le début", ok: true, le: jour },
      { x: "Le pont" },
      { x: "La fin" },
    ]);
    await geste();
    for (const nom of ["Deux", "Trois"]) {
      await page.click('text="Un nouvel objectif"');
      await fiche.locator("input").first().fill(nom);
      await fiche.locator('text="Enregistrer"').click();
    }
    await page.locator("text=Trois au plus").waitFor();
    await page.locator(".objectif").last().click();
    await page.click('text="Mettre en pause"');
    assert.equal(await page.locator(".objectif").count(), 2);
    await geste();
    await page.locator(".planner .tile").first().waitFor();

    // La roue : notée au début, fermée au milieu, rouverte le 28, puis comparée.
    await partie("Roue de la vie");
    await page.locator('[aria-label="Amour"]').fill("3");
    await page.click("text=Garder, et fermer jusqu'au 28");
    await page.locator(".fermee").waitFor();
    await horloge("2027-01-15");
    await page.click(".start");
    await page.click(".phrase");
    await partie("Roue de la vie");
    assert.equal(await page.locator('input[type="range"]').count(), 0);
    await horloge("2027-01-28");
    await page.click(".start");
    await page.click(".phrase");
    await partie("Roue de la vie");
    await page.locator('[aria-label="Amour"]').fill("6");
    await page.click('text="Voir ce qui a bougé"');
    assert.match(await page.locator(".lignes > div").first().innerText(), /Amour\s+3 → 6\s+\+3/);
    assert.deepEqual((await plan()).roue["2027-01"].a, [5, 5, 5, 5, 3, 5, 5, 5]);

    // La carte : toucher un pays, le chercher, agrandir sans sortir des bords.
    await partie("Mes pays");
    // Une carte par pays : flèches, recherche, bulles. Le dernier choisi se montre, et son contour tient dans son cadre.
    const montre = async nom => assert.equal(await page.locator(".pays h2").innerText(), nom);
    await montre("Japon");
    assert.equal(await page.locator(".curiosite").count(), 4);
    await page.click('[aria-label="Pays précédent"]');
    await montre("Suède");
    await page.click('[aria-label="Choisir mes pays"]');
    await page.fill('[aria-label="Chercher un pays"]', "bres");
    await page.click('.chip:text-is("Brésil")');
    await montre("Brésil");
    await page.locator("text=Rien d'écrit sur ce pays").waitFor();
    await page.click('.chip:text-is("Suède")');
    assert.deepEqual((await plan()).suivis, ["392", "578", "352", "ECO", "076"]);
    // « Surprends-moi » : un article qui parle du pays, en français, jamais un footballeur ; puis Wikipédia qui fait attendre.
    await page.route("**/en.wikipedia.org/w/api.php**", r =>
      r.fulfill({
        json: {
          query: {
            pages: [
              {
                title: "Saci",
                description: "Character in Brazilian folklore",
                langlinks: [{ title: "Saci (folklore)" }],
              },
              {
                title: "Someone",
                description: "Brazilian footballer (born 1990)",
                langlinks: [{ title: "Quelqu'un" }],
              },
              { title: "Troll", description: "Being in Nordic folklore", langlinks: [{ title: "Troll" }] },
              { title: "Without", description: "Brazilian legend" },
            ],
          },
        },
      }),
    );
    let demande = "";
    await page.route("**/fr.wikipedia.org/w/api.php**", r => {
      demande = new URL(r.request().url()).searchParams.get("titles");
      return r.fulfill({
        json: { query: { pages: [{ extract: "Le Saci est un petit personnage farceur ".repeat(3) }] } },
      });
    });
    await page.click('text="Surprends-moi"');
    await page.locator('.surprise h3:text-is("Saci")').waitFor();
    assert.equal(demande, "Saci (folklore)");
    // Déjà vu : il ne revient pas.
    await page.click('text="Surprends-moi encore"');
    await page.locator("text=Rien de surprenant cette fois").waitFor();
    await page.unroute("**/en.wikipedia.org/w/api.php**");
    await page.route("**/en.wikipedia.org/w/api.php**", r => r.fulfill({ status: 429 }));
    await page.click('[aria-label="Pays précédent"]');
    assert.equal(await page.locator(".surprise").count(), 0);
    await page.click('text="Surprends-moi"');
    await page.locator("text=Wikipédia demande une petite pause").waitFor();
    await page.click('[aria-label="Pays suivant"]');
    // L'avion ouvre la carte, l'app s'en souvient, et Retour revient aux pays, puis au Planner.
    await page.click('[aria-label="Mes voyages et la carte"]');
    await page.locator(".cadre-du-monde path").first().waitFor();
    await geste();
    await montre("Japon");
    await geste();
    await page.locator(".planner .tile").first().waitFor();
    await partie("Mes pays");
    await page.click('[aria-label="Mes voyages et la carte"]');
    // Toucher un pays l'ouvre : ses régions, ses villes, et Retour ramène à la carte.
    await page.locator('path[data-pays="076"]').click();
    await page.click('.un-pays .chip:text-is("J\'en rêve")');
    assert.equal((await plan()).pays["076"], "r");
    await geste();
    await page.fill('[aria-label="Chercher un pays"]', "norv");
    await page.locator('.monde + .panel .chip:text-is("Norvège")').first().click();
    await page.locator('.ville text:text-is("Oslo")').waitFor();
    // Une région visitée compte pour le pays.
    for (let i = 0; i < 2; i++) await page.click('.panel .chip:text-is("Nordland")');
    assert.equal((await plan()).pays["578"], "v");
    assert.deepEqual(Object.values((await plan()).regions), ["v"]);
    await page.locator('path[data-marque="v"]').first().waitFor();
    await geste();
    for (let i = 0; i < 3; i++) await page.click('[aria-label="Agrandir"]');
    const cadre = await page.locator(".cadre-du-monde").boundingBox(),
      france = await page.locator('path[data-pays="250"]').boundingBox();
    assert(france.x + france.width > cadre.x && france.x < cadre.x + cadre.width, "L'Europe n'est pas dans le cadre");
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(cadre.x + 20, cadre.y + 20);
      await page.mouse.down();
      await page.mouse.move(cadre.x + 250, cadre.y + 150, { steps: 4 });
      await page.mouse.up();
    }
    // Glisser déplace la carte, et n'a coché aucun pays.
    assert.deepEqual((await plan()).pays, { "076": "r", 578: "v" });

    // Mon affirmation peut prendre la place de l'adage.
    await partie("Mes affirmations");
    await page.fill('[aria-label="Une nouvelle affirmation"]', "J'apprends à finir");
    await page.click('text="Ajouter"');
    // La sienne en tête, toutes les autres dessous.
    await page.locator(".affirmations > div").first().getByText("J'apprends à finir").waitFor();
    assert((await page.locator(".affirmations > div").count()) > 20);
    await page.click('[aria-label="Filtrer"]');
    await page.click('.chip:text-is("Calme")');
    assert.equal(await page.locator(".lignes > div").count(), 6);
    // Chacune a son adage, au pinceau.
    assert.equal(await page.locator(".calligraphie").count(), 6);
    // Écrire la sienne suffit : elle prend la place de l'adage. Une faute se signale, et se corrige ou se garde.
    await page.fill('[aria-label="Une nouvelle affirmation"]', "Je suis aller au bout, zblorf");
    await page.click('text="Ajouter"');
    assert.match(await page.locator(".relecture").innerText(), /«\sJe suis allé\s»[^]*«\szblorf\s»/);
    await page.click('text="Corriger"');
    assert.equal(await page.inputValue('[aria-label="Une nouvelle affirmation"]'), "Je suis allé au bout, zblorf");
    await page.fill('[aria-label="Une nouvelle affirmation"]', "");
    await page.click('.chip:text-is("À moi")');
    // Son japonais, à la main : de vrais signes, coupés en deux et peints au pinceau.
    await page.click('text="Modifier"');
    await fiche.locator("input").nth(1).fill("bonjour");
    assert.equal(await fiche.locator('text="Enregistrer"').isDisabled(), true);
    await fiche.locator("input").nth(1).fill("最後までやり遂げる。");
    await fiche.locator('text="Enregistrer"').click();
    await page.locator(".affirmations .calligraphie svg").first().waitFor();
    assert.deepEqual((await plan()).ja, { "J'apprends à finir": "最後まで/やり遂げる" });
    await horloge("2027-01-29");
    await page.click(".start");
    assert.equal(await page.locator(".phrase b").innerText(), "J'apprends à finir");
    assert.equal(await page.locator(".phrase canvas").count(), 2);
    await geste();
    await page.locator(".phrase").waitFor({ state: "detached" });
    // Revenir à l'adage, puis choisir une affirmation de l'app : l'ampoule suit aussitôt, sans rouvrir.
    const ampoule = async () => {
      await page.locator("nav button").first().click();
      await page.click(AMPOULE);
      const dit = await page.locator(".phrase-relue p").innerText();
      await geste();
      return dit;
    };
    assert.equal(await ampoule(), "J'apprends à finir");
    await partie("Mes affirmations");
    await page.click('text="Un adage japonais"');
    const adage = await ampoule();
    assert.notEqual(adage, "J'apprends à finir");
    assert.equal(await ampoule(), adage);
    await partie("Mes affirmations");
    await page.click('text="Mon affirmation"');
    assert.equal(await ampoule(), "J'apprends à finir");
    await partie("Mes affirmations");
    await page.click('.lignes button:has-text("Je laisse demain à demain.")');
    assert.equal(await ampoule(), "Je laisse demain à demain.");
    await partie("Mes affirmations");
    await page.click('.lignes button:has-text("J\'apprends à finir")');

    // Le ciel : des valeurs connues, à l'heure d'été de l'époque.
    await partie("Ciel et nombres");
    await page.fill('input[type="date"]', "1995-05-28");
    // Sans l'heure : pas d'ascendant, et la Lune hésite si elle a changé de signe ce jour-là.
    assert.equal(await page.locator(".astre").count(), 7);
    await page.locator("text=Ajoute ton heure et ta ville").waitFor();
    await page.fill('input[type="time"]', "15:30");
    await page.route("**/geocoding-api.open-meteo.com/**", r =>
      r.fulfill({
        json: {
          results: [
            { name: "Montpellier", country: "France", latitude: 43.61, longitude: 3.877, timezone: "Europe/Paris" },
          ],
        },
      }),
    );
    await page.fill('[aria-label="Nom de la ville"]', "montp");
    await page.click('text="Chercher"');
    await page.click('text="Montpellier, France"');
    assert.deepEqual((await plan()).ne, {
      ...{ j: "1995-05-28", h: "15:30", v: "Montpellier", la: 43.61, lo: 3.88, f: "Europe/Paris" },
    });
    const lire = async astre => {
      await page.locator(`.astre[aria-label^="${astre},"]`).click();
      return page.locator(".natale .lecture b").innerText();
    };
    // Gémeaux, Taureau, Balance, puis les planètes de ce jour-là, relevées dans une éphéméride.
    for (const [astre, signe] of [
      ["Soleil", "Gémeaux"],
      ["Lune", "Taureau"],
      ["Ascendant", "Balance"],
      ["Mercure", "Gémeaux"],
      ["Vénus", "Taureau"],
      ["Mars", "Vierge"],
      ["Jupiter", "Sagittaire"],
      ["Saturne", "Poissons"],
    ])
      assert.equal(await lire(astre), `${astre} en ${signe}`);
    // Les flèches suivent l'ordre du cercle et bouclent ; aucune bulle n'en touche une autre.
    const ronds = await page
      .locator(".astre .rond")
      .evaluateAll(l => l.map(c => [+c.getAttribute("cx"), +c.getAttribute("cy")]));
    ronds.forEach(([x, y], i) =>
      ronds.slice(i + 1).forEach(([a, b]) => assert(Math.hypot(x - a, y - b) > 33, "Deux astres se touchent")),
    );
    for (let i = 0; i < 8; i++) await page.click('[aria-label="Astre suivant"]');
    assert.equal(await page.locator(".natale .lecture b").innerText(), "Saturne en Poissons");
    await page.click('.elements button:has-text("Feu")');
    assert.match(await page.locator(".explication").innerText(), /^Feu, /);
    assert.equal(await page.locator(".savoir-plus").count(), 5);
    assert.equal(await page.locator(".nombres button").first().innerText(), "3\nChemin de vie");
    assert.match(await page.locator(".animal").innerText(), /Sanglier de bois/);
    assert.equal(await page.locator(".nombres button").count(), 6);

    // Le budget : à la main, puis un relevé de banque à l'ancienne, sans compter deux fois.
    await partie("Budget");
    const curseur = nom => page.locator(`[aria-label="${nom}"][type="range"]`);
    // D'abord répartir : un curseur, puis un montant exact, ce que j'ai, et une charge fixe.
    await curseur("Objectif : Courses").fill("300");
    await page.click('[aria-label="Régler mes enveloppes"]');
    await fiche.locator('[aria-label="Montant par mois"]').nth(1).fill("100,50");
    await fiche.locator('text="Enregistrer"').click();
    await page.click('text="Je répartis"');
    await page.click(".haut-du-budget .ligne-du-total");
    await page.fill('[aria-label="Le montant exact"]', "1500");
    await page.click('text="+ Une charge fixe"');
    await fiche.locator("input").first().fill("Musique");
    await fiche.locator("input").nth(1).fill("9,99");
    await fiche.locator("input").nth(2).fill("5");
    await fiche.locator('text="Enregistrer"').click();
    await page.locator(".haut-du-budget >> text=/1.090.€ à répartir/").waitFor();
    // Puis dépenser : une ligne précise, et le reste à la louche. Le curseur ne passe pas sous ce qui est précis.
    await page.click('text="Je dépense"');
    await page.click('text="Noter une dépense ou une rentrée"');
    await fiche.locator("input").first().fill("12,40");
    await fiche.locator('text="Noter"').click();
    await page.locator(".haut-du-budget >> text=/1.478.€/").waitFor();
    await curseur("Dépensé : Courses").fill("100");
    assert.deepEqual(
      (await plan()).ops.map(o => [o.n, !!o.l]),
      [
        [12.4, false],
        [87.6, true],
      ],
    );
    await curseur("Dépensé : Courses").fill("0");
    assert.equal((await plan()).ops.length, 1);
    await curseur("Dépensé : Courses").fill("50");
    assert.equal(await page.locator('[aria-label="Mois suivant"]').isDisabled(), true);
    const releve = [
      "Compte courant;n° 123",
      "",
      "Date opération;Libellé;Débit;Crédit",
      "28/01/2027;CB CARREFOUR;-12,40;",
      '27/01/2027;"CB MARCHÉ; HALLES";122,10;',
      "26/01/2027;CB BRASSERIE;31;",
      "25/01/2027;VIREMENT SALAIRE;;1 500,00",
      "06/01/2027;PRLV MUSIQUE;9,99;",
    ].join("\r\n");
    await page.click('[aria-label="Mon relevé de banque"]');
    await page.setInputFiles('[aria-label="Choisir mon relevé"]', {
      name: "releve.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(releve, "latin1"),
    });
    // Ce qui a été lu, puis la vérification : tout est reconnu, et deux lignes étaient déjà là.
    assert.match(
      (await page.locator(".releve-lu").innerText()).replace(/\s+/g, " "),
      /trouvées 5 .*budget 2.*seules 3 À ranger 0/,
    );
    const avantLui = await plan();
    await page.click('.wide:text-is("Vérifier")');
    const verifie = async () =>
      (await page.locator(".lignes > button").allInnerTexts()).map(t =>
        // Safari finit ses textes par un retour à la ligne.
        t.replace(/\s+/g, " ").trim(),
      );
    assert.deepEqual(await verifie(), [
      "Courses 1 opération 122,10 €",
      "Sorties 1 opération 31 €",
      "Argent reçu 1 opération + 1 500 €",
    ]);
    await page.click('text="Valider"');
    // Le relevé précise la louche et ce que j'avais annoncé : rien ne compte deux fois, et le mois d'après repart comme avant.
    const { ops, avoirs } = await plan();
    assert.deepEqual(avoirs, { "2027-01": 0, "2027-02": 1500 });
    assert.deepEqual(
      ops.map(o => [o.j, o.x, o.n, o.c, !!o.g]),
      [
        ["2027-01-29", "Courses", 12.4, "Courses", false],
        ["2027-01-27", "CB MARCHÉ; HALLES", 122.1, "Courses", false],
        ["2027-01-26", "CB BRASSERIE", 31, "Sorties", false],
        ["2027-01-25", "VIREMENT SALAIRE", 1500, "", true],
      ],
    );
    // 1 500 moins la charge fixe, dépensé 165,50 : 11 %. Toucher une part filtre la liste.
    assert.equal(await page.locator(".camembert .titre").textContent(), "11 %");
    const montants = () => page.locator(".lignes .montant").allInnerTexts();
    assert.equal((await montants()).length, 4);
    await page.locator('.camembert [aria-label="Courses"]').dispatchEvent("click");
    assert.equal((await montants()).length, 2);
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('.chip:text-is("Montant")');
    assert.match((await montants())[0], /^122,10/);
    await page.click('[aria-label="Du plus grand"]');
    assert.match((await montants())[0], /^12,40/);
    await page.click('.panel .chip:text-is("Courses")');
    // Le mois d'après garde la charge ; l'enlever ne touche pas au passé.
    await horloge("2027-02-10");
    await page.click(".start");
    await page.click(".phrase");
    await partie("Budget");
    assert.equal((await montants()).length, 0);
    await page.click(".charges .ligne-du-total");
    await page.click('.charges button:has-text("Musique")');
    await fiche.locator('text="Enlever"').click();
    assert.equal((await plan()).fixes[0].fin, "2027-01");
    assert.equal(await page.locator(".charges .montant").count(), 0);
    await curseur("Dépensé : Sorties").fill("20");
    await page.click('[aria-label="Mois précédent"]');
    await page.locator('.charges:has-text("Musique")').waitFor();
    await page.click('[aria-label="Mon relevé de banque"]');
    await page.setInputFiles('[aria-label="Choisir mon relevé"]', {
      name: "non.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("coucou"),
    });
    await page.locator("text=Je ne reconnais pas ce fichier").waitFor();
    // Retirer le premier relevé rend le budget comme il était, à la louche et « Ce que j'ai » compris.
    const garder = p => [p.ops.map(o => [o.j, o.x, o.n, o.c]).sort(), p.avoirs["2027-01"]];
    await fiche.locator('[aria-label="Retirer : Janvier 2027"]').click();
    await fiche.locator('text="Oui, retirer"').click();
    const rendu = await plan();
    assert.deepEqual(rendu.releves, []);
    assert.deepEqual(
      garder({ ...rendu, ops: rendu.ops.filter(o => o.c != "Sorties").map(o => ({ ...o, j: "2027-01-29" })) }),
      garder({ ...avantLui, ops: avantLui.ops.map(o => ({ ...o, j: "2027-01-29" })) }),
    );
    // Un relevé plus long : les libellés d'un commerçant se réunissent, et se rangent à plusieurs.
    const long = [
      "Date;Libellé;Montant",
      "02/01/2027;CB BIDULE MACHIN 0201 CARTE 1234;-10,00",
      "05/01/2027;PAIEMENT CB 0501 BIDULE MACHIN;-20,50",
      "06/01/2027;CB TRUCMUCHE 88;-7,00",
      "07/01/2027;CB VINCI AUTOROUTES 0701;-4,10",
      "08/01/2027;CB VINCI AUTOROUTES 0801;-5,90",
      "09/01/2027;VIR INST ZOZO;-200,00",
      "09/01/2027;VIR ZOZO RECU;200,00",
      "10/01/2027;CB PERDU;-1,00",
    ].join("\n");
    const entrer = async () => {
      await page.setInputFiles('[aria-label="Choisir mon relevé"]', {
        name: "long.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(long),
      });
      await page.locator(".releve-lu").waitFor();
    };
    await entrer();
    await page.click('.wide:text-is("Ranger")');
    const cocher = nom => page.locator(`.a-cocher > div:has-text("${nom}") [role="checkbox"]`).first();
    assert.equal(await page.locator(".a-cocher > div").count(), 4);
    assert.match((await cocher("Bidule Machin").innerText()).replace(/\s+/g, " "), /2 fois 30,50 €/);
    await page.fill('[aria-label="Chercher un nom ou un montant"]', "20,5");
    assert.equal(await page.locator(".a-cocher > div").count(), 1);
    await page.fill('[aria-label="Chercher un nom ou un montant"]', "");
    await page.click('.trier-le-releve >> text="Montant"');
    assert.match(await page.locator(".a-cocher > div").first().innerText(), /Zozo/);
    await cocher("Bidule").click();
    await cocher("Trucmuche").click();
    assert.match(await page.locator(".actions-du-releve p").innerText(), /3 opérations\s+37,50/);
    await page.click('.actions-du-releve >> text="Catégorie"');
    await fiche.locator('.categories button:has-text("Achats perso")').click();
    await fiche.locator('text="Ranger ici"').click();
    // Rangées, elles restent en bas de la colonne, cochées ; une erreur se reprend d'un toucher.
    const traitee = nom => page.locator(`.a-cocher > .traitee:has-text("${nom}")`);
    assert.match(
      (await traitee("Bidule").innerText()).replace(/\s+/g, " "),
      /✓ Bidule Machin Achats perso · à la main 30,50 €/,
    );
    await traitee("Trucmuche").click();
    await fiche.locator('.categories button:has-text("Cadeaux")').click();
    await fiche.locator('text="Ranger ici"').click();
    assert.match(await traitee("Trucmuche").innerText(), /Cadeaux/);
    await page.click('.chip:has-text("Rangées")');
    assert.equal(await page.locator(".a-cocher > .traitee").count(), 3);
    await traitee("Trucmuche").click();
    await fiche.locator('.categories button:has-text("Achats perso")').click();
    await fiche.locator('text="Ranger ici"').click();
    await page.click('.chip:has-text("À ranger")');
    await cocher("Perdu").click();
    await page.click('.actions-du-releve >> text="Ignorer"');
    // Un virement entre ses comptes, dans les deux sens.
    await page.click('.chip:text-is("Tout")');
    await page.fill('[aria-label="Chercher un nom ou un montant"]', "zozo");
    await page.click('text="Tout cocher"');
    await page.click('.actions-du-releve >> text="Catégorie"');
    await fiche.locator('.categories button:has-text("Entre mes comptes")').click();
    await fiche.locator('text="Ranger ici"').click();
    await page.click('.actions-du-releve >> text="Vérifier"');
    assert.deepEqual(await verifie(), [
      "Achats perso 3 opérations 37,50 €",
      "Péage 2 opérations 10 €",
      "Entre mes comptes 2 opérations non compté",
    ]);
    // Retour remonte d'une étape, sans rien perdre.
    await geste();
    await page.locator(".a-cocher").waitFor();
    await page.click('.actions-du-releve >> text="Vérifier"');
    await page.click('text="Valider"');
    const p2 = await plan();
    assert.deepEqual(p2.regles, { bidule: "Achats perso", trucmuche: "Achats perso", zozo: "Entre mes comptes" });
    assert.equal(p2.ops.filter(o => o.de == p2.releves[0].id).length, 5);
    assert.deepEqual(
      p2.env
        .slice(-2)
        .map(e => [e.nom, e.max])
        .sort(),
      [
        ["Achats perso", 0],
        ["Péage", 0],
      ],
    );
    // Retiré puis remis : tout se range seul.
    await page.click('[aria-label="Mon relevé de banque"]');
    await fiche.locator('[aria-label="Retirer : Janvier 2027"]').click();
    await fiche.locator('text="Oui, retirer"').click();
    await entrer();
    assert.match(
      (await page.locator(".releve-lu").innerText()).replace(/\s+/g, " "),
      /seules 7 À ranger 1, chez 1 commerçant/,
    );
    await geste();
    await page.click('[aria-label="Mon relevé de banque"]');
    await geste();
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });

    // Une copie rendue garde tout le Planner.
    const complet = await garde(page);
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    if (!(await page.locator('text="J\'ai déjà une sauvegarde"').isVisible()))
      await page.locator("summary").first().click();
    const [choix] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.click('text="J\'ai déjà une sauvegarde"'),
    ]);
    await choix.setFiles({
      name: "copie.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...complet, plan: { ...complet.plan, pirate: 1, sans: [3] } })),
    });
    await page.click("text=Remplacer par");
    await page.waitForFunction(() => JSON.parse(localStorage["nisshin2.journal"]).plan?.sans?.length === 0);
    assert.deepEqual((await garde(page)).plan, { ...complet.plan, sans: [] });

    // Un seul bouton coupe l'onglet ; l'adage, lui, revient à la place de l'affirmation, et rien n'est perdu.
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Contenu")');
    await page.click('[role="switch"]:has-text("Afficher le Planner")');
    assert.equal(await page.locator("nav button").count(), 5);
    assert.deepEqual((await garde(page)).plan, { ...complet.plan, sans: [] });
    await horloge("2027-02-11");
    await page.click(".start");
    await page.locator(".phrase .pinceau").first().waitFor();
    await page.click(".phrase");

    // La toute première découverte se gratte.
    await page.evaluate(() => {
      const j = JSON.parse(localStorage["nisshin2.journal"]);
      j.dec = { "2027-02-12": "4" };
      localStorage["nisshin2.journal"] = JSON.stringify(j);
    });
    await horloge("2027-02-12");
    await page.click(".start");
    await page.click(".phrase");
    await page.click(AMPOULE);
    const feuille = await page.locator(".carte-du-jour canvas").boundingBox();
    await page.mouse.move(feuille.x + 5, feuille.y + 5);
    await page.mouse.down();
    for (let y = 10; y < feuille.height; y += 28) {
      await page.mouse.move(feuille.x + 5, feuille.y + y, { steps: 2 });
      await page.mouse.move(feuille.x + feuille.width - 5, feuille.y + y, { steps: 4 });
    }
    assert.equal(await page.locator("canvas.grattee").count(), 0);
    await page.mouse.up();
    await page.locator("canvas.grattee").waitFor({ state: "attached" });
    await page.context().close();
  }

  /** Le bouton Retour remonte le chemin pas à pas, jusqu'à l'accueil ; et une page qui plante laisse le reste de l'app debout. */
  async function retours() {
    // Une bibliothèque abîmée : assez pour faire planter sa page, et elle seule.
    const depart = { ...journal, hab: [{ id: "a", nom: "Lire", ico: "lecture", fois: 5 }], lib: { abimee: true } };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart);
    const geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    const titre = nom => page.locator(`h1:text-is("${nom}")`).waitFor();
    const accueil = page.locator(".start");
    // De l'accueil aux réglages, et retour à l'accueil.
    await page.click('text="Choisir ma ville"');
    await titre("Réglages");
    await geste();
    await accueil.waitFor();
    // Rien à remonter : c'est là, et seulement là, qu'Android quitte l'app.
    assert.equal(await page.locator("#back").count(), 0);
    // Tuiles, calendrier, tuiles d'un jour, tuile ouverte : quatre pas, quatre retours.
    await accueil.click();
    await page.click('[aria-label="Calendrier"]');
    await titre("Calendrier");
    await page.click('text="Remplir ou corriger cette journée"');
    await page.locator(".tile").nth(2).click();
    await titre("Mental");
    // Une tuile voisine n'est pas un pas de plus.
    await page.click('[aria-label="Après"]');
    await titre("Relations et sorties");
    await geste();
    await page.locator(".tile").first().waitFor();
    await geste();
    await titre("Calendrier");
    await geste();
    await page.locator(".tile").first().waitFor();
    await geste();
    await accueil.waitFor();
    // L'app tuée d'un coup : la mémoire de la page a perdu la dernière saisie, le filet la rend au démarrage.
    const memoire = () => page.evaluate(() => ({ ...localStorage })),
      avant = await memoire();
    await accueil.click();
    await page.locator(".tile").nth(2).click();
    await page.locator('.chip:text-is("Joie")').first().click();
    const apres = (await garde(page)).d;
    assert.match(JSON.stringify(apres), /Joie/);
    await page.waitForTimeout(1_200);
    await page.evaluate(m => {
      localStorage.clear();
      Object.assign(localStorage, m);
    }, avant);
    await page.reload();
    await page.click("text=Juste essayer");
    await page.waitForFunction(() => /Joie/.test(localStorage["nisshin2.journal"]));
    assert.deepEqual((await garde(page)).d, apres);
    // Une bibliothèque abîmée s'ouvre quand même, réparée.
    await accueil.click();
    await page.click('[aria-label="Bibliothèque"]');
    await titre("Bibliothèque");
    assert.equal(await page.locator(".secours").count(), 0);
    await page.context().close();
    // La page qui plante, et que rien ne répare : un message prend sa place, le menu reste.
    const lib = [{ type: "Livre", title: "Dune", status: "Terminé", log: {} }],
      cassee = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, lib });
    await cassee.evaluate(() => {
      const vrai = Array.prototype.flatMap;
      Array.prototype.flatMap = function (...x) {
        if (/genres/.test(x[0])) throw new Error("essai");
        return vrai.apply(this, x);
      };
    });
    await cassee.click(".start");
    await cassee.click('[aria-label="Bibliothèque"]');
    await cassee.locator('[role="alert"]').waitFor();
    await cassee.click('[aria-label="Réglages"]');
    await cassee.locator('h1:text-is("Réglages")').waitFor();
    await cassee.click('[aria-label="Bibliothèque"]');
    await cassee.locator('[role="alert"]').waitFor();
    await cassee.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    await cassee.locator(".tile").first().waitFor();
    // Ces erreurs-là étaient voulues.
    erreurs.length = 0;
    await cassee.context().close();
  }

  /** Le « OK » au-dessus du clavier d'Android ne touche rien de ce qui est derrière lui, et la touche OK note une dépense. */
  async function clavier() {
    const depart = { ...journal, plan: { env: [{ nom: "Courses", max: 300 }] } };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
      };
    });
    await page.click(".start");
    await page.click('[aria-label="Planner"]');
    await page.click('.tile:has-text("Mes pays")');
    await page.click('[aria-label="Choisir mes pays"]');
    await page.tap('[aria-label="Chercher un pays"]');
    const ok = page.locator(".clavier-fini");
    await ok.waitFor();
    // Le clavier s'ouvre : la barre du bas lui laisse la place, et le champ reste visible.
    const { width: large, height: haut } = page.viewportSize();
    await page.setViewportSize({ width: large, height: haut - 300 });
    await page.locator("nav").waitFor({ state: "hidden" });
    const { x, y, width, height } = await ok.boundingBox();
    await page.evaluate(
      ([x, y, l, h]) => {
        const piege = document.createElement("button");
        piege.style.cssText = `position:fixed;z-index:7;left:${x}px;top:${y}px;width:${l}px;height:${h}px`;
        piege.onclick = () => (window.pris = true);
        document.body.append(piege);
      },
      [x, y, width, height],
    );
    await page.touchscreen.tap(x + width / 2, y + height / 2);
    await ok.waitFor({ state: "detached" });
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.pris), undefined);
    await page.setViewportSize({ width: large, height: haut });
    await page.locator("nav").waitFor();
    // Une dépense : montant, OK du clavier, c'est noté.
    await page.click("#back");
    await page.click('.tile:has-text("Budget")');
    await page.click('text="Noter une dépense ou une rentrée"');
    await page.locator('[role="dialog"] input').first().fill("25");
    await page.keyboard.press("Enter");
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    assert.deepEqual(
      (await garde(page)).plan.ops.map(o => [o.x, o.n]),
      [["Courses", 25]],
    );
    await page.context().close();
  }

  /** Jeux et animés, journée en deux temps, argent partagé avec le budget, questions cachées, atlas, film, widgets, écran et repas. */
  async function nouveautes() {
    const jours = Array.from({ length: 80 }, (_, k) => new Date(Date.UTC(2026, 11, 31 - k)).toISOString().slice(0, 10)),
      [jour] = jours;
    const depart = {
      ...journal,
      d: Object.fromEntries(
        jours.map((d, k) => [
          d,
          {
            men: { Émotions: ["Joie"] },
            ...(k % 9 == 1 && { som: { "Description du rêve": "La mer, et un train." } }),
          },
        ]),
      ),
      lib: [
        { type: "Série", title: "Death Note", status: "Terminé", log: {} },
        { type: "Série", title: "Dark", status: "Terminé", log: {} },
      ],
      sortes: ["serie", "perso"],
      graines: [{ id: "g", x: "Un phare", k: "serie" }],
      plan: { env: [{ nom: "Courses", max: 300 }], avoirs: { "2026-12": 1000 } },
      wid: [{ id: "w", forme: "large", dans: ["heure", "adage"], fond: "encre" }],
    };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        ecranEtat: () => "ok",
        ecranLire: () => setTimeout(() => window.ecran(JSON.stringify({ [window.jourDEssai]: 125 }))),
        ouvrirSesReglages() {},
        santeEtat: () => "ok",
        santeRepas: () => true,
        santeLire: () =>
          setTimeout(() => window.sante(JSON.stringify({ repas: { [window.jourDEssai]: { kcal: 1850, fer: 11 } } }))),
        widgetMiens: x => (window.miens = JSON.parse(x)),
        widgetPoserMien: (id, forme) => ((window.pose = [id, forme]), true),
      };
      window.jourDEssai = "2026-12-31";
    });
    await page.clock.setFixedTime(new Date(jour + "T10:00:00"));
    await page.reload();
    const geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click()),
      tuile = async nom => {
        await page.click('nav [aria-label="Accueil"]');
        await page.click(`.tile:has-text("${nom}")`);
      };
    await page.click(".start");

    // Un animé rangé parmi les séries passe dans son rayon ; les jeux ont le leur.
    await page.click('[aria-label="Bibliothèque"]');
    await page.click('.rayons >> text="Animés"');
    await page.locator('.vu:has-text("Death Note")').waitFor();
    await page.click('.rayons >> text="Jeux vidéo"');
    await remplir(page, "Choisir parmi");
    await page.click('.chip:text-is("Journey")');
    await page.click('text="Valider"');
    assert.deepEqual(
      (await garde(page)).lib.map(o => o.type),
      ["Animé", "Série", "Jeu"],
    );

    // Matin et après-midi : la réponse du jour réunit les deux, et la courbe montre les deux points.
    await tuile("Mental");
    await page.click('text="Séparer matin et après-midi"');
    await page.locator('.moitie >> nth=1 >> text="Stress"').click();
    const jd = async () => (await garde(page)).d[jour];
    assert.deepEqual((await jd()).men.Émotions, ["Joie", "Stress"]);
    assert.deepEqual((await garde(page)).demi[jour]["men|Émotions"], [["Joie"], ["Stress"]]);
    await page.click('[aria-label="Courbe"]');
    await page.locator('.readout b:text-is("10 → 0")').waitFor();
    await tuile("Mental");
    await page.click('text="Une seule réponse pour la journée"');
    assert.deepEqual((await garde(page)).demi, {});
    assert.deepEqual((await jd()).men.Émotions, ["Joie", "Stress"]);

    // L'argent : noté dans Finances, il est au budget ; une ligne du budget revient dans Finances. Retour ramène à la tuile.
    await tuile("Plus");
    await page.fill('[aria-label="Dépense (€)"]', "30");
    assert.deepEqual(
      (await garde(page)).plan.ops.map(o => [o.n, o.c]),
      [[30, ""]],
    );
    await page.click('[aria-label="Ouvrir mon budget"]');
    await page.click('text="Noter une dépense ou une rentrée"');
    const fiche = page.locator('[role="dialog"]');
    await fiche.locator("input").first().fill("12,50");
    await fiche.locator('text="Noter"').click();
    assert.equal((await jd()).fin["Dépense (€)"], 42.5);
    await page.click(".charges .ligne-du-total");
    await page.click('text="+ Une charge fixe"');
    await page.click('.charges-connues >> text="Loyer"');
    assert.equal(await fiche.locator(".question input").inputValue(), "Loyer");
    await geste();
    await geste();
    assert.equal(await page.locator('[aria-label="Dépense (€)"]').inputValue(), "42.5");

    // Ce que l'appli de repas et Android envoient remplit les cases, sans rien cocher.
    await page.evaluate(() => window.revenir());
    await page.waitForFunction(
      j => JSON.parse(localStorage["nisshin2.journal"]).d[j].ali?.["Calories (kcal)"] == 1850,
      jour,
    );
    assert.equal((await jd()).tec, undefined);
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Moi")');
    await page.click('summary:has-text("Temps d\'écran")');
    await page.click('[role="switch"]:has-text("Remplir mon temps")');
    await page.waitForFunction(j => JSON.parse(localStorage["nisshin2.journal"]).d[j].tec?.Smartphone == 125, jour);

    // Un widget composé : une semaine d'images, l'heure laissée à Android, et il se pose.
    await page.waitForFunction(() => window.miens?.length == 1);
    assert.deepEqual(await page.evaluate(() => [window.miens[0].heure, Object.keys(window.miens[0].images).length]), [
      "gauche",
      7,
    ]);
    await page.click('summary:has-text("Mes widgets")');
    await page.locator(".apercu-du-widget canvas").waitFor();
    await page.click('.chip:text-is("Rond")');
    assert.deepEqual((await garde(page)).wid[0].dans, ["heure"]);
    // Le micro est là d'office, et se coupe.
    await page.waitForFunction(() => window.miens[0].micro === true);
    await page.click('[role="switch"]:has-text("Le micro")');
    await page.waitForFunction(() => window.miens[0].micro === false);
    assert.equal((await garde(page)).wid[0].micro, "non");
    await page.click('text="Poser sur mon écran"');
    assert.deepEqual(await page.evaluate(() => window.pose), ["w", "rond"]);
    // Un écran d'accueil qui dit non tout en ouvrant sa fenêtre : rien à reprocher. Sans fenêtre, on explique.
    const refuser = fenetre =>
      page.evaluate(fenetre => {
        window.Telephone.widgetPoserMien = () => (
          fenetre && setTimeout(() => dispatchEvent(new Event("blur")), 200),
          false
        );
      }, fenetre);
    await refuser(true);
    await page.click('text="Poser sur mon écran"');
    await page.waitForTimeout(2300);
    assert.equal(await page.locator("text=Rien n'est apparu").count(), 0);
    await refuser(false);
    await page.click('text="Poser sur mon écran"');
    await page.locator("text=Rien n'est apparu").waitFor();

    // Les questions jamais remplies se cachent, et reviennent.
    await page.click('.onglet:has-text("Contenu")');
    await page.click('[role="switch"]:has-text("Cacher les questions")');
    await tuile("Mental");
    await page.locator("text=/\\d+ questions jamais remplies/").waitFor();
    assert.equal(await page.locator('.lab:has-text("Anxiété")').count(), 0);
    await page.locator('.lab:has-text("Émotions")').waitFor();

    // L'atlas : deux motifs, reliés ; en cacher un le retire. Retour ramène à la tuile.
    await tuile("Sommeil et rêves");
    await page.click('[aria-label="Atlas des rêves"]');
    assert.equal(await page.locator(".motif").count(), 2);
    assert.equal(await page.locator(".atlas svg > path").count(), 1);
    await page.click('.motif:has-text("le train")');
    await page.click('text="Ce n\'est pas un motif"');
    assert.equal(await page.locator(".motif").count(), 1);
    await geste();
    await page.locator('h1:has-text("Sommeil")').waitFor();

    // Le film : rien sans photos ; avec, il se propose à l'accueil et se joue.
    assert.equal(await page.locator('.fete:has-text("film")').count(), 0);
    await page.evaluate(
      async jours => {
        const toile = document.createElement("canvas");
        toile.width = toile.height = 60;
        toile.getContext("2d").fillRect(0, 0, 60, 60);
        const image = toile.toDataURL("image/jpeg"),
          [{ name }] = await indexedDB.databases(),
          db = await new Promise(r => (indexedDB.open(name).onsuccess = e => r(e.target.result))),
          t = db.transaction(db.objectStoreNames[0], "readwrite");
        for (const j of jours) t.objectStore(db.objectStoreNames[0]).put(image, "photo:" + j);
        await new Promise(r => (t.oncomplete = r));
        db.close();
      },
      jours.slice(15, 40),
    );
    await page.reload();
    await page.click('.fete:has-text("Ton film est prêt")');
    await page.locator('.ecran-du-film button:text-is("Regarder"):enabled').waitFor();
    await page.click('.chip:text-is("Horizontal")');
    assert.equal(await page.locator(".ecran-du-film canvas").getAttribute("width"), "1280");
    if (MOTEUR == "chromium") {
      await page.locator('.ecran-du-film button:text-is("Regarder"):enabled').click();
      await page.locator('text="Arrêter"').waitFor();
      // Retour arrête le film, sans quitter la page.
      await geste();
      await page.locator('text="Regarder"').waitFor();
    }
    // Tout survit à une copie rendue.
    const complet = await garde(page);
    assert(complet.wid && complet.reves && complet.plan.ops.length == 2);
    await page.context().close();
  }

  /** Les panneaux se parlent : loisirs et bibliothèque, avancées et objectifs. Mot de l'année, portrait de goûts, export, couleur des widgets. */
  async function liaisons() {
    const jour = "2026-12-31",
      oeuvre = (type, title, reste) => ({ type, title, status: "Terminé", log: {}, ...reste });
    const depart = {
      ...journal,
      people: [{ name: "Léa", rel: "Amis" }],
      hab: Array.from({ length: 5 }, (_, i) => ({ id: "h" + i, nom: "Habitude " + i, ico: "lecture", fois: 7 })),
      hd: { [jour]: Object.fromEntries(Array.from({ length: 5 }, (_, i) => ["h" + i, 1])) },
      dec: { [jour]: "1" },
      d: { "2026-06-02": { bil: { "Meilleur moment": "J'ai enfin fini ce montage" } }, "2026-12-30": {} },
      annees: { 2026: { x: "Finir" } },
      lib: [
        { type: "Série", title: "Dark", status: "En cours", log: { "2026-12-30": "Continué" } },
        ...Array.from({ length: 9 }, (_, i) => oeuvre("Film", "Film " + i, { an: String(1970 + i * 6), note: 4 })),
      ],
      plan: { obj: [{ id: "o", nom: "Exposer", etapes: [{ x: "Trier" }], log: { "2026-12-30": "Vu une salle" } }] },
      wid: [{ id: "w", forme: "carre", dans: ["lune"], fond: "encre" }],
    };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        widgetMiens: x => (window.miens = JSON.parse(x)),
        widgetPoserMien: () => true,
        exporter: (nom, contenu) => (window.emporte = [nom, contenu]),
      };
    });
    await page.clock.setFixedTime(new Date(jour + "T21:00:00"));
    await page.reload();
    const fiche = page.locator('[role="dialog"]'),
      geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click()),
      tuile = async nom => {
        await page.click('nav [aria-label="Accueil"]');
        await page.click(`.tile:has-text("${nom}")`);
      };

    // Le mot de l'an passé revient avec ce qu'on en a écrit ; rangé, l'accueil propose le suivant, qui se cache.
    await page.click('.fete:has-text("Ton mot de 2026 revient")');
    await fiche.locator("text=J'ai enfin fini ce montage").waitFor();
    await geste();
    await fiche.waitFor({ state: "detached" });
    await page.click('.fete:has-text("Ton mot de 2026")');
    await fiche.locator('text="Le ranger"').click();
    await page.click('.fete:has-text("Un mot pour 2027")');
    await fiche.locator('text="Oser"').click();
    await fiche.locator("text=Le cacher jusqu'en décembre").click();
    assert.deepEqual((await garde(page)).annees, { 2026: { x: "Finir", vu: true }, 2027: { x: "Oser" } });
    assert.equal(await page.locator('.fete:has-text("mot")').count(), 0);

    // Cinq habitudes : l'appareil photo et l'ampoule ne touchent aucun rond.
    await page.click(".start");
    await page.click(".tout-fait");
    const boites = async q => page.locator(q).evaluateAll(l => l.map(e => e.getBoundingClientRect().toJSON())),
      ronds = await boites(".mes-habitudes .rond-habitude");
    for (const b of await boites(".coin > *"))
      for (const o of ronds)
        assert(
          b.right <= o.left || o.right <= b.left || b.bottom + 2 <= o.top || o.bottom <= b.top,
          "Un bouton du coin touche un rond",
        );

    // Un dessin jamais touché se signale sur sa tuile, puis se tait.
    await page.locator('.tile:has-text("Sommeil") .a-decouvrir').waitFor();
    await tuile("Sommeil");
    await page.click('.invite[aria-label="Atlas des rêves"]');
    await page.click('nav [aria-label="Accueil"]');
    assert.equal(await page.locator('.tile:has-text("Sommeil") .a-decouvrir').count(), 0);

    // Loisirs : on cherche, on remplit, on valide ; il n'en reste qu'une ligne. La série en cours s'offre.
    await tuile("Découvertes");
    const fichee = page.locator(".row > .oeuvre-du-jour"),
      ligne = nom => page.locator(`.ligne-rangee:has-text("${nom}")`);
    await page.click('.chip:text-is("Série")');
    await page.click('.oeuvre-cherchee .chip:text-is("Dark")');
    assert.equal(await page.locator(".oeuvre-cherchee").count(), 0);
    await fichee.locator('.chip:text-is("Terminé")').click();
    await fichee.locator('text="Valider"').click();
    await fichee.waitFor({ state: "detached" });
    await ligne("Dark").waitFor();
    await page.click('.chip:text-is("Film")');
    await page.fill('[aria-label="Quel film ?"]', "Stalker");
    await page.click('.oeuvre-cherchee >> text="Ajouter"');
    await fichee.locator('text="Stalker"').waitFor();
    await fichee.locator("textarea").fill("La zone, sous la pluie");
    assert.equal(await page.locator(".dur input").count(), 0);
    // Une autre réponse range la fiche toute seule, au même endroit.
    await page.click('.chip:text-is("Loisir")');
    await ligne("Stalker").waitFor();
    assert.equal(await page.locator(".dur input").count(), 2);
    await page.locator(".dur input").first().fill("2");
    await fichee.locator('text="Valider"').click();
    await ligne("2 h 00").waitFor();
    const lib = async () => (await garde(page)).lib;
    let toutes = await lib();
    assert.deepEqual(
      toutes.slice(0, 2).map(o => [o.title, o.status, o.log[jour], o.avis]),
      [
        ["Stalker", "Terminé", "Terminé", "La zone, sous la pluie"],
        ["Dark", "Terminé", "Terminé", undefined],
      ],
    );
    // Un titre ajouté par erreur repart sans laisser de trace, et la recherche revient. Une réponse déjà remplie ne s'éteint pas.
    await page.click('.chip:text-is("Film")');
    await page.fill('[aria-label="Quel film ?"]', "Erreur");
    await page.keyboard.press("Enter");
    assert.equal((await lib()).length, 12);
    await fichee.locator('text="Supprimer"').click();
    assert.equal((await lib()).length, 11);
    await page.locator('[aria-label="Quel film ?"]').waitFor();
    await page.click('.chip:text-is("Film")');
    assert((await garde(page)).d[jour].loi.Écrans.includes("Film"));
    // Ouverte pour rien, puis refermée : elle s'éteint.
    await page.click('.chip:text-is("Animé")');
    await page.click('.chip:text-is("Animé")');
    assert(!(await garde(page)).d[jour].loi.Écrans.includes("Animé"));

    // Sa date : aujourd'hui, puis une année seule, un mois, un jour ; et la bibliothèque trie dessus.
    await ligne("Stalker").click();
    await fichee.locator('text="aujourd\'hui"').click();
    const dater = async (nom, x) => page.fill(`[aria-label="Date, ${nom}"]`, x);
    await dater("Jour", "");
    await dater("Mois", "");
    await dater("Année", "2019");
    assert.equal((await lib())[0].quand, "2019");
    await dater("Mois", "3");
    await dater("Jour", "31");
    assert.equal((await lib())[0].quand, "2019-03-31");
    await fichee.locator("b").click();
    await fichee.locator('text="le 31 mars 2019"').waitFor();
    await page.click('[aria-label="Bibliothèque"]');
    await page.click('.rayons >> text="Films"');
    await page.click('.vu:has-text("Film 3")');
    await fiche.locator('text="Ajouter la date"').click();
    await dater("Année", "2021");
    await fiche.locator('.chip:text-is("Cinéma")').click();
    await fiche.locator('.chip:text-is("Léa")').click();
    await fiche.locator('text="Fermer"').click();
    const vieux = (await lib()).find(o => o.title == "Film 3");
    assert.deepEqual([vieux.quand, Object.values(vieux.vu)[0]], ["2021", { ou: "Cinéma", avec: ["Léa"] }]);
    assert(!(await garde(page)).meet?.[jour]?.length, "Un vieux film a rempli les relations du jour");
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('.chip:text-is("Date de visionnage")');
    assert.deepEqual((await page.locator(".vu > span:not(.affiche)").allInnerTexts()).slice(0, 2), [
      "Film 3",
      "Stalker",
    ]);
    await page.locator('.vu:has-text("Film 3") >> text="vu 2021"').waitFor();
    await page.click('.chip:text-is("Ajout")');

    // Relations : les détails de l'interaction d'abord, « avec qui » ensuite, avec les personnes du Cercle.
    await tuile("Relations et sorties");
    await page.click('.chip:text-is("Rencontre")');
    await page.click('.oeuvre-du-jour .chip:text-is("Quelques heures")');
    await page.click('.oeuvre-du-jour .chip:text-is("Léa")');
    await page.click('.oeuvre-du-jour >> text="Valider"');
    await page.locator('.ligne-rangee:has-text("Léa"):has-text("Quelques heures")').waitFor();

    // Avancer sur un objectif du Planner : la veille se rappelle, l'étape se coche des deux côtés.
    await tuile("Plus");
    await page.locator('.row:has(> .lab:has-text("Avancée sur un objectif")) >> .chip:text-is("Oui")').click();
    await page.click('.kids .chip:text-is("Exposer")');
    await page.locator("text=Vu une salle").waitFor();
    await page.click('.oeuvre-du-jour .etape:has-text("Trier")');
    await page.fill('[aria-label="Ce que j\'ai fait, et la suite"]', "Trié vingt images");
    const [o] = (await garde(page)).plan.obj;
    assert.deepEqual([o.log[jour], o.etapes], ["Trié vingt images", [{ x: "Trier", ok: true, le: jour }]]);
    await page.click('text="Ouvrir mes objectifs"');
    await page.click(".objectif");
    await page.locator('.lignes:has-text("Trié vingt images"):has-text("Vu une salle")').waitFor();
    await geste();
    await geste();
    await page.locator('h1:text-is("Plus")').waitFor();

    // Le portrait : onze œuvres, une affiche peinte.
    await page.click('[aria-label="Bibliothèque"]');
    await page.click('[aria-label="Hall of Fame"]');
    await page.click('[aria-label="Mon portrait de goûts"]');
    await page.locator(".epoques > div").first().waitFor();
    await page.waitForFunction(() => {
      const c = document.querySelector(".affiche-de-gouts canvas");
      return c?.getContext("2d").getImageData(10, 10, 1, 1).data[0] == 233;
    });
    await geste();

    // Un widget à ma couleur : clair, il s'écrit en foncé.
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Moi")');
    await page.click('summary:has-text("Mes widgets")');
    await page.click('.chip:text-is("Ma couleur")');
    await page.locator('[aria-label="Clarté"]').fill("88");
    await page.waitForFunction(() => window.miens?.[0].encre == "#14110e");

    // L'export : lisible, et sans les prénoms ni l'argent si on ne les a pas demandés.
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Export en texte")');
    await page.click('text="Créer le fichier"');
    const [nom, texte] = await page.evaluate(() => window.emporte);
    assert.equal(nom, "nisshin-2026-12-31.txt");
    for (const mot of ["Jeudi 31 décembre 2026", "Stalker", "La zone, sous la pluie", "J'ai enfin fini ce montage"])
      assert(texte.includes(mot), mot);
    assert(!texte.includes("Léa"), "Un prénom est parti dans l'export");
    await page.click('.chip:text-is("Tableur")');
    await page.click('text="Créer le fichier"');
    assert.match((await page.evaluate(() => window.emporte))[1], /^\ufeff"Date";"Thème"/);
    await page.context().close();
  }

  /** Ce qu'on tape sans le valider ; un champ par réponse ; avec qui l'on a vu un film ; et ce qui se coupe dans les réglages. */
  async function suites() {
    const jour = "2026-12-31",
      gens = Array.from({ length: 12 }, (_, i) => ({ name: "Ami " + i, rel: "Amis" }));
    const depart = {
      ...journal,
      people: [...gens, { name: "Léa", rel: "Famille proche" }],
      meet: { "2026-12-30": [{ name: "Léa" }], "2026-12-29": [{ name: "Léa" }, { name: "Ami 11" }] },
      d: { "2026-12-30": { bil: { "Note de la journée": 7 } } },
      w: { "2026-10": 71, "2026-12": 70 },
      lib: [],
    };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"ok","evenements":[{"titre":"Dentiste","debut":1,"fin":2,"jour":true}]}',
        agendaDu: () => '{"etat":"ok","evenements":[]}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        ouvrirSesReglages: () => (window.fiche = true),
        santeEtat: () => "ok",
        santeRepas: () => true,
        santeLire: () =>
          setTimeout(() =>
            window.sante(JSON.stringify({ pas: {}, repas: { "2026-12-31": { kcal: window.kcal ?? 1850 } } })),
          ),
      };
    });
    await page.clock.setFixedTime(new Date(jour + "T21:00:00"));
    await page.reload();
    const lib = async () => (await garde(page)).lib,
      tuile = async nom => {
        await page.click('nav [aria-label="Accueil"]');
        await page.click(`.tile:has-text("${nom}")`);
      };

    // Un lecteur d'écran lirait deux fois un bouton qui porte aussi une bulle d'aide.
    assert.equal(await page.locator("button[aria-label][title], label[title]").count(), 0);
    // L'agenda se coupe : il quitte l'accueil, et le dit.
    await page.locator("text=Dentiste").waitFor();
    await page.click(".start");
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Moi")');
    await page.click('summary:has-text("Google Agenda")');
    await page.click('[role="switch"]:has-text("Utiliser mon agenda")');
    await page.locator('summary:has-text("Google Agenda"):has-text("Non connecté")').waitFor();
    await page.click("text=Retirer aussi l'autorisation d'Android");
    assert(await page.evaluate(() => window.fiche));

    // Les repas aussi : ce qui arrive ensuite ne s'écrit plus.
    await page.click('summary:has-text("Montre et santé")');
    const calories = async () => (await garde(page)).d[jour]?.ali?.["Calories (kcal)"];
    await page.locator("text=Dernier repas reçu").waitFor();
    assert.equal(await calories(), 1850);
    await page.click('[role="switch"]:has-text("Remplir mes repas")');
    await page.evaluate(() => {
      window.kcal = 2400;
      window.dispatchEvent(new Event("focus"));
      window.sante('{"repas":{"2026-12-31":{"kcal":2400}}}');
    });
    assert.equal(await calories(), 1850);
    await page.click('[role="switch"]:has-text("Remplir mes repas")');
    await page.waitForFunction(
      () => JSON.parse(localStorage["nisshin2.journal"]).d["2026-12-31"].ali["Calories (kcal)"] == 2400,
    );

    // Un livre et une BD : deux champs. Ce qui est tapé dans l'un n'empêche pas l'autre, et rien ne se perd en changeant de tuile.
    await tuile("Découvertes");
    const ecrire = async (reponse, question, titre) => {
      await page.click(`.chip:text-is("${reponse}")`);
      await page.fill(`[aria-label="${question}"]`, titre);
    };
    await ecrire("Livre", "Quel livre ?", "Dune");
    await ecrire("BD", "Quelle BD ?", "Blacksad");
    await ecrire("Nouvel artiste", "Quel artiste", "Alcest");
    await ecrire("Nouvel album", "Quel nouvel album ?", "Kodama");
    await ecrire("Film", "Quel film ?", "Stalker");
    assert.equal(await page.locator(".oeuvre-cherchee").count(), 1);
    await page.click('[aria-label="Après"]');
    await page.waitForFunction(() => JSON.parse(localStorage["nisshin2.journal"]).lib.length == 4);
    assert.deepEqual((await lib()).map(o => [o.type, o.title, o.k]).sort(), [
      ["Album", "Kodama", "Nouvel album"],
      ["Film", "Stalker", "Film"],
      ["Livre", "Blacksad", "BD"],
      ["Livre", "Dune", "Livre"],
    ]);
    assert.equal((await garde(page)).d[jour].loi["Quel artiste"], "Alcest");
    await page.click('[aria-label="Avant"]');
    assert.equal(await page.locator(".ligne-rangee").count(), 5);
    // Décocher la réponse, c'est renoncer à ce qu'on tapait.
    await ecrire("Album intégral", "Quel album en entier ?", "Erreur");
    await page.click('.chip:text-is("Album intégral")');
    assert.equal((await lib()).length, 4);

    // La bulle touchée ne fuit pas sous le doigt quand une fiche se referme au-dessus.
    await page.click('.ligne-rangee:has-text("Stalker")');
    const livre = page.locator('.chip:text-is("Livre")');
    await livre.scrollIntoViewIfNeeded();
    const hauteur = (await livre.boundingBox()).y;
    await livre.click();
    await page.waitForTimeout(200);
    assert(Math.abs((await livre.boundingBox()).y - hauteur) < 3, "La bulle a bougé");

    // Le doigt glisse sur la barre du bas : le trait suit, la page se nomme, et s'ouvre quand il se lève. Loin de la barre, rien.
    const menu = await page.locator("nav").boundingBox(),
      bouton = async nom => {
        const b = await page.locator(`nav [aria-label="${nom}"]`).boundingBox();
        return [b.x + b.width / 2, b.y + b.height / 2];
      },
      [depuisX, y] = await bouton("Accueil"),
      [cercleX] = await bouton("Cercle"),
      [biblioX] = await bouton("Bibliothèque");
    await page.mouse.move(depuisX, y);
    await page.mouse.down();
    await page.mouse.move(cercleX, y, { steps: 6 });
    await page.locator('.nom-du-menu:text-is("Cercle")').waitFor();
    await page.mouse.move(biblioX, y, { steps: 4 });
    await page.mouse.up();
    await page.locator('nav .on[aria-label="Bibliothèque"]').waitFor();
    assert.equal(await page.locator(".nom-du-menu").count(), 0);
    await page.waitForFunction(x => {
      const b = document.querySelector(".trait-du-menu").getBoundingClientRect();
      return Math.abs(b.x + b.width / 2 - x) < 3;
    }, biblioX);
    await page.mouse.down();
    await page.mouse.move(cercleX, y, { steps: 4 });
    await page.mouse.move(cercleX, menu.y - 200, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.equal(await page.locator('nav .on[aria-label="Bibliothèque"]').count(), 1);
    await tuile("Découvertes");

    // Au cinéma, avec Léa : elle compte aussi parmi les personnes vues, et repart avec le film.
    await page.click('.ligne-rangee:has-text("Stalker")');
    const film = page.locator(".row > .oeuvre-du-jour");
    await film.locator('.chip:text-is("Cinéma")').click();
    assert.equal(await film.locator(".personnes .chip").first().innerText(), "Léa");
    await film.locator('.chip:text-is("Léa")').click();
    await film.locator("[aria-label=\"Quelqu'un d'autre\"]").click();
    assert.equal(await film.locator(".personnes .chip").count(), 8);
    await film.locator('[aria-label="Chercher ou ajouter quelqu\'un"]').fill("Noé");
    await film.locator('.chip:has-text("Amis proches")').click();
    assert.deepEqual((await lib()).find(o => o.title == "Stalker").vu[jour], { ou: "Cinéma", avec: ["Léa", "Noé"] });
    assert.deepEqual(
      (await garde(page)).meet[jour].map(v => v.name),
      ["Léa", "Noé"],
    );
    assert.equal((await garde(page)).people.at(-1).rel, "Amis proches");
    await film.locator('.chip:text-is("Noé")').click();
    assert.deepEqual(
      (await garde(page)).meet[jour].map(v => v.name),
      ["Léa"],
    );
    await film.locator('text="Valider"').click();
    await page.locator('.ligne-rangee:has-text("Cinéma, avec Léa")').waitFor();

    // Chaque question a sa teinte ; la première garde celle du panneau.
    const teintes = await page
      .locator(".panel >> nth=0 >> .row > .chips")
      .evaluateAll(l => l.map(e => getComputedStyle(e).getPropertyValue("--c")));
    assert(new Set(teintes).size == teintes.length && teintes.length > 2, teintes.join());

    // Relations : les plus vues d'abord, à leur couleur ; un prénom inconnu laissé là entre dans le Cercle.
    await tuile("Relations et sorties");
    await page.click('.chip:text-is("Appel")');
    await page.click("[aria-label=\"Quelqu'un d'autre\"]");
    const noms = await page.locator(".personnes .chip").allInnerTexts();
    assert.deepEqual([noms[0], noms.includes("Ami 11")], ["Léa", true]);
    await page.fill('[aria-label="Chercher ou ajouter quelqu\'un"]', "Ami 9");
    assert.equal(await page.locator(".personnes .chip").count(), 1);
    await page.fill('[aria-label="Chercher ou ajouter quelqu\'un"]', "Zoé");
    await page.click('[aria-label="Après"]');
    await page.waitForFunction(() => JSON.parse(localStorage["nisshin2.journal"]).people.some(p => p.name == "Zoé"));

    // Le poids se lit en mois.
    await tuile("Santé et sport");
    await page.click('[aria-label="Courbe"]');
    const poids = page.locator('.panel:has(h3:text-is("Poids (kg)"))');
    await poids.locator('.chip:text-is("6 mois")').click();
    await poids.locator('.readout b:text-is("70")').waitFor();
    assert.equal(await poids.locator(".stats").first().locator(".dot").count(), 2);
    assert.equal(await poids.locator(".chips").first().locator('text="14 jours"').count(), 0);
    await page.context().close();
  }

  /** Ce qui arrive plusieurs fois par jour : une fiche, une ligne, et la réponse du jour qui en est la somme. */
  async function fois() {
    const jour = "2026-12-31",
      hier = "2026-12-30";
    const page = await ouvrir(
      { reducedMotion: "reduce", serviceWorkers: "block" },
      {
        ...journal,
        annees: {},
        montre: { [jour]: { Pas: 8431 } },
        d: {
          [hier]: {
            san: { "Médicament pris": "Oui", "Nom, dosage, quantité": "Doliprane 1000", "Heure de prise": "08:00" },
            spo: { "Séance de sport": true, "Type de séance": "Karting", "Durée séance": 45, Intensité: 8 },
          },
          [jour]: {
            spo: { Pas: 8431 },
            soc: { Interactions: ["Rencontre"], "Temps ensemble": "En soirée" },
          },
        },
        meet: { [jour]: [{ name: "Léa" }] },
      },
    );
    await page.clock.setFixedTime(new Date(jour + "T21:00:00"));
    await page.reload();
    await page.click("text=Juste essayer");
    const fiche = page.locator(".oeuvre-du-jour"),
      ligne = x => page.locator(`.ligne-rangee:has-text("${x}")`),
      valider = () => fiche.locator('text="Valider"').click(),
      dit = async theme => (await garde(page)).d[jour][theme],
      tuile = async nom => {
        await page.click('nav [aria-label="Accueil"]');
        await page.click(`.tile:has-text("${nom}")`);
      },
      question = nom => page.locator(`.row:has(> .lab:text-is("${nom}"))`);
    await page.click(".start");

    // Deux médicaments, chacun son heure ; celui d'hier se propose.
    await tuile("Santé et sport");
    const pris = question("Médicament pris");
    await pris.locator('.chip:text-is("Oui")').click();
    await fiche.locator('.deja .chip:text-is("Doliprane 1000")').click();
    await fiche.locator('[aria-label="Heure de prise, heures"]').pressSequentially("0830");
    await valider();
    await ligne("Doliprane 1000").waitFor();
    await page.click('text="+ Un autre médicament"');
    await fiche.locator("textarea").fill("Vitamine D");
    await valider();
    assert.equal(await pris.locator(".ligne-rangee").count(), 2);
    assert.equal((await dit("san"))["Nom, dosage, quantité"], "Doliprane 1000\nVitamine D");
    // « Non » ne contredit pas des fiches ; une fiche ouverte pour rien ne laisse rien.
    await pris.locator('.chip:text-is("Non")').click();
    assert.equal((await dit("san"))["Médicament pris"], "Oui");
    await page.click('text="+ Un autre médicament"');
    await valider();
    assert.equal(await pris.locator(".ligne-rangee").count(), 2);

    // Deux douleurs différentes, à côté d'une réponse qui ne demande rien.
    const etat = question("État physique");
    await etat.locator('.chip:text-is("Fatigué")').click();
    assert.equal(await fiche.count(), 0);
    await etat.locator('.chip:text-is("Douleur")').click();
    await fiche.locator('[aria-label="Localisation"]').fill("Dos");
    await etat.locator('.chip:text-is("Problème de peau")').click();
    await fiche.locator('[aria-label="Localisation"]').fill("Main");
    await valider();
    assert.deepEqual((await dit("san"))["État physique"], ["Fatigué", "Douleur", "Problème de peau"]);
    // Coupée en matin et après-midi, la journée garde ses fiches.
    await page.click('text="Séparer matin et après-midi"');
    await ligne("Dos").waitFor();
    await page.locator(".moitie >> nth=1 >> .chip:text-is('Problème digestif')").click();
    await ligne("Problème digestif").waitFor();
    await page.click('text="Une seule réponse pour la journée"');

    // Deux sports : les durées s'ajoutent, les intensités font une moyenne. Les pas de la montre restent les siens.
    const sport = question("Activités du jour");
    await ligne("8 431 pas").or(page.locator('.ligne-rangee:has-text("de ta montre")')).first().waitFor();
    await sport.locator('.chip:text-is("Séance de sport")').click();
    await fiche.locator('.deja .chip:text-is("Karting")').click();
    await valider();
    await sport.locator('.chip:text-is("Séance de sport")').click();
    await fiche.locator('[aria-label="Type de séance"]').fill("Musculation");
    await fiche.locator('[aria-label="Durée séance, heures"]').fill("1");
    await valider();
    await sport.locator('.chip:text-is("Marche")').click();
    await fiche.locator('[aria-label="Durée marche, minutes"]').fill("20");
    await valider();
    const spo = await dit("spo");
    assert.deepEqual([spo["Durée séance"], spo.Pas, spo.Marche, spo["Durée marche"]], [105, 8431, true, 20]);
    // Se raviser : la ligne se rouvre, se supprime, et la somme suit.
    await ligne("Musculation").click();
    await fiche.locator('text="Supprimer"').click();
    assert.equal((await dit("spo"))["Durée séance"], 45);

    // Logique et échecs ne se mélangent plus.
    await tuile("Mental");
    const cerveau = question("Exercice pour le cerveau");
    for (const [nom, minutes] of [
      ["Logique", "20"],
      ["Échecs", "50"],
    ]) {
      await cerveau.locator(`.chip:text-is("${nom}")`).click();
      await fiche.locator('[aria-label="Durée exercice cérébral, minutes"]').fill(minutes);
    }
    await valider();
    await ligne("20 min").waitFor();
    assert.equal((await dit("men"))["Durée exercice cérébral"], 70);

    // Ce qui était noté avant les fiches devient la première ligne ; l'appel n'y touche pas.
    await tuile("Relations et sorties");
    const liens = question("Interactions");
    await liens.locator('.ligne-rangee:has-text("Léa"):has-text("En soirée")').waitFor();
    await liens.locator('.chip:text-is("Appel")').click();
    await fiche.locator('.personnes .chip:text-is("Paul")').click();
    await valider();
    assert.deepEqual(
      (await garde(page)).meet[jour].map(v => [v.name, v.how]),
      [
        ["Léa", "En vrai"],
        ["Paul", "Appel"],
      ],
    );

    // Deux restaurants le même jour, et un rangement qui dit pourquoi.
    await tuile("Quotidien");
    const repas = question("Repas");
    for (const nom of ["Chez Paul", "Le Bistrot"]) {
      await repas.locator('.chip:text-is("Restaurant")').click();
      await fiche.locator('[aria-label="Quel restaurant"]').fill(nom);
      await valider();
    }
    await repas.locator('.chip:text-is("Livré")').click();
    await valider();
    assert.equal(await repas.locator(".ligne-rangee").count(), 3);
    await tuile("Plus");
    const menage = question("Rangement");
    await menage.locator('.chip:text-is("Important")').click();
    await fiche.locator('[aria-label="Rangé quoi, et pourquoi"]').fill("Le garage, avant de partir");
    await valider();
    await menage.locator('.chip:text-is("Moyen")').click();
    await valider();
    assert.equal(await menage.locator(".ligne-rangee").count(), 1);
    assert.equal((await dit("mai")).Rangement, "Moyen");
    await menage.locator('.chip:text-is("Aucun")').click();
    assert.deepEqual(await dit("mai"), { Rangement: "Aucun" });

    // Deux livres : chacun ses pages.
    await tuile("Découvertes");
    for (const [titre, pages] of [
      ["Dune", "30"],
      ["Solaris", "12"],
    ]) {
      await page.click('.chip:text-is("Livre")');
      await page.fill('[aria-label="Quel livre ?"]', titre);
      await page.keyboard.press("Enter");
      await fiche.locator('[aria-label="Pages"]').fill(pages);
      await valider();
    }
    await page.locator('.ligne-rangee:has-text("Dune"):has-text("30 pages")').waitFor();
    assert.equal((await dit("loi")).Pages, 42);

    // Le calendrier les relit une par une ; une copie les garde ; une zone de texte ne s'élargit pas.
    await page.click('nav [aria-label="Accueil"]');
    await page.click('[aria-label="Calendrier"]');
    await page.click('details:has-text("Alimentation") summary');
    await page.locator('dd:has-text("Le Bistrot")').waitFor();
    const styles = await page.evaluate(() => {
      const z = document.body.appendChild(document.createElement("textarea"));
      return [getComputedStyle(z).resize, getComputedStyle(z).maxWidth];
    });
    assert.deepEqual(styles, ["vertical", "100%"]);
    await page.context().close();
  }

  /** Garder sa voix, l'écouter, la retrouver un mois et un an plus tard, l'emporter ; et une phrase tapée ne s'écrit qu'à la pause. */
  async function voix() {
    if (MOTEUR != "chromium") return;
    const page = await ouvrir(
      { reducedMotion: "reduce", serviceWorkers: "block", permissions: ["microphone"] },
      { ...journal, d: { "2026-03-10": { bil: { "Note de la journée": 8 } } }, annees: {} },
    );
    const aller = async jour => {
      await page.clock.setFixedTime(new Date(jour + "T21:00:00"));
      await page.reload();
      await page.click("text=Juste essayer");
    };
    await aller("2026-03-10");
    await page.click(".start");
    await page.click('[aria-label="Raconte"]');

    // Une phrase tapée d'un trait : une seule écriture, à la pause ; et rien ne se perd si l'app passe derrière avant.
    await page.evaluate(() => {
      window.ecritures = 0;
      const vraie = Storage.prototype.setItem;
      Storage.prototype.setItem = function (cle, x) {
        if (cle == "nisshin2.journal") window.ecritures++;
        vraie.call(this, cle, x);
      };
    });
    const zone = page.locator(".talk textarea");
    await zone.pressSequentially("Une phrase entière", { delay: 15 });
    assert.equal(await page.evaluate(() => window.ecritures), 0);
    assert.equal((await garde(page)).draft, "Une phrase entière");
    await zone.pressSequentially(" et la suite", { delay: 15 });
    await page.waitForFunction(
      () => JSON.parse(localStorage["nisshin2.journal"]).draft == "Une phrase entière et la suite",
    );
    assert.equal(await page.evaluate(() => window.ecritures), 2);
    await zone.fill("");

    // Le micro s'ouvre, puis se ferme pour de vrai ; on garde.
    await page.click("text=Garder ma voix, sans l'écrire");
    await page.click(".orb");
    await page.locator('text="Je t’écoute…"').waitFor();
    await page.waitForTimeout(1000);
    await page.click(".orb.live");
    await page.locator(".talk .lecteur-de-voix").waitFor();
    // Un micro coupé aussitôt ne laisse rien, ou rien de lisible : l'app le dit, et on recommence.
    await page.evaluate(() => {
      const prise = Object.getOwnPropertyDescriptor(MediaRecorder.prototype, "ondataavailable");
      Object.defineProperty(MediaRecorder.prototype, "ondataavailable", {
        ...prise,
        set(fn) {
          prise.set.call(this, e => fn(window.coupe == null ? e : { data: new Blob([window.coupe]) }));
        },
      });
    });
    for (const coupe of ["", "rien de lisible"]) {
      await page.evaluate(x => (window.coupe = x), coupe);
      await page.click(".orb");
      await page.locator('text="Je t’écoute…"').waitFor();
      await page.click(".orb.live");
      await page.locator("text=Rien n'a été enregistré").waitFor();
      assert.equal(await page.locator(".talk .lecteur-de-voix").count(), 0);
      assert.equal(await page.locator('text="Garder"').isDisabled(), true);
    }
    await page.evaluate(() => delete window.coupe);
    await page.click(".orb");
    await page.locator('text="Je t’écoute…"').waitFor();
    // L'horloge est figée, mais pas celle du son.
    await page.waitForTimeout(1500);
    await page.click(".orb.live");
    await page.locator(".talk .lecteur-de-voix").waitFor();
    await page.click('text="Garder"');
    await page.locator(".voix-du-jour .onde i").first().waitFor();
    assert.equal(await page.locator("text=Garder ma voix, sans l'écrire").count(), 0);
    await page.click('.voix-du-jour [aria-label="Écouter"]');
    await page.locator('.voix-du-jour [aria-label="Pause"], .voix-du-jour [aria-label="Écouter"]').waitFor();
    assert.equal(await page.locator("text=Illisible").count(), 0);

    // Un mois plus tard, puis un an, elle revient ; entendue, elle repart. Entre les deux, rien.
    await aller("2026-03-20");
    assert.equal(await page.locator(".voix-revenue").count(), 0);
    await aller("2026-04-11");
    await page.click('.voix-revenue:has-text("Il y a un mois, tu disais")');
    await page.locator('[role="dialog"][aria-label="Mardi 10 mars 2026"]').waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    assert.equal(await page.locator(".voix-revenue").count(), 0);
    await aller("2027-03-12");
    await page.click('.voix-revenue:has-text("Il y a un an, tu disais")');
    await page.click('text="Lire cette journée"');
    await page.locator('.tete-du-jour h3:text-is("Mardi 10 mars")').waitFor();

    // L'emporter, l'effacer, la reprendre.
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Mes voix")');
    await page.evaluate(() => delete Navigator.prototype.canShare);
    const [fichier] = await Promise.all([
      page.waitForEvent("download"),
      page.click('text="Les mettre dans un fichier"'),
    ]);
    const chemin = await fichier.path();
    await page.click('[aria-label="Raconte"]');
    await page.click("text=Effacer cette voix");
    await page.click("text=Confirmer la suppression");
    await page.locator(".voix-du-jour").waitFor({ state: "detached" });
    await page.click('[aria-label="Réglages"]');
    await page.setInputFiles('[aria-label="Reprendre mes voix"]', {
      name: "voix.json",
      mimeType: "application/json",
      buffer: fs.readFileSync(chemin),
    });
    await page.locator('text="1 voix reprise."').waitFor();
    await page.setInputFiles('[aria-label="Reprendre mes voix"]', {
      name: "autre.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.locator('text="Ce fichier ne contient pas de voix."').waitFor();
    await page.context().close();
  }

  /** Un doigt qui fait défiler la page en passant sur un curseur ne change rien ; et un curseur d'argent se tient par son rond. */
  async function curseurs() {
    if (MOTEUR != "chromium") return;
    const plan = {
      env: [{ nom: "Courses", max: 300 }],
      ops: [{ id: "a", j: "2027-01-03", x: "Marché", n: 32.5, c: "Courses" }],
    };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, d: {}, plan });
    await page.clock.setFixedTime(new Date("2027-01-03T12:00:00"));
    await page.reload();
    await page.click("text=Juste essayer");
    const cdp = await page.context().newCDPSession(page);
    /** Pose le doigt là, le déplace, puis le lève. */
    const glisser = async (x, y, dx, dy) => {
      const envoyer = (type, i) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type == "touchEnd" ? [] : [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }],
        });
      await envoyer("touchStart", 0);
      for (let i = 1; i <= 8; i++) {
        await envoyer("touchMove", i);
        await page.waitForTimeout(16);
      }
      await envoyer("touchEnd");
      await page.waitForTimeout(300);
    };
    await page.click(".start");
    await page.click(".tile >> nth=0");
    const note = page.locator('input[type="range"]').first(),
      n = await note.boundingBox();
    await glisser(n.x + n.width * 0.8, n.y + n.height / 2, 0, -110);
    assert.deepEqual((await garde(page)).d, {});
    await note.scrollIntoViewIfNeeded();
    const m = await note.boundingBox();
    await glisser(m.x + m.width * 0.5, m.y + m.height / 2, 60, 0);
    assert.notDeepEqual((await garde(page)).d, {});

    await page.click('[aria-label="Planner"]');
    await page.click('.tile:has-text("Budget")');
    const rail = page.locator(".curseur-rond"),
      depenses = async () => (await garde(page)).plan.ops.map(o => o.n);
    await rail.scrollIntoViewIfNeeded();
    const c = await rail.boundingBox(),
      place = await rail.evaluate(e => +getComputedStyle(e).getPropertyValue("--fill")),
      x = c.x + 22 + (c.width - 44) * place;
    // À côté du rond : rien. Sur le rond, vers le haut : la page défile. Sans bouger : 32,50 n'est pas arrondi.
    await page.touchscreen.tap(c.x + c.width * 0.8, c.y + 22);
    await glisser(x, c.y + 22, 0, -60);
    await rail.scrollIntoViewIfNeeded();
    const d = await rail.boundingBox();
    await page.touchscreen.tap(x, d.y + 22);
    await page.waitForTimeout(200);
    assert.deepEqual(await depenses(), [32.5]);
    await glisser(x, d.y + 22, 80, 0);
    assert.equal((await depenses()).length, 2);
    await page.context().close();
  }

  /** Le traducteur du téléphone : il arrive une fois téléchargé, puis chaque phrase écrite passe toute seule en japonais. */
  async function japonais() {
    const depart = { ...journal, plan: { mots: ["J'avance"], mot: "J'avance" } };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        traduireVerifier: () => setTimeout(() => window.traducteur("etat", "a-telecharger")),
        traduire: (n, texte, depuis) =>
          setTimeout(() =>
            /raté/.test(texte)
              ? window.traducteur("rate:" + n, "")
              : window.traducteur("reponse:" + n, "私は前に進みます。\n" + depuis + " : " + texte),
          ),
      };
    });
    const ja = async () => (await garde(page)).plan.ja;
    await page.click(".start");
    await page.click('nav [aria-label="Planner"]');
    await page.click('text="Mes affirmations"');
    await page.click('text="Les écrire en japonais"');
    await page.locator("text=Le japonais redit : « fr : J'avance ». Si ce n'est plus").waitFor();
    assert.deepEqual(await ja(), { "J'avance": "私は前に/進みます" });
    // Ses langues sont là : plus rien à demander.
    await page.locator('text="Les écrire en japonais"').waitFor({ state: "detached" });
    const ecrire = async x => {
      await page.fill('[aria-label="Une nouvelle affirmation"]', x);
      await page.click('text="Ajouter"');
    };
    await ecrire("Je crois en moi");
    await page.locator("text=fr : Je crois en moi").waitFor();
    assert.equal((await ja())["Je crois en moi"], "私は前に/進みます");
    await ecrire("C'est raté");
    await page.locator("text=n'a pas réussi à traduire").waitFor();
    // Reprise à la main : le nouveau nom emmène tout, et la supprimer ne laisse rien.
    await page.click('.affirmations > div:has-text("Je crois en moi") >> text="Modifier"');
    const fiche = page.locator('[role="dialog"]');
    await fiche.locator("input").first().fill("Je crois en nous");
    await fiche.locator('text="Traduire à nouveau"').click();
    await fiche.locator("text=fr : Je crois en nous").waitFor();
    await fiche.locator('text="Enregistrer"').click();
    assert.deepEqual(Object.keys(await ja()).sort(), ["J'avance", "Je crois en nous"]);
    await page.click('.affirmations > div:has-text("Je crois en nous") >> text="Modifier"');
    await fiche.locator('text="Supprimer"').click();
    assert.deepEqual(Object.keys(await ja()), ["J'avance"]);
    await page.context().close();
  }

  /** Les notifications ludiques : préparées pour Android, répondues sans lui ouvrir l'app, rangées dans le journal. */
  async function ludique() {
    const jour = new Date().toLocaleDateString("sv"),
      // Une minute après minuit au plus tôt : la question doit être d'aujourd'hui.
      t = Math.max(+new Date(jour + "T00:00:30"), Date.now() - 3_600_000),
      reglage = { actifs: true, combien: 3, de: "10:00", a: "20:00", soir: true },
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        { ...journal, appris: { "2026-12-01": [{ c: "mot:Laconique", r: "Limpide", ok: false }] } },
        new Function(`${FAUX_TELEPHONE}
          Object.assign(window.Telephone, {
            ludique: x => (window.donne = JSON.parse(x)),
            ludiqueReponses: () => localStorage.touchees ?? "[]",
            ludiqueRepondre: (...x) => (window.repondu = x),
            rappels() {}, rappelsPermis: () => true, rappelsAutoriser() {},
          });
          localStorage["nisshin2.ludique"] ??= '${JSON.stringify(reglage)}';
          localStorage["nisshin2.ludiquePlan"] ??= '${JSON.stringify([
            { t: t - 20_000, c: "morceau:Fade to Black|Metallica" },
            { t, c: "peintre:vague" },
          ])}';`),
      ),
      geste = () => page.evaluate(() => [...document.querySelectorAll("#back")].pop().click()),
      appris = async () => (await garde(page)).appris[jour] ?? [];
    await page.locator(".start").waitFor();
    // Ce qui a été raté il y a plus d'une semaine revient d'abord ; les boutons restent courts, et la bonne réponse parmi eux.
    const donne = await page.evaluate(() => window.donne),
      avenir = donne.questions.filter(q => q.t > Date.now());
    assert.ok(avenir.length >= 39 && avenir.length <= 42, "questions à venir : " + avenir.length);
    assert.ok(avenir[0].choix.includes("Laconique") && avenir[0].choix[avenir[0].bonne] == "Laconique");
    assert.equal(donne.soir, "21:00");
    for (const q of donne.questions) {
      assert.ok(q.choix.length > 1 && q.choix.length < 4 && q.choix[q.bonne], JSON.stringify(q));
      assert.ok(q.choix.every(x => x.length <= 18) && new Set(q.choix).size == q.choix.length, JSON.stringify(q));
      const heure = new Date(q.t).getHours();
      if (q.t > Date.now()) assert.ok(heure >= 10 && heure < 20, "à " + heure + " h");
    }
    assert.ok(new Set(avenir.slice(0, 7).map(q => q.titre)).size > 4, "toujours la même sorte");
    // Une réponse touchée sur la notification entre dans le journal à l'ouverture, une seule fois.
    const fondu = donne.questions.find(q => q.texte.includes("Fade to Black"));
    await page.evaluate(x => (localStorage.touchees = JSON.stringify([x])), { t: fondu.t, r: fondu.bonne });
    for (let n = 0; n < 2; n++) {
      await page.reload();
      await page.locator(".start").waitFor();
    }
    assert.deepEqual(await appris(), [{ c: "morceau:Fade to Black|Metallica", r: "Metallica", ok: true }]);
    // Celle qui attend encore se répond dans l'app, et Android retire sa notification.
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await page.click(`[aria-label="Ce que j'ai appris"]`);
    await page.locator('h3:text-is("Qui a peint ce tableau ?")').waitFor();
    await page.click('.chip:not(:text-is("Hokusai")) >> nth=0');
    await page.locator(`h3:text-is("Aujourd'hui · 1 sur 2")`).waitFor();
    assert.equal(await page.evaluate(() => window.repondu[0]), String(t));
    assert.match(await page.locator(".appris >> nth=1").innerText(), /La Grande Vague de Kanagawa, de Hokusai/);
    await page.locator("text=En tout : 1 chose retenue, 2 à revoir").waitFor();
    await geste();
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    // Le jour du calendrier le garde aussi.
    await geste();
    await page.click('[aria-label="Calendrier"]');
    await page.click('summary:has-text("Appris ce jour-là")');
    await page.locator('.appris:has-text("Fade to Black")').waitFor();
    // La notification du soir ouvre la page ; Retour passe par la bibliothèque.
    await page.evaluate(() => window.ouvrirPage("Appris"));
    await page.locator(`h1:text-is("Ce que j'ai appris")`).waitFor();
    await geste();
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    // Coupées : plus rien ne part, et ce qui est appris reste.
    await page.click('nav [aria-label="Réglages"]');
    await page.click('summary:has-text("Notifications ludiques")');
    await page.click('.chip.on:text-is("Un mot")');
    assert.ok(await page.evaluate(() => !window.donne.questions.some(q => q.t > Date.now() && /mot/.test(q.titre))));
    await page.click('[data-nom="Apprendre en passant"]');
    assert.deepEqual(
      await page.evaluate(() => [window.donne.actif, window.donne.questions.filter(q => q.t > Date.now()).length]),
      [false, 0],
    );
    assert.equal((await appris()).length, 2);
    await page.context().close();
  }

  /** Les trois cases du jour, ce qui se range dans le coin, la quête, la seconde filmée, et ce que l'app propose d'enlever. */
  async function cases() {
    const jourDans = n => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv"),
      jour = jourDans(0),
      hab = [..."abcd"].map(id => ({ id, nom: "Geste " + id, ico: "lotus", fois: 5 })),
      vide = { d: {}, w: {}, name: "Alix", mode: "dark", hab, hd: {} },
      options = {
        ...{ reducedMotion: "reduce", serviceWorkers: "block" },
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36",
      },
      rien = () => {},
      noms = page => page.locator(".case-du-jour").evaluateAll(l => l.map(c => c.getAttribute("aria-label"))),
      /** Aller voir ailleurs et revenir : c'est là que tout se range. */
      partirEtRevenir = async page => {
        await page.click('nav [aria-label="Réglages"]');
        await page.locator('h1:text-is("Réglages")').waitFor();
        await page.click("#back >> visible=true");
        await page.locator(".tile").first().waitFor();
      };
    let page = await ouvrir(options, vide, rien);
    await page.click(".start");
    assert.deepEqual(await noms(page), ["Photo ou film", "Quête du jour", "Idée du jour"]);
    assert.equal(await page.locator(".coin button").count(), 0);
    // Cachée, puis découverte ; deux autres au plus, et jamais la même.
    await page.click('.case-du-jour[aria-label="Quête du jour"]');
    const volet = page.locator('[role="dialog"]'),
      quetes = [await volet.locator("h3").innerText()];
    for (let n = 0; n < 2; n++) {
      await volet.locator('text="Une autre"').click();
      await page.waitForFunction(x => document.querySelector('[role="dialog"] h3').innerText != x, quetes.at(-1));
      quetes.push(await volet.locator("h3").innerText());
    }
    assert.equal(new Set(quetes).size, 3);
    assert.equal(await volet.locator('text="Une autre"').count(), 0);
    const hauteur = await page.locator(".tile").first().boundingBox();
    await volet.locator(`text="J'y vais"`).click();
    await volet.waitFor({ state: "detached" });
    assert.equal((await garde(page)).quetes[jour].e, "oui");
    assert.deepEqual(await page.locator(".tile").first().boundingBox(), hauteur, "les tuiles ont bougé");
    // Faite : la case le dit, et ne bouge pas sous le doigt ; elle se range au retour, et les autres s'élargissent.
    await page.click(`.case-du-jour[aria-label="${quetes[2]}"]`);
    await volet.locator(`text="C'est fait"`).click();
    await page.locator(".case-du-jour.on").waitFor();
    assert.equal((await noms(page)).length, 3);
    await partirEtRevenir(page);
    assert.deepEqual(await noms(page), ["Photo ou film", "Idée du jour"]);
    await page.locator(".coin .quete-rangee.on").waitFor();
    // La moitié des habitudes ouvre une idée : elle a son point rouge, et lue, elle se range aussi.
    for (const n of [0, 1]) await page.locator(".rond-habitude").nth(n).click();
    await page.locator('.case-du-jour[aria-label="Idée du jour"] .pastille').waitFor();
    await prendreLaPhoto(page);
    assert.equal((await noms(page)).length, 2);
    await partirEtRevenir(page);
    assert.deepEqual(await noms(page), ["Idée du jour"]);
    await page.locator(".coin .photo-du-jour img").waitFor();
    await page.context().close();

    // Laissée, elle est grise, et se reprend. Un jour de travail, rien ne se demande.
    page = await ouvrir(options, { ...vide, quetes: { [jour]: { q: "1", e: "non" } } }, rien);
    await page.click(".start");
    await page.click(".coin .quete-rangee.laissee");
    await page.locator("text=Finalement, l'envie est venue ?").waitFor();
    await page.click(`[role="dialog"] >> text="J'y vais"`);
    await partirEtRevenir(page);
    await page.locator('.case-du-jour[aria-label="Filme un reflet"]').waitFor();
    await page.click('[aria-label="Jour libre"]');
    await page.locator(".energie").waitFor();
    assert.deepEqual(await noms(page), []);
    await page.context().close();

    // Acceptée hier, elle vaut encore aujourd'hui ; avant-hier, non. Coupées dans les réglages, plus de case.
    for (const [n, attendue] of [
      [-1, "Filme un reflet"],
      [-2, "Quête du jour"],
    ]) {
      page = await ouvrir(options, { ...vide, quetes: { [jourDans(n)]: { q: "1", e: "oui" } } }, rien);
      await page.click(".start");
      assert.equal((await noms(page))[1], attendue);
      await page.context().close();
    }
    page = await ouvrir(options, { ...vide, pan: { quetes: "0", photo: "0", idee: "0" } }, rien);
    await page.click(".start");
    await page.locator(".tile").first().waitFor();
    assert.deepEqual(await noms(page), []);
    await page.context().close();

    // Une seconde filmée : elle s'arrête seule, devient la photo du jour, et se relit après fermeture.
    if (MOTEUR == "chromium") {
      page = await ouvrir({ ...options, permissions: ["camera"] }, vide, rien);
      await page.click(".start");
      await page.click('[aria-label="Photo ou film"]');
      // La caméra s'ouvre aussitôt, sur la photo ; la façon choisie revient la fois d'après.
      const vu = () => page.waitForFunction(() => document.querySelector(".viseur video")?.videoWidth > 0);
      await vu();
      await page.click('[aria-label="Prendre la photo"]');
      await page.locator(".viseur img").waitFor();
      await page.click('[role="dialog"] >> text="Garder"');
      await page.locator('[role="dialog"]').waitFor({ state: "detached" });
      await page.click(".case-du-jour:has(img)");
      await page.locator("img.photo-ouverte").waitFor();
      await page.click('[role="dialog"] >> text="Changer"');
      await page.click('.photo-ou-seconde >> text="Une seconde"');
      await page.waitForFunction(() => document.querySelector(".viseur video")?.videoWidth > 0);
      await page.click('[aria-label="Filmer une seconde"]');
      await page.click('[role="dialog"] >> text="Refaire"');
      await page.waitForFunction(() => document.querySelector(".viseur video")?.videoWidth > 0);
      await page.click('[aria-label="Filmer une seconde"]');
      await page.click('[role="dialog"] >> text="Garder"');
      await page.locator('[role="dialog"]').waitFor({ state: "detached" });
      await page.reload();
      await page.click(".start");
      await page.click(".coin .photo-du-jour");
      const duree = await page.locator("video.photo-ouverte").evaluate(async v => {
        while (v.readyState < 2) await new Promise(r => setTimeout(r, 50));
        v.currentTime = 99;
        await new Promise(r => setTimeout(r, 400));
        return v.duration == Infinity ? v.currentTime : v.duration;
      });
      assert.ok(duree > 0.5 && duree < 2, "une seconde de " + duree);
      // Une photo la remplace, et elle s'en va.
      await page.click('[role="dialog"] >> text="Changer"');
      await page.click('.photo-ou-seconde >> text="Une photo"');
      await page.setInputFiles('[role="dialog"] input', SITE + "/icone-180.png");
      await page.locator('[role="dialog"]').waitFor({ state: "detached" });
      await page.click(".coin .photo-du-jour");
      await page.locator("img.photo-ouverte").waitFor();
      await page.context().close();
    }

    // Ce qui ne sert plus : une question à la fois, qui prend la place des cases ; « Garder » la fait taire.
    const ouverts = Array.from({ length: 60 }, (_, i) => jourDans(i - 60)),
      souvenirs = new Function(
        `localStorage["nisshin2.joursOuverts"] = '${JSON.stringify(ouverts)}';
         localStorage["nisshin2.alleger"] ??= '${JSON.stringify({ vus: { "habitude:d": jourDans(-50) } })}';`,
      ),
      laissees = Object.fromEntries(ouverts.slice(-12).map(d => [d, { q: "3", e: "non" }])),
      tenues = Object.fromEntries(ouverts.map(d => [d, { a: 1, b: 1, c: 1 }]));
    page = await ouvrir(options, { ...vide, quetes: laissees, hd: tenues }, souvenirs);
    await page.click(".start");
    await page.locator('.on-garde h3:text-is("On garde les quêtes ?")').waitFor();
    assert.deepEqual(await noms(page), []);
    await page.click('.on-garde >> text="Une par semaine"');
    await page.locator(".on-garde").waitFor({ state: "detached" });
    assert.equal((await garde(page)).pan.quetes, "1");
    await page.reload();
    await page.click(".start");
    await page.locator(".tile").first().waitFor();
    assert.equal(await page.locator(".on-garde").count(), 0, "deux questions la même semaine");
    await page.context().close();
    page = await ouvrir(options, { ...vide, hd: tenues }, souvenirs);
    await page.click(".start");
    await page.locator(".on-garde h3:has-text('Geste d')").waitFor();
    assert.match(await page.locator(".vise").innerText(), /Geste d/);
    await page.click('.on-garde >> text="En pause"');
    await page.locator('.mes-habitudes small:text-is("Geste d")').waitFor({ state: "detached" });
    // En pause, elle attend dans la page des habitudes, et reprend d'un toucher.
    await page.click(".mes-habitudes .titre-lien");
    await page.click('.en-pause >> text="Reprendre"');
    await page.locator('.habitude:has-text("Geste d")').waitFor();
    assert.equal((await garde(page)).hab.find(h => h.id == "d").pause, undefined);
    await page.context().close();
    // Coupé dans les réglages, l'app ne demande rien.
    page = await ouvrir(options, { ...vide, hd: tenues, pan: { alleger: "0" } }, souvenirs);
    await page.click(".start");
    await page.locator(".case-du-jour").first().waitFor();
    assert.equal(await page.locator(".on-garde").count(), 0);
    await page.context().close();
  }

  /** Le bingo, le tirage à l'aveugle, secouer, les pastilles NFC, l'instant au hasard, et les âges du faux journal. */
  async function envies() {
    const jourDans = n => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv"),
      jour = jourDans(0),
      annee = jour.slice(0, 4),
      vide = {
        d: {},
        w: {},
        name: "Alix",
        mode: "dark",
        hab: [{ id: "g", nom: "Guitare", ico: "guitare", fois: 5, but: 60, unite: "min", pas: 10 }],
      },
      options = {
        ...{ reducedMotion: "reduce", serviceWorkers: "block", hasTouch: true, isMobile: MOTEUR == "chromium" },
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36",
      };
    let page = await ouvrir(options, vide, () => {});
    await page.click(".start");
    await page.click('nav [aria-label="Planner"]');
    await page.click('.tile:has-text("Bingo")');
    await page.locator(`h1:text-is("Bingo ${annee}")`).waitFor();
    // Cinq cases de la première rangée : une écrite, quatre prises dans les idées.
    for (let n = 0; n < 5; n++) {
      await page.locator(".bingo button").nth(n).click();
      if (n) await page.locator('[role="dialog"] .chip').first().click();
      else await page.fill('[role="dialog"] input', "Traverser la France à vélo");
      await page.click('[role="dialog"] >> text="Garder"');
      await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    }
    const textes = (await garde(page)).plan.bingo[annee].slice(0, 5).map(c => c.t);
    assert.equal(textes[0], "Traverser la France à vélo");
    assert.equal(new Set(textes).size, 5);
    for (let n = 0; n < 4; n++) await page.locator(".bingo button").nth(n).click();
    await page.locator("text=encore une case et une ligne se remplit").waitFor();
    await page.locator(".bingo button").nth(4).click();
    assert.equal(await page.locator(".bingo .ligne").count(), 5);
    await page.click('text="Changer mes cases"');
    await page.locator(".bingo button").nth(1).click();
    await page.click('[role="dialog"] >> text="Vider la case"');
    assert.equal(await page.locator(".bingo .ligne").count(), 0);
    await page.context().close();

    // À l'aveugle : trois indices sans le titre, deux refus par jour, et le titre quand on dit oui.
    const titres = ["Mishima", "Kagemusha", "Stalker", "Solaris"],
      lib = titres.map(title => ({ type: "Livre", title, status: "À voir", log: {}, an: "1985" }));
    page = await ouvrir(options, { ...vide, lib }, () => {});
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await leChoix(page, "À lire");
    await page.click(".au-hasard");
    const volet = page.locator('[role="dialog"]');
    for (let n = 0; n < 2; n++) {
      assert.equal(await volet.locator("li").count(), 3);
      const dit = await volet.innerText();
      assert.ok(!titres.some(t => dit.includes(t)), "le titre est donné");
      await volet.locator('text="Un autre"').click();
    }
    await page.locator("text=C'est le dernier pour aujourd'hui.").waitFor();
    assert.equal(await volet.locator('text="Un autre"').count(), 0);
    await volet.locator('text="Je le lis"').click();
    const tire = await volet.locator("h3").innerText();
    assert.ok(titres.includes(tire));
    assert.equal((await garde(page)).lib.find(o => o.title == tire).status, "En cours");
    await page.context().close();

    // Secouer : rien en dessous de dix bons souvenirs, et jamais un mauvais jour.
    const jours = (n, note) =>
        Object.fromEntries(
          Array.from({ length: n }, (_, i) => [
            jourDans(-30 - i),
            { bil: { "Note de la journée": i % 2 ? note : 8, "Meilleur moment": (i % 2 ? "Triste " : "Beau ") + i } },
          ]),
        ),
      secouer = () =>
        page.evaluate(async () => {
          for (let i = 0; i < 8; i++) {
            const e = new Event("devicemotion");
            Object.defineProperty(e, "acceleration", { value: { x: i % 2 ? 25 : -25, y: 0, z: 0 } });
            dispatchEvent(e);
            await new Promise(r => setTimeout(r, 50));
          }
        });
    for (const [d, tombe] of [
      [jours(12, 2), false],
      [jours(40, 2), true],
    ]) {
      page = await ouvrir(options, { ...vide, d }, () => {});
      await page.click(".start");
      await page.locator(".tile").first().waitFor();
      if (await page.evaluate(() => typeof DeviceMotionEvent == "undefined")) {
        await page.context().close();
        break;
      }
      await secouer();
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".phrase-du-souvenir").count(), tombe ? 1 : 0);
      if (tombe) {
        for (let n = 0; n < 6; n++) {
          assert.match(await page.locator(".phrase-du-souvenir").innerText(), /^Beau/);
          await page.click('[role="dialog"] >> text="Un autre"');
        }
        await page.click('[role="dialog"] >> text="Voir ce jour"');
        await page.locator('.mois .choisi[aria-pressed="true"]').waitFor();
      }
      await page.context().close();
    }

    // Les pastilles : ce qu'Android a retenu entre une seule fois dans le journal, et le coucher du soir va à la nuit.
    const midi = +new Date(jour + "T00:00:30"),
      soir = +new Date(jourDans(-1) + "T23:40:00"),
      touches = [
        { t: soir, id: "lit", m: 0 },
        { t: midi, id: "etui", m: 42 },
        { t: midi + 1, id: "inconnue", m: 0 },
      ],
      nfc = [
        { id: "etui", nom: "Guitare", s: "chrono", h: "g" },
        { id: "lit", nom: "Je me couche", s: "coucher" },
      ];
    page = await ouvrir(
      options,
      { ...vide, nfc },
      new Function(`${FAUX_TELEPHONE}
        Object.assign(window.Telephone, {
          nfcEtat: () => "ok", nfcPreparer: x => (window.prepare = JSON.parse(x)), nfcAnnuler() {},
          nfcTouches: () => '${JSON.stringify(touches)}', nfcEcrire: id => (window.aEcrire = id),
          ludique: x => (window.donne = JSON.parse(x)), ludiqueReponses: () => "[]", ludiqueLasse: () => "",
          rappels() {}, rappelsPermis: () => true, rappelsAutoriser() {},
        });`),
    );
    for (let n = 0; n < 2; n++) {
      await page.reload();
      await page.locator(".start").waitFor();
    }
    const j = await garde(page);
    assert.equal(j.hd[jour].g, 42);
    assert.equal(j.d[jour].som["Heure du coucher"], "23:40");
    const prepare = await page.evaluate(() => window.prepare.pastilles);
    assert.equal(prepare[0].dit, "Guitare · # min, c'est noté");
    await page.click(".start");
    await page.click('nav [aria-label="Réglages"]');
    await page.click('summary:has-text("Mes pastilles NFC")');
    await page.click('.chip:text-is("Je me lève")');
    await page.click('text="Écrire la pastille"');
    await page.evaluate(() => window.pastille("erreur"));
    await page.locator("text=Le contact a été trop court").waitFor();
    await page.evaluate(() => window.pastille("ecrite"));
    await page.click(`[role="dialog"] >> text="C'est bon"`);
    assert.equal((await garde(page)).nfc.length, 3);
    // L'instant au hasard et la quête : trois notifications par jour au plus, et chacune ouvre le bon endroit.
    await page.click('summary:has-text("Notifications ludiques")');
    await page.click('text="Apprendre en passant"');
    await page.click('[data-nom="L\'instant au hasard"] >> text="Chaque jour"');
    await page.click('[data-nom="Me rappeler la quête du jour"]');
    const posees = await page.evaluate(() => window.donne.questions),
      parJour = Map.groupBy(
        posees.filter(q => q.t > +new Date(jourDans(1) + "T00:00")),
        q => new Date(q.t).toDateString(),
      );
    assert.ok(parJour.size > 10);
    for (const liste of parJour.values()) {
      assert.equal(liste.length, 3);
      assert.deepEqual(liste.map(q => q.ouvre ?? "").sort(), ["", "Instant", "Quete"]);
    }
    await page.evaluate(() => window.ouvrirPage("Quete"));
    await page.locator('[role="dialog"] .quete').waitFor();
    await page.click('[role="dialog"] >> text="Pas ce soir"');
    await page.evaluate(() => window.ouvrirPage("Instant"));
    await page.locator('[role="dialog"] h3:text-is("Une seconde")').waitFor();
    await page.click('[role="dialog"] >> text="Fermer"');
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    await page.context().close();

    // Le faux journal a l'âge qu'on veut.
    const remplis = [];
    for (const age of ["Au début", "À 6 mois", "À 1 an"]) {
      page = await ouvrir(options, vide, () => {});
      await page.click(".start");
      await page.click('nav [aria-label="Réglages"]');
      await page.click('.onglet:has-text("Données")');
      await page.click(`text="${age}"`);
      await page.click('text="Voir avec des données fictives"');
      await page.locator(".fictif").waitFor();
      remplis.push(await page.evaluate(() => Object.keys(JSON.parse(localStorage["nisshin2.journalFictif"]).d).length));
      await page.context().close();
    }
    assert.ok(remplis[0] < 16 && remplis[1] > 120 && remplis[1] < 185 && remplis[2] > 300, remplis.join());
  }

  /** La voix qui raconte : le choix de la voix, l'accueil phrase par phrase, le tableau qui s'approche, et la journée du soir. */
  async function lecture() {
    const jourDans = n => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv"),
      jour = jourDans(0),
      plein = {
        som: { "Heure du coucher": "23:40", "Heure du réveil": "07:00", "État au réveil": "En forme" },
        men: { "Petit bonheur du jour": "Un riff trouvé par hasard", Émotions: ["Joie"] },
        bil: { "Note de la journée": 8 },
      },
      base = {
        ...{ d: { [jour]: plein }, w: {}, name: "Alix", mode: "dark", autre: { [jour]: "menines" } },
        ...{ hab: [{ id: "a", nom: "Méditer", ico: "lotus", fois: 5 }], hd: { [jour]: { a: 1 } } },
        meet: { [jour]: [{ name: "Théo", how: "En vrai", ok: true }] },
      },
      // Un son muet d'un cinquième de seconde, rendu comme Android le ferait.
      telephoneQuiParle = new Function(`${FAUX_TELEPHONE}
        const muet = (() => {
          const u = new Uint8Array(44 + 1600).fill(128), q = new DataView(u.buffer), dire = (o, t) => [...t].forEach((c, i) => (u[o + i] = c.charCodeAt(0)));
          dire(0, "RIFF"); q.setUint32(4, 36 + 1600, true); dire(8, "WAVEfmt "); q.setUint32(16, 16, true); q.setUint16(20, 1, true);
          q.setUint16(22, 1, true); q.setUint32(24, 8000, true); q.setUint32(28, 8000, true); q.setUint16(32, 1, true); q.setUint16(34, 8, true);
          dire(36, "data"); q.setUint32(40, 1600, true);
          return btoa(String.fromCharCode(...u));
        })();
        window.dits = [];
        const demain = new Date(Date.now() + 86400000); demain.setHours(10, 0, 0, 0);
        Object.assign(window.Telephone, {
          agendaDu: () => JSON.stringify({ etat: "ok", evenements: [{ titre: "Repérages", debut: +demain, fin: +demain + 36e5, jour: false }] }),
          paroleVoix: () => localStorage.voixLa ?? "", paroleOublier() {}, paroleFinie: () => (window.finie = true), paroleAnnuler() {},
          paroleTelecharger(f) { setTimeout(() => window.parole("avance", f + " 40"), 50); setTimeout(() => { localStorage.voixLa = f; window.parole("installee", f); }, 400); },
          paroleEffacer(f) { localStorage.voixLa = ""; window.parole("effacee", f); },
          paroleDire(n, texte, fichier, locuteur) { window.dits.push([texte, fichier, locuteur]); setTimeout(() => window.parole("son", n + " " + muet), 20); },
        });`),
      options = { reducedMotion: "reduce", serviceWorkers: "block" },
      dits = page => page.evaluate(() => window.dits.map(d => d[0]));
    // Le matin : on choisit une voix, elle arrive, puis l'accueil se raconte de haut en bas.
    const aHeure = async (heure, journal) => {
      const page = await ouvrir(
        options,
        journal,
        new Function(`const V = Date, t0 = V.now(), cible = new V("${jour}T${heure}:00").getTime();
          Date = class extends V { constructor(...x) { super(...(x.length ? x : [cible + V.now() - t0])); } static now() { return cible + V.now() - t0; } };
          (${telephoneQuiParle})();`),
      );
      await page.locator(".start").waitFor();
      return page;
    };
    let page = await aHeure("09:00", base);
    await page.click(`[aria-label="Écouter ma page d'accueil"]`);
    await page.click('.voix-a-choisir:has-text("Pierre")');
    await page.locator("text=Jessica et Pierre : 40 %").waitFor();
    await page.locator('.voix-a-choisir.choisie:has-text("Pierre")').waitFor();
    await page.click('[role="dialog"] >> text="Écouter"');
    await page.locator('.panel.se-dit:has-text("Bonjour Alix")').waitFor();
    await page.locator(".art.se-dit").waitFor();
    // Le tableau s'approche, sans jamais montrer le vide sur les côtés.
    await page.waitForFunction(() => /scale/.test(document.querySelector(".frame img").style.transform));
    await page.waitForTimeout(100);
    if (MOTEUR == "chromium")
      assert.ok(
        await page.evaluate(() => {
          const i = document.querySelector(".frame img"),
            c = i.closest(".frame").getBoundingClientRect(),
            r = i.getBoundingClientRect(),
            k = Math.min(i.offsetWidth / i.naturalWidth, i.offsetHeight / i.naturalHeight) * (r.width / i.offsetWidth),
            l = (i.naturalWidth * k) / 2,
            milieu = (r.left + r.right) / 2;
          return !/scale/.test(i.style.transform) || (milieu - l <= c.left + 2 && milieu + l >= c.right - 2);
        }),
        "du vide autour du tableau",
      );
    await page.locator(".barre-de-lecture").waitFor({ state: "detached" });
    await page.locator(".start").waitFor();
    const matin = await dits(page);
    assert.match(matin[0], /^Bonjour Alix\. On est /);
    assert.ok(matin.some(t => /miroir/.test(t)) && matin.some(t => /^Le mot du jour/.test(t)), matin.join("\n"));
    assert.ok(!matin.some(t => /undefined|null|NaN|\d°/.test(t)), matin.join("\n"));
    assert.deepEqual(await page.evaluate(() => [window.dits[0].slice(1), window.finie]), [["upmc", 1], true]);
    // Passer saute au sujet suivant ; Retour l'arrête, sans quitter la page.
    await page.click(`[aria-label="Écouter ma page d'accueil"]`);
    await page.locator(".commandes-de-lecture").waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
    await page.locator(".commandes-de-lecture").waitFor({ state: "detached" });
    await page.locator(".start").waitFor();
    // Dans les réglages : de quoi elle parle, effacer la voix, et couper.
    await page.click(".start");
    await page.click('nav [aria-label="Réglages"]');
    await page.click('.onglet:has-text("Sons")');
    await page.click('.chip:text-is("Mot du jour")');
    await page.click('.ma-pastille >> text="Effacer"');
    await page.locator('.voix-a-choisir.choisie:has-text("Celle du téléphone")').waitFor();
    assert.equal((await garde(page)).pan.lireMot, "0");
    await page.click('[data-nom="Raconter l\'accueil"]');
    await page.click('nav [aria-label="Accueil"]');
    await page.click(`header [aria-label="Page d’accueil"]`);
    await page.locator(".start").waitFor();
    assert.equal(await page.locator(".haut-parleur").count(), 0);
    await page.context().close();

    // Le soir : la journée, dans l'ordre, jusqu'à demain. Un jour dur se dit en peu de mots ; un jour vide ne se propose pas.
    page = await aHeure("20:30", { ...base, pan: { lireGens: "0" }, quetes: { [jour]: { q: "1", e: "fait" } } });
    await page.evaluate(() => (localStorage["nisshin2.voixLue"] = '{"fr":"telephone"}'));
    await page.reload();
    await page.click('[aria-label="Écouter ma journée"]');
    await page.locator('h1:text-is("Ta journée")').waitFor();
    assert.deepEqual(await page.locator(".ligne-du-soir .picto").count(), 5);
    await page.click('.commandes-de-lecture >> text="Écouter"');
    await page.locator('.en-cours:has-text("7 h 20 de sommeil")').waitFor();
    await page.locator('.en-cours:has-text("Demain")').waitFor();
    await page.locator('.commandes-de-lecture >> text="Écouter"').waitFor();
    const soir = await dits(page);
    assert.match(soir[0], /^Bonsoir Alix/);
    assert.ok(soir.some(t => /7 heures 20/.test(t)) && !soir.some(t => /Théo/.test(t)), soir.join("\n"));
    assert.match(soir.at(-2), /^Demain, une seule chose : Repérages, à 10 heures\.$/);
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
    await page.locator(".start").waitFor();
    await page.context().close();
    page = await aHeure("20:30", {
      ...base,
      d: {
        [jour]: {
          ...plein,
          bil: { "Note de la journée": 2 },
          men: { "Petit bonheur du jour": "Le café", Émotions: ["Tristesse"] },
        },
      },
    });
    await page.evaluate(() => (localStorage["nisshin2.voixLue"] = '{"fr":"telephone"}'));
    await page.reload();
    await page.click('[aria-label="Écouter ma journée"]');
    await page.click('.commandes-de-lecture >> text="Écouter"');
    await page.waitForFunction(() => window.dits.length > 4);
    const dur = await dits(page);
    assert.match(dur[0], /On fait court/);
    assert.ok(!dur.some(t => /dormi|habitude|Note/.test(t)), dur.join("\n"));
    await page.context().close();
    page = await aHeure("20:30", { ...base, d: {}, hd: {}, meet: {} });
    await page.locator(`[aria-label="Écouter ma page d'accueil"]`).waitFor();
    await page.context().close();
  }

  /** Envoyer sa bibliothèque ailleurs : les colonnes de chaque appli, et seulement ce qui a changé la fois d'après. */
  async function envois() {
    const hier = new Date(Date.now() - 86_400_000).toLocaleDateString("sv"),
      lib = [
        {
          type: "Film",
          title: "Dune",
          an: "2021",
          ref: "438631",
          status: "Terminé",
          note: 4.5,
          avis: 'Le "désert", immense',
          log: {},
          quand: "2024-03-05",
        },
        { type: "Film", title: "Orange mécanique", an: "1971", status: "Terminé", log: {}, quand: "2019" },
        { type: "Film", title: "Ran", an: "1985", status: "À voir", log: {}, le: hier },
        { type: "Film", title: "Cats", status: "Arrêté", log: {} },
        {
          type: "Livre",
          title: "Shōgun",
          par: "James Clavell",
          status: "Terminé",
          note: 3.5,
          avis: "Long,\nmais beau",
          log: { [hier]: "Terminé" },
          le: hier,
        },
        { type: "Livre", title: "Fondation", status: "À voir", log: {} },
        { type: "Album", title: "Lateralus", par: "Tool", an: "2001", status: "Terminé", note: 5, log: {} },
      ],
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        { ...journal, lib },
        new Function(`${FAUX_TELEPHONE}
          window.Telephone.exporter = (nom, contenu) => (window.donne = [nom, contenu]);`),
      ),
      donne = async bouton => {
        await page.evaluate(() => (window.donne = null));
        await page.click(`.a-envoyer .btn:has-text("${bouton}")`);
        await page.waitForFunction(() => window.donne);
        return page.evaluate(() => window.donne);
      },
      rayon = async (nom, puis) => {
        await page.click(`.rayons .chip:text-is("${nom}")`);
        await puis?.();
        await remplir(page, "Envoyer vers une autre appli");
      };
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await rayon("Films");
    // Letterboxd : le nom d'origine, une date seulement si le jour est sûr, et les commentaires seulement sur demande.
    assert.deepEqual(await donne("Déjà faits"), [
      "letterboxd.csv",
      "tmdbID,Title,Year,Rating,WatchedDate,Review\n438631,Dune,2021,4.5,2024-03-05,\n,A Clockwork Orange,1971,,,",
    ]);
    assert.match((await donne("Ceux qui attendent"))[1], /\n,Ran,1985,,,$/);
    await page.locator('.a-envoyer .btn:has-text("Déjà faits · 0")').waitFor();
    // Les commentaires changent ce qu'on dit de Dune : lui seul repart.
    await page.click('[data-nom="Avec mes commentaires"]');
    assert.equal(
      (await donne("Déjà faits"))[1].split("\n").slice(1).join("\n"),
      '438631,Dune,2021,4.5,2024-03-05,"Le ""désert"", immense"',
    );
    await page.click('.segment >> text="Tout"');
    await page.locator('.a-envoyer .btn:has-text("Déjà faits · 2")').waitFor();
    // Trakt ne reconnaît que les numéros.
    await page.click('.card .chip:text-is("Trakt")');
    assert.equal(
      (await donne("Le fichier"))[1],
      "tmdb_id,type,watched_at,watchlisted_at,rating,rated_at\n438631,movie,2024-03-05T12:00:00Z,,9,2024-03-05T12:00:00Z",
    );
    await page.locator("text=3 sans numéro restent ici.").waitFor();
    await page.click('[role="dialog"] >> text="Retour"');
    await page.click('[role="dialog"] >> text="Fermer"');
    // Les livres : la forme de Goodreads, avec des étoiles entières ; StoryGraph garde les demies.
    await rayon("Livres");
    await page.click('.card .chip:text-is("Lexu")');
    const [nom, lexu] = await donne("Le fichier"),
      le = hier.replaceAll("-", "/");
    assert.equal(nom, "lexu.csv");
    assert.ok(lexu.includes(`\nShōgun,James Clavell,,4,,${le},${le},read,read,,1`), lexu);
    assert.ok(lexu.includes("\nFondation,,,0,,,,to-read,to-read,,0"), lexu);
    await page.click('.card .chip:text-is("StoryGraph")');
    await page.click('[data-nom="Avec mes commentaires"]');
    assert.match((await donne("Le fichier"))[1], /Shōgun,James Clavell,,3\.5,.*"Long,\nmais beau",1/);
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
    await page.click('[role="dialog"] >> text="Fermer"');
    // Un rayon sans appli connue a au moins le tableur.
    await rayon("Jeux vidéo");
    await page.locator('.card .chip.on:text-is("Tableur")').waitFor();
    await page.click('[role="dialog"] >> text="Retour"');
    await page.click('[role="dialog"] >> text="Fermer"');
    await rayon("Musique", () => laVue(page, "Albums"));
    assert.equal((await donne("Déjà faits"))[1], "Title,Artist,Year\nLateralus,Tool,2001");
    await page.context().close();
  }

  /** La visite du début, les mots de première fois, et le guide, dont chaque « Montre-moi » doit mener quelque part. */
  async function guide() {
    const bulle = page => page.locator(".bulle-de-visite"),
      titre = (page, nom) => page.locator(`h1:text-is("${nom}")`).waitFor(),
      /** Première utilisation, jusqu'à la visite. */
      debuter = async () => {
        const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" });
        await page.click("text=C'est parti");
        await page.click(".start");
        await bulle(page).waitFor();
        return page;
      };
    let page = await debuter();
    const noms = [],
      suivant = () => bulle(page).locator(".btn").click();
    // Retour revient d'une bulle ; rien n'est touchable derrière.
    assert.equal(await page.evaluate(() => document.getElementById("racine").inert), true);
    await suivant();
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
    for (let i = 0; i < 5; i++) {
      noms.push(await bulle(page).locator("h3").textContent());
      // Ce qui est entouré est à l'écran, et la bulle ne le couvre pas.
      const trou = await page.locator(".trou").boundingBox(),
        carte = await bulle(page).boundingBox();
      assert.ok(trou.y > -10 && trou.y + trou.height < 870, noms[i] + " : hors de l'écran");
      assert.ok(carte.y >= trou.y + trou.height || carte.y + carte.height <= trou.y, noms[i] + " : la bulle couvre");
      await suivant();
    }
    assert.equal(new Set(noms).size, 5);
    await bulle(page).waitFor({ state: "detached" });
    // Un mot en haut du Planner, une seule fois.
    await page.click('nav [aria-label="Planner"]');
    await page.locator("text=C'est quoi, le Planner ?").waitFor();
    await page.click('text="Compris"');
    await page.click('nav [aria-label="Bibliothèque"]');
    await page.locator("text=C'est quoi, la Bibliothèque ?").waitFor();
    await page.click('nav [aria-label="Planner"]');
    await titre(page, "Planner");
    assert.equal(await page.locator("text=C'est quoi, le Planner ?").count(), 0);
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.waitForTimeout(1500);
    assert.equal(await bulle(page).count(), 0);
    await page.context().close();

    // Passée, elle ne laisse rien derrière elle.
    page = await debuter();
    await page.click('[aria-label="Passer la visite"]');
    // Rien d'écrit encore : la bienvenue ne revient pas pour autant. Recharger pendant un téléchargement est une erreur pour Safari.
    await page.waitForLoadState("networkidle");
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Planner"]');
    await titre(page, "Planner");
    assert.equal(await page.locator("text=C'est quoi, le Planner ?").count(), 0);
    await page.context().close();

    // Le guide, comme dans l'app Android : aucun « Montre-moi » ne mène à rien.
    page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal, () => {
      localStorage["nisshin2.verrouChoisi"] = "1";
    });
    await page.addInitScript(FAUX_TELEPHONE);
    await page.reload();
    await page.click(".start");
    await page.click('nav [aria-label="Réglages"]');
    await page.click(".vers-le-guide");
    const sujets = await page.locator(".sujet > button span").allTextContents();
    assert.ok(sujets.length > 40);
    for (const nom of sujets) {
      await page.locator(".sujet > button").filter({ hasText: nom }).first().dispatchEvent("click");
      await page.click('text="Montre-moi"');
      await page
        .waitForFunction(() => document.getAnimations().some(a => a.id == "montre-moi"), null, { timeout: 6_000 })
        .catch(() => assert.fail(`« ${nom} » ne montre rien`));
      await page.evaluate(() => [...document.querySelectorAll("#back")].pop().click());
      await titre(page, "Guide");
    }
    await page.fill('[aria-label="Chercher dans le guide"]', "banque");
    assert.deepEqual(await page.locator(".sujet > button span").allTextContents(), ["Lire mon relevé de banque"]);
    await page.context().close();
    // Une page cachée dans les réglages se rallume de là.
    page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, pan: { cercle: "0" } });
    await page.click(".start");
    await page.click('nav [aria-label="Réglages"]');
    await page.click(".vers-le-guide");
    await page.click('.sujet button:has-text("Présenter mes proches")');
    await page.click('text="Le rallumer"');
    await page.click('[data-nom="Cercle"]');
    await page.locator('nav [aria-label="Cercle"]').waitFor();
    // Et la visite se refait quand on veut.
    await page.click("#back");
    await page.click('text="Refaire la visite"');
    await bulle(page).waitFor();
    await page.context().close();
    // Dans un univers dont le menu dépasse de l'écran, il glisse jusqu'aux réglages.
    page = await ouvrir(
      { reducedMotion: "reduce", serviceWorkers: "block" },
      { ...journal, univOn: "1", univ: "pedalier" },
    );
    await page.locator(".piece.seuil").waitFor();
    await page.click('main >> text="Commencer la journée"');
    await page.locator('nav [aria-label="Réglages"]').dispatchEvent("click");
    await page.click(".vers-le-guide");
    await page.click('text="Refaire la visite"');
    for (let i = 0; i < 4; i++) await bulle(page).locator(".btn").click();
    await page.waitForTimeout(600);
    const { x, width } = await page.locator(".trou").boundingBox();
    assert.ok(x > -10 && x + width < 400, "Les réglages restent hors de l'écran : " + x);
    await page.context().close();
  }

  /** Raconter ses séries, ou lire le fichier d'une plateforme : tout se vérifie avant d'entrer. */
  async function titres() {
    const page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        {
          ...journal,
          lib: [
            { type: "Série", title: "Shōgun", status: "À voir", log: {} },
            { type: "Série", title: "Breaking Bad", status: "Terminé", log: {} },
          ],
        },
      ),
      lib = async () =>
        (await garde(page)).lib.map(o => [o.type, o.title, o.status, o.an, o.note, o.quand].filter(x => x).join(" · ")),
      ligne = nom => page.locator(`.proche-trouve:has-text("${nom}")`),
      coches = async () =>
        (
          await page
            .locator('.proche-trouve [role="checkbox"]')
            .evaluateAll(l => l.map(b => (b.ariaChecked == "true" ? "✓ " : "") + b.ariaLabel))
        ).sort(),
      demandes = [];
    await page.route("https://api.tvmaze.com/search/**", route => {
      const q = new URL(route.request().url()).searchParams.get("q");
      demandes.push(q);
      const trouve =
        { "Obi wan kénobie": ["Obi-Wan Kenobi", "2022"], Zibouin: [], Assoka: ["Ahsoka", "2023"] }[q] ?? [];
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: trouve.length ? [{ show: { name: trouve[0], premiered: trouve[1] + "-01-01" } }] : [],
      });
    });
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await page.click('.rayons >> text="Séries"');
    // Retour enlève une couche à la fois : la liste à cocher, les trois façons, puis rien.
    await remplir(page, "Choisir parmi");
    await page.locator('.card .chip.on:text-is("Breaking Bad")').waitFor();
    await page.evaluate(() => document.querySelector("#back").click());
    await page.locator(".facon").first().waitFor();
    await page.evaluate(() => document.querySelector("#back").click());
    await page.locator(".card").waitFor({ state: "detached" });

    await remplir(page, "Raconter");
    await page.fill(
      "textarea",
      "J'ai vu Dark et The Crown, j'ai adoré. Shōgun j'ai adoré. J'ai fini Breaking Bad. Lost j'ai arrêté. Je regarde Andor et Obi wan kénobie. J'ai vu Naruto, Zibouin, Assoka. J'aimerais voir Chernobyl.",
    );
    await page.click('text="Trouver les titres"');
    // Rien ne part en ligne sans accord.
    await page.locator('h3:text-is("Pas vérifié")').waitFor();
    assert.deepEqual(demandes, []);
    await page.click('text="Chercher en ligne"');
    await page.locator('h3:text-is("Pas trouvé")').waitFor();
    assert.deepEqual([...new Set(demandes)], ["Obi wan kénobie", "Zibouin", "Assoka"]);
    assert.deepEqual(await coches(), [
      ...["Ahsoka", "Zibouin", "✓ Andor", "✓ Chernobyl", "✓ Dark", "✓ Lost : Les Disparus", "✓ Naruto"],
      ...["✓ Obi-Wan Kenobi", "✓ Shōgun", "✓ The Crown"],
    ]);
    assert.match(await ligne("Ahsoka").innerText(), /Tu as dit « Assoka »/);
    assert.match(await ligne("Shōgun").innerText(), /Était : à voir/);
    // « J'ai adoré » ne donne pas de note : c'est à la personne de la mettre.
    assert.equal(await page.locator('.proche-trouve:has-text("★")').count(), 0);
    await ligne("The Crown").locator("[role=checkbox]").click();
    await ligne("Dark").locator("[aria-expanded]").click();
    await ligne("Dark").locator('.chip:text-is("En cours")').click();
    // Retour garde le texte.
    await page.click("#back");
    assert.match(await page.locator("textarea").inputValue(), /Zibouin/);
    await page.click('text="Trouver les titres"');
    await ligne("Dark").locator("[aria-expanded]").click();
    await ligne("Dark").locator('.chip:text-is("En cours")').click();
    await ligne("The Crown").locator("[role=checkbox]").click();
    await page.click('text="Ranger les 7 dans ma bibliothèque"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    assert.deepEqual((await lib()).sort(), [
      "Animé · Naruto · Terminé",
      "Série · Andor · En cours",
      "Série · Breaking Bad · Terminé",
      "Série · Chernobyl · À voir",
      "Série · Dark · En cours",
      "Série · Lost : Les Disparus · Arrêté",
      "Série · Obi-Wan Kenobi · En cours · 2022",
      "Série · Shōgun · Terminé",
    ]);
    const apres = await garde(page);
    assert.deepEqual([apres.titres, apres.draft ?? ""], ["", ""]);

    // Le fichier de Netflix : les épisodes se réunissent, les films vont à part, et ce qui est déjà là ne revient pas.
    const donner = async (nom, texte) => {
      await remplir(page, "Lire un fichier");
      await page.setInputFiles('[aria-label="Choisir mon fichier"]', {
        name: nom,
        mimeType: "text/csv",
        buffer: texte,
      });
    };
    await donner(
      "NetflixViewingHistory.csv",
      Buffer.from(
        'Title,Date\n"Arcane: Saison 2: Un","3/25/24"\n"Arcane: Saison 1: Deux","3/2/23"\n"Breaking Bad: Saison 1: Pilote","1/2/20"\n"Spider-Man: Homecoming","2/5/21"',
      ),
    );
    await page.locator('text="4 épisodes, réunis par série."').or(page.locator("text=1 titre y était déjà.")).waitFor();
    assert.match(await ligne("Arcane").innerText(), /2 épisodes · 25 mars 2024/);
    await page.click('text="Ranger les 2 dans ma bibliothèque"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    const avecNetflix = await lib();
    for (const attendu of ["Arcane · Terminé · 2024-03-25", "Spider-Man: Homecoming · Terminé · 2021-02-05"])
      assert.ok(
        avecNetflix.some(o => o.endsWith(attendu)),
        attendu,
      );
    // Un tableau inconnu, séparé par des points-virgules, avec des notes sur vingt.
    await donner("liste.csv", Buffer.from("Titre;Ma note;Vu le\nFargo;18;31/12/2023\nDark;12;01/01/2022"));
    await page.click('text="Ranger dans mes séries"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    assert.ok((await lib()).includes("Série · Fargo · Terminé · 4.5 · 2023-12-31"));
    // Dicté d'un souffle, sans majuscule ni virgule.
    await remplir(page, "Raconter");
    await page.fill(
      "textarea",
      "j'ai regardé the mandalorian j'ai adoré ensuite j'ai vu loki et aussi wandavision et là je regarde severance mon frère m'a conseillé the bear",
    );
    await page.click('text="Trouver les titres"');
    await ligne("Loki").waitFor();
    assert.deepEqual(
      (await page.locator(".proche-trouve [aria-expanded]").allInnerTexts()).map(x =>
        x.trim().replace(/\s*\n\s*/g, " "),
      ),
      ["The Mandalorian Terminé", "Loki Terminé", "WandaVision Terminé", "Severance En cours", "The Bear À voir"],
    );
    await page.click("#back");
    await page.click("#back");
    // Un ensemble : « tous les Harry Potter », moins celui qu'on n'a pas lu. Un coffret n'est pas un livre.
    await page.route("https://openlibrary.org/search.json**", route => {
      const q = new URL(route.request().url()).searchParams.get("q") ?? "",
        tome = (n, titre, origine, plus = {}) => ({
          ...{ title: origine, author_name: ["J. K. Rowling"], first_publish_year: 1996 + n, edition_count: 300 - n },
          ...{ series_key: ["OL1L"], series_name: ["Harry Potter"], series_position: [String(n)] },
          ...{ editions: { docs: [{ title: titre }] } },
          ...plus,
        }),
        saga = [
          tome(2, "Harry Potter et la Chambre des secrets", "Harry Potter and the Chamber of Secrets"),
          tome(1, "Harry Potter à l'école des sorciers", "Harry Potter and the Philosopher's Stone"),
          tome(5, "Harry Potter et l'Ordre du Phénix", "Harry Potter and the Order of the Phoenix"),
          tome(7, "Coffret Harry Potter", "Harry Potter (series) 1-7", { series_position: ["1-7"] }),
        ];
      const docs = q.startsWith("title:") ? [saga[0], saga[3]] : q.startsWith("series") ? saga : [];
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { docs } });
    });
    await page.route("https://musicbrainz.org/**", route => {
      const album = (title, an, plus = {}) => ({
        ...{ id: title, title, "first-release-date": an, "artist-credit": [{ name: "Metallica" }] },
        ...{ tags: [{ name: "thrash metal", count: 3 }], ...plus },
      });
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          "release-groups": [
            album("Master of Puppets", "1986-03-03"),
            album("Ride the Lightning", "1984-07-27"),
            album("S&M", "1999-11-23", { "secondary-types": ["Live"] }),
            album("Tribute", "2001", { "artist-credit": [{ name: "Un autre" }] }),
          ],
        },
      });
    });
    await page.route("https://coverartarchive.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.route("https://en.wikipedia.org/**", route =>
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { query: { pages: [] } } }),
    );
    const avant = (await lib()).length;
    await page.click('.rayons >> text="Livres"');
    await remplir(page, "Raconter");
    await page.fill("textarea", "J'ai lu tous les Harry Potter sauf l'Ordre du Phénix et 1984. J'ai lu Dune.");
    await page.click('text="Trouver les titres"');
    await page.locator('h3:text-is("Harry Potter · 3 livres")').waitFor();
    assert.deepEqual(
      (await coches()).filter(x => x.includes("Harry")),
      [
        "Harry Potter et l'Ordre du Phénix",
        "✓ Harry Potter et la Chambre des secrets",
        "✓ Harry Potter à l'école des sorciers",
      ],
    );
    await page.click('text="Ranger les 3 dans mes livres"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    assert.equal((await lib()).length, avant + 3);
    await musique(page, "Albums");
    await remplir(page, "Raconter");
    await page.fill("textarea", "j'ai écouté tous les albums de metallica");
    await page.click('text="Trouver les titres"');
    await page.locator('h3:text-is("Metallica · 2 albums")').waitFor();
    await page.click('text="Ranger les 2 dans mes albums"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    assert.ok((await lib()).includes("Album · Master of Puppets · Terminé · 1986"));
    await page.click('.rayons >> text="Séries"');
    // Un PDF : on dit quoi faire, et rien n'entre.
    await donner("liste.pdf", Buffer.from("%PDF-1.4"));
    await page.locator("text=Un PDF ne se lit pas.").waitFor();
    await page.context().close();
  }

  /** « Ses autres albums » : dans la fiche, et dans ce qu'on raconte. Un nom mal entendu, plusieurs groupes d'un coup. */
  async function autres() {
    const album = (title, an, par, plus = {}) => ({
        type: "Album",
        title,
        status: "Terminé",
        log: {},
        an,
        par,
        ...plus,
      }),
      lib = [
        album("The Poison", "2005", "Bullet for My Valentine"),
        album("Fever", "2010", "Bullet for My Valentine", { note: 4 }),
        album("Gravity", "2018", "Bullet for My Valentine"),
      ],
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, lib }, () => {
        localStorage["nisshin2.avecAffiches"] = "1";
      }),
      rayon = async () => (await garde(page)).lib.map(o => o.title + " · " + o.status),
      DISQUES = {
        "Bullet for My Valentine": [
          ...[
            ["The Poison", "2005"],
            ["Scream Aim Fire", "2008"],
            ["Fever", "2010"],
            ["Venom", "2015"],
          ],
          ...[
            ["Gravity", "2018"],
            ["Bullet for My Valentine", "2021"],
          ],
        ],
        Slipknot: [
          ["Slipknot", "1999"],
          ["Iowa", "2001"],
        ],
      },
      demandes = [];
    await page.route("https://musicbrainz.org/**", route => {
      const lue = new URL(route.request().url()),
        q = lue.searchParams.get("query").toLowerCase(),
        cors = { "access-control-allow-origin": "*" };
      demandes.push(q);
      if (lue.pathname.endsWith("/artist"))
        return route.fulfill({
          headers: cors,
          json: { artists: [{ name: "Bullet" }, { name: "Bullet for My Valentine" }] },
        });
      const nom = Object.keys(DISQUES).find(n =>
        n
          .toLowerCase()
          .split(" ")
          .every(m => q.includes("artist:" + m)),
      );
      route.fulfill({
        headers: cors,
        json: {
          "release-groups": (DISQUES[nom] ?? []).map(([title, an]) => ({
            ...{ id: title, title, score: 100, "first-release-date": an, "artist-credit": [{ name: nom }] },
            tags: [{ name: "metal", count: 2 }],
          })),
        },
      });
    });
    await page.route("https://coverartarchive.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.route("https://en.wikipedia.org/**", route =>
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { query: { pages: [] } } }),
    );
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Albums");
    await page.locator(".personne button").click();
    await page.click('.ses-oeuvres button:has-text("Gravity")');
    const pochette = nom => page.locator(`.ses-autres .grille button[aria-label^="${nom}"]`),
      ligne = page.locator('.ses-autres .deplier:has-text("Ses autres")'),
      // La pochette d'un album est carrée, et pas celle d'un livre.
      cote = await page.locator(".card .cover").boundingBox();
    assert.equal(Math.round(cote.width), Math.round(cote.height));
    // Rien ne se cherche avant d'avoir ouvert la ligne.
    assert.ok(!demandes.some(q => q.includes("primarytype:album") && !q.includes("releasegroup")));
    await ligne.click();
    await pochette("Venom").waitFor();
    assert.equal(await pochette("Gravity").count(), 0);
    // Trois par rang, et carrées elles aussi.
    const petite = await pochette("Venom").locator(".affiche").boundingBox();
    assert.equal(Math.round(petite.width), Math.round(petite.height));
    assert.ok(petite.width < 130, "une pochette par rang");
    assert.match(await ligne.innerText(), /2 écoutés sur 5/);
    await pochette("Venom").click();
    await page.click('.ses-autres .chip:text-is("À écouter")');
    await pochette("Scream Aim Fire").click();
    assert.match(await ligne.innerText(), /3 écoutés sur 5 · 1 à écouter/);
    // Déjà noté : « à écouter » ne l'efface pas.
    await pochette("Fever").click();
    await page.locator("text=Tu l'as déjà noté ou daté").waitFor();
    assert.deepEqual(await rayon(), [
      ...["The Poison · Terminé", "Fever · Terminé", "Gravity · Terminé", "Venom · Terminé"],
      "Scream Aim Fire · À voir",
    ]);
    // Ôter un album rangé avant celui de la fiche ne change pas de fiche.
    await page.click('.ses-autres .chip:text-is("Écoutés")');
    await pochette("The Poison").click();
    await page.locator('.card .book:has-text("Gravity")').waitFor();
    assert.deepEqual((await rayon()).slice(0, 2), ["Fever · Terminé", "Gravity · Terminé"]);
    await pochette("Venom").waitFor();
    // D'un coup, puis repris.
    await page.click('.ses-autres >> text="Tout cocher"');
    assert.equal((await rayon()).length, 6);
    await page.click('.ses-autres >> text="Annuler"');
    assert.equal((await rayon()).length, 4);
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator(".card").waitFor({ state: "detached" });

    // « for » entendu « from », et un autre groupe à la suite : deux discographies, pas un album chacun.
    await remplir(page, "Raconter");
    await page.fill("textarea", "J'ai écouté tous les albums de Bullet from My Valentine et Slipknot");
    await page.click('text="Trouver les titres"');
    await page.locator('h3:text-is("Slipknot · 2 albums")').waitFor();
    await page.locator("text=Tu as dit « Bullet from My Valentine ».").waitFor();
    await page.click("#back");
    // Un seul album : les autres se proposent dessous, et attendent « Ranger ».
    await page.fill("textarea", "J'ai écouté Slipknot");
    await page.click('text="Trouver les titres"');
    await page.locator(".proche-trouve .ses-autres .deplier").click();
    await page.click('.ses-autres .chip:text-is("À écouter")');
    await pochette("Iowa").click();
    assert.equal((await rayon()).length, 4);
    await page.click('text="Ranger les 2 dans mes albums"');
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    const fin = await rayon();
    assert.ok(fin.includes("Slipknot · Terminé") && fin.includes("Iowa · À voir"), fin.join(", "));
    await page.context().close();
  }

  /** Le rayon des albums par artiste, puis par année : là, plus rien n'est caché sous un nom. */
  async function artistes() {
    const album = (title, an, par, note) => ({
        type: "Album",
        title,
        status: "Terminé",
        log: {},
        an,
        par,
        ...(note && { note }),
      }),
      lib = [
        ...[
          album("Magma", "2016", "Gojira", 4),
          album("Nevermind", "1991", "Nirvana"),
          album("Fortitude", "2021", "Gojira", 5),
        ],
        ...[
          album("Iowa", "2001", "Slipknot"),
          album("Sans nom", "2021"),
          album("Venom", "2015", "Bullet for My Valentine"),
        ],
        { type: "Film", title: "Tenet", status: "Terminé", log: {}, an: "2020", par: "Christopher Nolan" },
        { type: "Film", title: "Dune", status: "Terminé", log: {}, an: "2021", par: "Denis Villeneuve" },
        { type: "Film", title: "Memento", status: "Terminé", log: {}, an: "2000", par: "Christopher Nolan" },
      ],
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, lib }),
      noms = async () =>
        (await page.locator(".vu > span:not(.tas-de-pochettes):not(.affiche)").allInnerTexts()).map(t => t.trim());
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    // Les films gardent leur ordre : on ne les regroupe que si on le demande.
    await page.click('.rayons >> text="Films"');
    assert.deepEqual(await noms(), ["Tenet", "Dune", "Memento"]);
    await musique(page, "Albums");
    await page.locator('.titre-a-menu:has-text("Écoutés") em:text-is("6")').waitFor();
    // Seul Gojira a deux albums ; sans artiste connu, à la fin.
    assert.deepEqual(await noms(), ["Venom", "Gojira", "Nevermind", "Iowa", "Sans nom"]);
    const gojira = page.locator('.personne [aria-expanded]:has-text("Gojira")');
    assert.match(await gojira.innerText(), /2 albums · ★\s4,5/);
    await gojira.click();
    assert.deepEqual(
      (await page.locator(".ses-oeuvres b").allInnerTexts()).map(t => t.trim()),
      ["Magma", "Fortitude"],
    );
    // Sa fiche s'ouvre ; refermée, l'artiste est toujours ouvert.
    await page.click('.ses-oeuvres button:has-text("Fortitude")');
    await page.locator('.card .book:has-text("Fortitude")').waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator(".card").waitFor({ state: "detached" });
    assert.equal(await gojira.getAttribute("aria-expanded"), "true");
    // En grille : une pile, et la même ouverture.
    await page.click('[aria-label="Voir en grille"]');
    await gojira.click();
    await gojira.click();
    await page.locator(".par-personne.grille .ses-oeuvres").waitFor();
    const large = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(large <= 0, "la grille déborde");
    await page.click('[aria-label="Voir en liste"]');
    // Par année, chaque album de 2021 est là, seul, sous son année.
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('.filtres .chip:text-is("Année")');
    assert.deepEqual(await noms(), ["Fortitude", "Sans nom", "Magma", "Venom", "Iowa", "Nevermind"]);
    assert.equal((await page.locator(".par-annee h4").first().innerText()).trim(), "2021 · 2 albums");
    // Le choix est propre au rayon, et il reste.
    await page.click('.rayons >> text="Films"');
    assert.deepEqual(await noms(), ["Tenet", "Dune", "Memento"]);
    await page.click('[aria-label="Filtrer et trier"]');
    await page.click('.filtres .tri .chip:text-is("Réalisateur")');
    assert.deepEqual(await noms(), ["Christopher Nolan", "Dune"]);
    await musique(page, "Albums");
    await page.locator(".par-annee").first().waitFor();
    await page.context().close();
  }

  /** Mes artistes et mes étagères : une note suffit pour entrer, un rang choisi ne bouge plus. */
  async function vitrine() {
    const album = (title, par, plus = {}) => ({ type: "Album", title, status: "Terminé", log: {}, par, ...plus }),
      lib = [
        ...[album("Magma", "Gojira", { top: 1 }), album("Lateralus", "Tool"), album("Iowa", "Slipknot")],
        { type: "Film", title: "Tenet", status: "Terminé", log: {}, top: 1 },
      ],
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, lib });
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Albums");
    const noter = async (titre, touche) => {
      await page.click(`.vu:has-text("${titre}")`);
      await page.click('.deplier:has-text("Mon avis sur")');
      await page.locator('[aria-label^="Ma note pour"]').focus();
      for (const t of touche) await page.keyboard.press(t);
      await page.click('.card >> text="Fermer"');
      await page.locator(".card").waitFor({ state: "detached" });
    };
    await noter("Magma", ["End", "ArrowLeft"]);
    await noter("Lateralus", ["End"]);
    const a = (await garde(page)).artistes;
    assert.deepEqual([a.gojira.note, a.tool.note], [4.5, 5]);
    await page.click('[aria-label="Hall of Fame"]');
    const ronds = async () =>
      (await page.locator(".ronde .expose").evaluateAll(l => l.map(b => b.ariaLabel))).map(
        x => x.split(" : ")[1] ?? "",
      );
    assert.deepEqual(await ronds(), ["Tool", "Gojira", "", "", ""]);
    // Un rang choisi passe devant la note.
    await page.click(".ronde .expose >> nth=1");
    await page.click('.rangs .chip:text-is("1")');
    await page.click('.card >> text="Fermer"');
    assert.deepEqual(await ronds(), ["Gojira", "Tool", "", "", ""]);
    // Retour depuis un album ouvert chez l'artiste ramène à l'artiste.
    await page.click(".ronde .expose >> nth=0");
    await page.click('.card .grille button:has-text("Magma")');
    await page.locator('.card .book:has-text("Magma")').waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator('.tete-d-artiste:has-text("Gojira")').waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator(".card").waitFor({ state: "detached" });
    // Le portrait de goûts ramène à la vitrine.
    await page.click('[aria-label="Mon portrait de goûts"]');
    await page.locator('h1:text-is("Hall of Fame")').waitFor({ state: "detached" });
    await page.click("#back");
    await page.locator('h1:text-is("Hall of Fame")').waitFor();
    // Déjà premier, mis deuxième : on demande, et les deux échangent leur place.
    await page.click('.expose[aria-label="Albums, 1 : Magma"]');
    await page.click('.card >> text="Fermer"');
    await page.click('.expose[aria-label="Albums, 2"]');
    await page.click('.card .vu:has-text("Lateralus")');
    await page.click('.nom-de-l-etagere:has-text("Albums")');
    await page.click(".m2 .socle");
    await page.click('.card .vu:has-text("Magma")');
    await page.locator('h3:has-text("Magma est déjà 1er")').waitFor();
    // Retour revient à la liste, sans rien changer.
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.click('.card .vu:has-text("Magma")');
    await page.click('text="Échanger"');
    await page.locator('.m1:has-text("Lateralus")').waitFor();
    assert.deepEqual(
      (await garde(page)).lib.filter(o => o.type == "Album").map(o => o.top),
      [2, 1, undefined],
    );
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    // Cachée, l'étagère s'en va ; grandes, les titres s'écrivent. Les deux se retrouvent à la prochaine ouverture.
    await page.click('[aria-label="Taille et choix des étagères"]');
    await page.click('.reglages-de-vitrine .chip:text-is("Animés")');
    await page.click('.reglages-de-vitrine .chip:text-is("Grandes")');
    await page.locator('.grande-etagere small:text-is("Tenet")').waitFor();
    assert.equal(await page.locator('.nom-de-l-etagere:text-is("Animés")').count(), 0);
    assert.deepEqual((await garde(page)).vitrine, ["Animé"]);
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await page.click('[aria-label="Hall of Fame"]');
    await page.locator(".vitrine.taille-3").waitFor();
    await page.context().close();
  }

  /** Choisir plusieurs titres : un artiste d'un coup, ce qui est noté se demande, et tout se rattrape. */
  async function choisir() {
    const album = (title, par, plus = {}) => ({ type: "Album", title, status: "Terminé", log: {}, par, ...plus }),
      lib = [
        ...[album("Magma", "Gojira", { note: 4 }), album("Lateralus", "Tool"), album("Fortitude", "Gojira")],
        ...[album("Iowa", "Slipknot"), album("Nevermind", "Nirvana")],
      ],
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, lib }),
      titres = async () => (await garde(page)).lib.map(o => o.title + (o.status == "Terminé" ? "" : " ?"));
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Albums");
    const tenir = async nom => {
      // Un appui long : sur la machine d'essai, le clic droit fait la même chose.
      await page.locator(`.vu:has-text("${nom}")`).click({ button: "right" });
      await page.click('.card >> text="En choisir plusieurs"');
      await page.locator(".barre-de-choix").waitFor();
    };
    await tenir("Iowa");
    await page.click('.prendre-tout[aria-label="Tout prendre : Gojira"]');
    await page.locator('h1:text-is("Choix : 3")').waitFor();
    await page.click(".barre-de-choix .danger");
    await page.click('.barre-de-choix >> text="Garder ceux-là, supprimer 2"');
    assert.deepEqual(await titres(), ["Magma", "Lateralus", "Nevermind"]);
    await page.click('.repris >> text="Annuler"');
    assert.deepEqual(await titres(), ["Magma", "Lateralus", "Fortitude", "Iowa", "Nevermind"]);
    // Retour quitte le choix avant la page.
    await tenir("Iowa");
    await page.click("#back");
    await page.locator(".barre-de-choix").waitFor({ state: "detached" });
    await page.locator('h1:text-is("Bibliothèque")').waitFor();
    await tenir("Iowa");
    await page.click('.vu:has-text("Nevermind")');
    await page.click('.barre-de-choix >> text="À écouter"');
    assert.deepEqual(await titres(), ["Magma", "Lateralus", "Fortitude", "Iowa ?", "Nevermind ?"]);
    await page.context().close();
  }

  /** Les morceaux : écoutés ou joués, une seule fiche ; un instrument, ses cordes, son accordage ; la pratique du soir. */
  async function morceaux() {
    const jourDans = n => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      },
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        {
          ...journal,
          morceaux: [
            {
              id: "v",
              t: "Nothing Else Matters",
              par: "Metallica",
              j: [{ i: "", n: 3 }],
              log: { [jourDans(-40)]: 20 },
            },
          ],
        },
      ),
      lus = async () => (await garde(page)).morceaux;
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Titres");
    await chercher(page, "Time");
    await page.click('.recherche-ouverte >> text="Ajouter"');
    await page.locator('[role="dialog"] h3:text-is("Time")').waitFor();
    await page.click('[role="dialog"] .rangs .chip:text-is("1")');
    await page.fill('textarea[aria-label="Ce qu\'il me rappelle"]', "La fin du film");
    // Il se joue aussi : la même fiche, des deux côtés.
    await page.click(".aussi-de-l-autre-cote");
    await page.click('[role="dialog"] >> text="Fermer"');
    let m = (await lus()).find(m => m.t == "Time");
    assert.deepEqual([m.e, m.top, m.x, m.j], [true, 1, "La fin du film", [{ i: "", n: 0 }]]);
    await musique(page, "Je joue");
    // Laissé de côté depuis plus d'un mois : c'est lui qu'on propose.
    await page.locator('.ce-soir:has-text("Nothing Else Matters")').waitFor();
    await page.click('text="Ajouter un instrument"');
    await page.click('[role="dialog"] .chip:text-is("7")');
    await page.fill('[aria-label="Son nom (facultatif)"]', "Ma 7 cordes");
    await page.setInputFiles('[role="dialog"] input[type="file"]', SITE + "/icone-180.png");
    await page.locator(".photo-d-instrument img").waitFor();
    await page.click('[role="dialog"] >> text="Valider"');
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    const [instrument] = (await garde(page)).instruments;
    assert.deepEqual([instrument.s, instrument.nom, instrument.cordes], ["Guitare électrique", "Ma 7 cordes", 7]);
    await page.click('.un-morceau:has-text("Time")');
    await page.click('[role="dialog"] .chip:text-is("Ma 7 cordes")');
    await page.click(".accordage-choisi");
    // La liste s'ouvre sur sept cordes ; on y cherche un nom, ou des notes dites en français.
    assert.equal(await page.locator(".cordes-a-la-main > div").count(), 7);
    await page.fill('[aria-label="Chercher un accordage"]', "drop a");
    assert.deepEqual(
      (await page.locator(".ligne-d-accordage > span:first-child").allInnerTexts()).map(t => t.trim()),
      ["Drop A", "Drop A♭"],
    );
    await page.fill('[aria-label="Chercher un accordage"]', "la mi la ré sol si mi");
    await page.click('.ligne-d-accordage:has-text("Drop A")');
    await page.locator('.accordage-choisi b:text-is("A E A D G B E")').waitFor();
    // Corde par corde, d'un demi-ton.
    await page.click(".accordage-choisi");
    await page.click('.cordes-a-la-main > div >> nth=0 >> [aria-label="Un demi-ton plus bas"]');
    await page.click('[role="dialog"] >> text="Garder"');
    await page.locator('.accordage-choisi:has-text("A♭ E A D G B E")').waitFor();
    await page.click('.niveaux >> text="J\'apprends"');
    // Retour enlève une couche : la liste, puis la fiche.
    await page.click(".accordage-choisi");
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator(".accordage-choisi").waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    await page.click('[aria-label="Voir en liste serrée"]');
    await page.locator('.un-morceau.serre:has-text("A♭EADGBE")').waitFor();
    // Le soir, dans Loisirs : les morceaux se touchent, le temps se partage.
    await page.click('nav [aria-label="Accueil"]');
    await page.click('.tile:has-text("Découvertes")');
    await page.click('.chip:text-is("Pratique")');
    await page.click('.oeuvre-du-jour .chip:text-is("Time")');
    await page.click('.oeuvre-du-jour .chip:text-is("Nothing Else Matters")');
    await page.click('.oeuvre-du-jour .chip:text-is("30 min")');
    const jour = jourDans(0);
    assert.deepEqual(
      (await lus()).map(m => m.log?.[jour]),
      [15, 15],
    );
    assert.match((await garde(page)).d[jour].loi["Artiste, album, commentaire"], /Time, Nothing Else Matters/);
    // Supprimés d'un côté, ils restent de l'autre ; et l'on peut revenir.
    await page.click('nav [aria-label="Bibliothèque"]');
    await page.locator('.un-morceau:has-text("Time")').click({ button: "right" });
    await page.click(".barre-de-choix .danger");
    m = (await lus()).find(m => m.t == "Time");
    assert.deepEqual([m.e, m.j], [true, undefined]);
    await page.click('.repris >> text="Annuler"');
    assert.ok((await lus()).find(m => m.t == "Time").j);
    await page.context().close();
  }

  /** L'arbre : trois choses à dire, et le reste se déduit, même quand la famille s'est recomposée. */
  async function famille() {
    const qui = (name, g, plus = {}) => ({ name, rel: "Famille proche", g, ...plus }),
      people = [
        qui("Hélène", "f", {
          ...{ role: "Mère", anniv: "1962-04-18", parents: ["Jeanne"] },
          couples: [{ avec: "Philippe" }, { avec: "Bernard", fini: true }],
        }),
        ...[qui("Bernard", "h"), qui("Philippe", "h"), qui("Jeanne", "f", { ne: 1938 })],
        ...[qui("Marc", "h", { parents: ["Jeanne"] }), qui("Camille", "f", { parents: ["Marc"] })],
        ...[
          qui("Hugo", "h", { parents: ["Hélène", "Philippe"] }),
          qui("Julie", "f", { parents: ["Hélène", "Bernard"] }),
        ],
        ...[qui("Paul", "h", { anniv: "1931-05-02", mort: "2009" }), qui("Odile", "f", { rel: "Amis" })],
      ],
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        { ...journal, people, moi: { parents: ["Hélène", "Bernard"] } },
      ),
      gens = async () => (await garde(page)).people,
      retour = () => page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.click(".start");
    await page.click('nav [aria-label="Cercle"]');
    await page.click('.segment >> text="Arbre"');
    const dits = () => page.locator(".visage").evaluateAll(l => l.map(g => g.getAttribute("aria-label")).sort());
    assert.deepEqual(await dits(), [
      ...["Bernard, Ton père", "Camille, Ta cousine", "Hugo, Ton demi-frère", "Hélène, Ta mère"],
      ...["Jeanne, Ta grand-mère maternelle", "Julie, Ta sœur", "Marc, Ton oncle", "Moi", "Philippe, Ton beau-père"],
    ]);
    // Deux visages ne se couvrent jamais.
    const proches = await page.locator(".visage circle").evaluateAll(l => {
      const b = l.map(c => c.getBoundingClientRect());
      return b.some((x, i) => b.some((y, k) => k > i && Math.hypot(x.x - y.x, x.y - y.y) < x.width));
    });
    assert.equal(proches, false);
    // Paul n'est relié à personne : il attend, et se place depuis sa fiche.
    await page.click('.a-placer button:has-text("Paul")');
    await page.click('[role="dialog"] >> text="Modifier"');
    await page.click('[aria-label="Ajouter un enfant"]');
    await page.click('.choisir-quelquun .chip:text-is("Bernard")');
    await page.click('[aria-label="Ajouter un couple"]');
    await page.fill('[aria-label="Un prénom, connu ou nouveau"]', "Yvette");
    await page.click('text="Ajouter Yvette (elle)"');
    // Yvette est en couple avec Paul, mais rien ne dit qu'elle est la mère de Bernard : on le demande.
    await page.locator('.supposition:has-text("Bernard est aussi l\'enfant de Yvette")').waitFor();
    await page.click('.supposition .chip:text-is("Non")');
    await page.locator(".supposition").waitFor({ state: "detached" });
    await page.click('[role="dialog"] >> text="Valider"');
    assert.ok((await dits()).includes("Paul, Ton grand-père paternel"));
    assert.deepEqual((await gens()).find(p => p.name == "Bernard").parents, ["Paul"]);
    // Un nom changé l'est aussi dans l'arbre.
    await page.locator('.visage[aria-label^="Jeanne"]').dispatchEvent("click");
    await page.click('[role="dialog"] >> text="Modifier"');
    await page.click("text=Plus d’infos");
    await page.fill('[aria-label="Prénom"]', "Jeannette");
    await page.locator('[aria-label="Prénom"]').blur();
    assert.deepEqual((await gens()).find(p => p.name == "Marc").parents, ["Jeannette"]);
    await retour();
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    // Les âges : la mort donne ses dates, et plus d'anniversaire à souhaiter.
    await page.click('.segment >> text="Âges"');
    await page.locator('.ligne-de-personne:has-text("Paul"):has-text("1931 – 2009")').waitFor();
    assert.match(await page.locator(".ages > p").innerText(), /Hélène/);
    // Cacher garde la fiche et l'arbre ; supprimer se rattrape, liens compris.
    await page.click('.segment >> text="Carte"');
    await page.click('.legend >> text="Choisir"');
    await page.click('.legend .chip:has-text("Amis 1")');
    await page.click('.barre-de-choix >> text="Cacher"');
    assert.equal(await page.locator('.node[aria-label^="Odile"]').count(), 0);
    assert.equal((await gens()).find(p => p.name == "Odile").cache, true);
    await page.click('.legend >> text="Choisir"');
    await page.locator('.node[aria-label^="Hélène"]').dispatchEvent("click");
    await page.click(".barre-de-choix .danger");
    assert.deepEqual((await garde(page)).moi.parents, ["Bernard"]);
    await page.click('.annuler >> text="Annuler"');
    assert.deepEqual((await garde(page)).moi.parents, ["Hélène", "Bernard"]);
    await page.click('.segment >> text="Âges"');
    await page.click('.hors-de-la-carte >> text="Sur la carte"');
    assert.equal((await gens()).find(p => p.name == "Odile").cache, undefined);
    await page.context().close();
  }

  /** Relier en glissant : sur la carte, dans l'arbre, et d'un cadre à l'autre dans une fiche. */
  async function glisser() {
    const qui = (name, plus = {}) => ({ name, rel: "Famille proche", ...plus }),
      people = [
        ...[
          qui("Hélène", { g: "f" }),
          qui("Bernard", { g: "h" }),
          qui("Julie", { g: "f", parents: ["Hélène", "Bernard"] }),
        ],
        ...[qui("Thomas", { g: "h" }), qui("Léo", { g: "h" }), qui("Nora", { g: "f" })],
        { name: "Karim", rel: "Amis" },
      ],
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        { ...journal, mouv: "encre", people, moi: { parents: ["Hélène", "Bernard"] } },
      ),
      qui_ = async nom => (await garde(page)).people.find(p => p.name == nom),
      milieu = async cible => {
        const b = await placeDe(page.locator(cible).first());
        return [b.x + b.width / 2, b.y + b.height / 2];
      },
      /** attente : un appui long avant de bouger. */
      tirer = async (de, vers, attente) => {
        const [x, y] = await milieu(de);
        await page.mouse.move(x, y);
        await page.mouse.down();
        if (attente) await page.waitForTimeout(600);
        else await page.mouse.move(x, y - 30, { steps: 3 });
        // Sur la carte, la corbeille dit que la bulle est vraiment prise.
        if (attente && de.startsWith(".node")) await page.locator(".corbeille").waitFor();
        const [a, b] = await milieu(vers);
        await page.mouse.move(a, b, { steps: 6 });
        // Le temps qu'un doigt met à se lever : la cible s'éclaire, puis on lâche.
        await page.waitForTimeout(150);
        await page.mouse.up();
      };
    await page.click(".start");
    await page.click('nav [aria-label="Cercle"]');
    // La carte : Thomas, lâché sur Julie, devient sa moitié.
    await tirer('.node[aria-label^="Thomas"] .base', '.node[aria-label^="Julie"] .base', true);
    await page.click('.quel-lien >> text="Son compagnon"');
    await page.click('[role="dialog"] >> text="Valider"');
    assert.deepEqual((await qui_("Julie")).couples, [{ avec: "Thomas" }]);
    await page.click('.annuler >> text="Annuler"');
    assert.equal((await qui_("Julie")).couples, undefined);
    await tirer('.node[aria-label^="Thomas"] .base', '.node[aria-label^="Julie"] .base', true);
    await page.click('.quel-lien >> text="Son compagnon"');
    await page.click('[role="dialog"] >> text="Valider"');
    // De près, ma génération est sur une ligne, et mes parents sur une autre.
    await page.click('[aria-label="Zoomer"]');
    const haut = async nom => Math.round((await milieu(`.node[aria-label^="${nom}"] .base`))[1]);
    assert.ok(Math.abs((await haut("Hélène")) - (await haut("Bernard"))) < 14);
    assert.ok((await haut("Julie")) - (await haut("Hélène")) > 80);
    assert.equal(await page.locator('.sols[aria-hidden] text:text-is("Ma génération")').count(), 1);
    await page.click('[aria-label="Tout revoir"]');
    // L'arbre : Léo, lâché entre Julie et Thomas, est leur enfant ; Nora, sur Julie, reste à dire.
    await page.click('.segment >> text="Arbre"');
    const [x, y] = await milieu('.a-placer button:has-text("Léo")');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 40, { steps: 4 });
    const [a, b] = await milieu('.entre-deux[data-cible*="Thomas"]');
    await page.mouse.move(a, b, { steps: 6 });
    await page.locator('.vers-qui:has-text("Léo : l\'enfant de")').waitFor();
    await page.mouse.up();
    assert.deepEqual((await qui_("Léo")).parents.toSorted(), ["Julie", "Thomas"]);
    await tirer('.a-placer button:has-text("Nora")', '.visage[aria-label^="Julie"] circle');
    await page.click('.quel-lien >> text="Sa fille"');
    await page.click('[role="dialog"] .chip:text-is("Je ne sais pas")');
    await page.click('[role="dialog"] >> text="Valider"');
    assert.deepEqual((await qui_("Nora")).parents, ["Julie"]);
    // Dans la fiche de Julie, Nora passe du cadre « pas encore dit » à celui de Thomas.
    await page.locator('.visage[aria-label^="Julie"]').dispatchEvent("click");
    await page.click('text="Un lien est faux ?"');
    await page
      .locator('.zone-d-enfants:has-text("Autre parent pas encore dit") .chip:has-text("Nora")')
      .scrollIntoViewIfNeeded();
    await tirer('.zone-d-enfants .chip:has-text("Nora")', '.zone-d-enfants:has-text("Avec Thomas") b');
    assert.deepEqual((await qui_("Nora")).parents, ["Julie", "Thomas"]);
    await page.click('[role="dialog"] >> text="Valider"');
    // Des frères et sœurs à la suite, sans rouvrir le champ ni connaître leurs parents.
    await page.locator('.visage[aria-label^="Bernard"]').dispatchEvent("click");
    await page.click('[role="dialog"] >> text="Modifier"');
    await page.click('[aria-label="Ajouter un frère ou une sœur"]');
    for (const [nom, mot] of [
      ["Odile", "elle"],
      ["Serge", "lui"],
    ]) {
      await page.fill('[aria-label="Un prénom, connu ou nouveau"]', nom);
      await page.click(`text="Ajouter ${nom} (${mot})"`);
    }
    assert.equal(await page.evaluate(() => document.activeElement.placeholder), "Le suivant ?");
    await page.click('.choisir-quelquun >> text="Terminé"');
    await page.click('[role="dialog"] >> text="Valider"');
    const dits = await page.locator(".visage").evaluateAll(l => l.map(g => g.getAttribute("aria-label")));
    for (const d of ["Odile, Ta tante", "Serge, Ton oncle", "Nora, Ta nièce"])
      assert.ok(dits.includes(d), d + " ? " + dits);
    // Un parent trouvé vaut pour toute la fratrie.
    await page.locator('.visage[aria-label^="Odile"]').dispatchEvent("click");
    await page.click('[role="dialog"] >> text="Modifier"');
    await page.click('[aria-label="Ajouter un parent"]');
    await page.fill('[aria-label="Un prénom, connu ou nouveau"]', "Yvette");
    await page.click('text="Ajouter Yvette (elle)"');
    await page.click('[role="dialog"] >> text="Valider"');
    for (const nom of ["Bernard", "Serge", "Odile"]) assert.deepEqual((await qui_(nom)).parents, ["Yvette"]);
    // Les âges défilent dans leur cadre : tracé à l'encre, il ne part pas avec la liste.
    await page.click('.segment >> text="Âges"');
    await page.locator(".ages").evaluate(e => (e.scrollTop = 200));
    assert.equal(await page.locator(".hud").evaluate(e => ((e.scrollTop = 200), e.scrollTop)), 0);
    assert.ok((await page.locator(".ages").evaluate(e => e.scrollTop)) > 50);
    await page.context().close();
  }

  /** Les amis, du plus proche au plus lointain, et leurs enfants sous eux. */
  async function pyramide() {
    const qui = (name, rel, plus = {}) => ({ name, rel, ...plus }),
      people = [
        ...[qui("Luc", "Connaissances"), qui("Inès", "Amis"), qui("Hugo", "Amis"), qui("Karim", "Meilleurs amis")],
        ...[qui("Marie", "Amis proches", { couples: [{ avec: "Titouan" }] }), qui("Titouan", "Amis proches")],
        ...[qui("Charlotte", "Amis proches"), qui("Théo", "Amis proches")],
      ],
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, people }),
      boite = async nom => {
        const b = await page.locator(`.node[aria-label^="${nom}"] .base`).boundingBox();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, l: b.width };
      };
    await page.click(".start");
    await page.click('nav [aria-label="Cercle"]');
    const hauteurs = [];
    for (const nom of ["Karim", "Théo", "Inès", "Luc"]) hauteurs.push((await boite(nom)).y);
    assert.deepEqual(
      hauteurs,
      hauteurs.toSorted((a, b) => a - b),
    );
    // Lâchée juste sous ses parents, elle devient leur enfant, même si l'étage suivant est tout près.
    const [c, m, t] = [await boite("Charlotte"), await boite("Marie"), await boite("Titouan")];
    assert.ok(Math.hypot(m.x - t.x, m.y - t.y) > m.l, "Marie et Titouan se chevauchent");
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.move((m.x + t.x) / 2, (m.y + t.y) / 2 + 40, { steps: 6 });
    await page.locator('.vers-qui:has-text("Charlotte : l\'enfant de")').waitFor();
    await page.mouse.up();
    const la = (await garde(page)).people.find(p => p.name == "Charlotte");
    assert.deepEqual(la.parents.toSorted(), ["Marie", "Titouan"]);
    await page.locator('[aria-label="Zoomer"]').dispatchEvent("click");
    const [c2, m2, t2, i2] = [
      await boite("Charlotte"),
      await boite("Marie"),
      await boite("Titouan"),
      await boite("Inès"),
    ];
    assert.ok(c2.y > m2.y && c2.y < i2.y && c2.l < m2.l, "Charlotte sous ses parents, en plus petit");
    assert.ok(Math.abs(c2.x - (m2.x + t2.x) / 2) < 6);
    assert.deepEqual(await page.locator(".sols text").allTextContents(), [
      ...["Ma génération", "Meilleurs amis", "Amis proches", "Amis", "Connaissances"],
    ]);
    // L'enfant d'amis, ajouté depuis leur fiche, n'entre pas dans ma famille.
    await page.mouse.click(m2.x, m2.y);
    await page.click('text="Un lien est faux ?"');
    await page.click('.zone-d-enfants:has-text("Avec Titouan") [aria-label="Ajouter un enfant"]');
    await page.fill('[aria-label="Un prénom, connu ou nouveau"]', "Jules");
    await page.click('text="Ajouter Jules (lui)"');
    assert.equal((await garde(page)).people.find(p => p.name == "Jules").rel, "Amis proches");
    await page.context().close();
  }

  /** Les playlists d'un fichier : ce qu'on devine, ce qu'on demande, et un second import qui n'apporte que du neuf. */
  async function tidal() {
    const code = id => ("ISRC" + id.toUpperCase()).padEnd(12, "0"),
      entete = '"Track name","Artist name","Album","Playlist name","Type","ISRC","Tidal - id"',
      ligne = (...x) => x.map(c => `"${c.replaceAll('"', '""')}"`).join(","),
      titre = (t, par, alb, liste, id) =>
        ligne(t, par, alb, liste, liste == "Favorites tracks" ? "Favorite" : "Playlist", code(id), id),
      a7x = ["Nightmare", "Afterlife", "Hail to the King"].map((t, i) =>
        titre(t, "Avenged Sevenfold", "Disque " + i, "A7X", "a" + i),
      ),
      fichier = lignes => ({
        name: "biblio.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("\ufeff" + lignes.join("\n")),
      }),
      premier = fichier([
        ...[entete, ...a7x],
        ...[
          titre("Stitch", "Wage War", "Deadweight", "Riffs", "r1"),
          titre("Hourglass", "Lamb of God", "Sacrament", "Riffs", "r2"),
        ],
        ...[
          titre("Arrival", "Hans Zimmer", "Film", "Soir", "s1"),
          titre("Dreams", "AURORA", "Infections", "Soir", "s2"),
        ],
        ...[
          titre("Alpha", "Un", "Alpha", "Favorites tracks", "f1"),
          titre("Bravo", "Deux", "Bravo", "Favorites tracks", "f2"),
        ],
        titre("Charlie", "Trois", "Charlie", "Favorites tracks", "f3"),
        ligne("City of Evil", "Avenged Sevenfold", "City of Evil", "Favorites albums", "Album", "", "x1"),
        ligne("Alpha (Deluxe Edition)", "Un", "Alpha (Deluxe Edition)", "Favorites albums", "Album", "", "x2"),
        ligne("Gojira", "", "", "Favorites artists", "Artist", "", "g"),
      ]),
      second = fichier([
        ...[entete, titre("Stitch", "Wage War", "Deadweight", "Riffs", "r1")],
        ...[
          titre("Hourglass", "Lamb of God", "Sacrament", "Riffs", "r2"),
          titre("Kid Ego", "Extreme", "II", "Riffs", "r3"),
        ],
        ...[
          titre("Arrival", "Hans Zimmer", "Film", "Soir", "s1"),
          titre("Dreams", "AURORA", "Infections", "Soir", "s2"),
        ],
        ...[
          titre("Alpha", "Un", "Alpha", "Favorites tracks", "f1"),
          titre("Delta", "Quatre", "Delta", "Favorites tracks", "f4"),
        ],
        titre("Charlie", "Trois", "Charlie", "Favorites tracks", "f3"),
        titre("Neuf", "Cinq", "Neuf", "Nouvelle", "n1"),
        ligne("City of Evil", "Avenged Sevenfold", "City of Evil", "Favorites albums", "Album", "", "x1"),
        ligne("Magma", "Gojira", "Magma", "Favorites albums", "Album", "", "x3"),
      ]),
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal),
      importer = async f => {
        await page.click("header .outil");
        await page.click('.facon:has-text("Importer mes playlists")');
        await page.setInputFiles('[aria-label="Choisir mon fichier"]', f);
      },
      titres = () =>
        page.locator(".titre-de-reserve button > span:not(.affiche)").evaluateAll(l => l.map(x => x.firstChild.data)),
      choix = nom => page.locator(`.ou-va:has(b:has-text("${nom}")) .chip.on`).innerText(),
      demandes = [];
    await page.route("https://coverartarchive.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.route("https://en.wikipedia.org/**", route =>
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: {} }),
    );
    await page.route("https://musicbrainz.org/**", route => {
      const headers = { "access-control-allow-origin": "*" },
        lot = new URL(route.request().url()).searchParams.get("query") ?? "";
      if (!lot.startsWith("isrc:")) return route.fulfill({ headers, json: {} });
      demandes.push(lot);
      if (demandes.length == 1) return route.fulfill({ status: 503, headers, body: "" });
      const disque = (code, title) => ({
        isrcs: [code],
        releases: [{ title, "release-group": { id: "g-" + code, "primary-type": "Album" } }],
      });
      return route.fulfill({
        headers,
        json: { recordings: [disque(code("f1"), "Alpha"), disque(code("f2"), "Bravo")] },
      });
    });
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Artistes");
    await importer({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("Titre\nDune") });
    await page.locator("text=Je ne reconnais pas ce fichier").waitFor();
    await page.setInputFiles('[aria-label="Choisir mon fichier"]', premier);
    // « A7X » est reconnue ; les deux autres se demandent, avec une première idée.
    await page.locator("text=1 playlist d'un seul artiste").waitFor();
    await page.locator('h3:text-is("2 où je ne suis pas sûr")').waitFor();
    assert.deepEqual([await choix("Riffs"), await choix("Soir")], ["J'aimerais les apprendre", "Une ambiance"]);
    // Rien n'est rangé avant la fin, et Retour revient d'un pas.
    await page.click('text="Continuer"');
    await page.locator('.une-piste:has-text("Alpha") >> text="Écouté"').waitFor();
    await page.locator('.une-piste:has-text("City of Evil") >> text="À écouter"').waitFor();
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    await page.locator(".ou-va").first().waitFor();
    assert.equal((await garde(page)).morceaux, undefined);
    await page.click('text="Continuer"');
    await page.click('text="Ranger tout ça"');
    await page.locator('.mur-d-artistes button:has-text("Avenged Sevenfold"):has-text("3 préférés")').waitFor();
    await page.locator('.mur-d-artistes button:has-text("Gojira")').waitFor();
    const lu = await garde(page);
    assert.deepEqual(
      lu.lib.map(o => [o.title, o.status, o.par]),
      [
        ["City of Evil", "À voir", "Avenged Sevenfold"],
        ["Alpha", "Terminé", "Un"],
      ],
    );
    assert.deepEqual(
      lu.morceaux.map(m => [m.t, m.j[0].n, m.e]),
      [
        ["Stitch", 0, undefined],
        ["Hourglass", 0, undefined],
      ],
    );
    // La page de l'artiste : ses préférés, et ce que j'en fais.
    await page.click('.mur-d-artistes button:has-text("Avenged Sevenfold")');
    await page.click('.titre-de-reserve button:has-text("Nightmare")');
    await page.click('.ce-que-j-en-fais >> text="J\'apprends"');
    assert.equal((await garde(page)).morceaux.find(m => m.t == "Nightmare").j[0].n, 1);
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    // Likes : on en retire deux, on se ravise, puis un seul.
    await laVue(page, "Titres");
    await leChoix(page, "Likes");
    assert.deepEqual(await titres(), ["Alpha", "Bravo", "Charlie"]);
    // Les pochettes : tous les codes partent ensemble, et un refus de la base n'arrête rien.
    await page.click('text="Chercher en ligne"');
    await page.locator('.titres-en-grille button:has-text("Alpha") img').waitFor();
    await page.locator('.titres-en-grille button:has-text("Bravo") img').waitFor();
    assert.ok(/ISRCF10+ .*ISRCA00+/.test(demandes.at(-1)), "ce qu'on regarde d'abord, puis le reste : " + demandes);
    assert.equal(new Set(demandes).size, 1);
    await page.click('[aria-label="Voir en liste"]');
    assert.deepEqual(await titres(), ["Alpha", "Bravo", "Charlie"]);
    await page.locator('.titres-en-liste button:has-text("Alpha") img').waitFor();
    // Rester appuyé sur le dessin doré, glisser, lâcher : la vue change sans second toucher.
    const milieu = async x => {
      const b = await page.locator(x).boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
    };
    await milieu(".dessin.dore");
    await page.mouse.down();
    await milieu('[data-vue="albums"]');
    await page.locator('[data-vue="albums"].vise').waitFor();
    await page.mouse.up();
    await page.locator('.titre-a-menu:has-text("Écoutés")').waitFor();
    assert.equal(await page.locator(".menu-flottant").count(), 0);
    // Lâché ailleurs, il se referme et rien ne change.
    await milieu(".dessin.dore");
    await page.mouse.down();
    await page.mouse.move(40, 600, { steps: 5 });
    await page.mouse.up();
    assert.equal(await page.locator(".menu-flottant").count(), 0);
    await page.locator('.titre-a-menu:has-text("Écoutés")').waitFor();
    await laVue(page, "Titres");
    await leChoix(page, "Likes");
    const retirer = async noms => {
      await page.click('.tete-de-liste [aria-label="En choisir plusieurs"]');
      for (const n of noms) await page.click(`.titre-de-reserve button:has-text("${n}")`);
      await page.click(".barre-de-choix .danger");
    };
    await retirer(["Alpha", "Charlie"]);
    assert.deepEqual(await titres(), ["Bravo"]);
    await page.click('.repris >> text="Annuler"');
    assert.deepEqual(await titres(), ["Alpha", "Bravo", "Charlie"]);
    await retirer(["Charlie"]);
    // Un morceau supprimé ne doit pas revenir non plus.
    await laVue(page, "Je joue");
    await page.locator('.un-morceau:has-text("Hourglass")').click({ button: "right" });
    await page.click(".barre-de-choix .danger");
    // On pioche dans une playlist, et l'on écrit un titre sans attendre.
    await page.click('text="Dans une playlist"');
    await page.click('.a-piocher >> text="Soir"');
    await page.click('[role="dialog"] .une-piste:has-text("Arrival")');
    await page.fill('[aria-label="Chercher, ou écrire un titre"]', "Inédit");
    await page.click('[role="dialog"] >> text="Ajouter"');
    await page.click('[role="dialog"] >> text="Terminé · 2 ajoutés"');
    // Un mois plus tard, après avoir fermé l'app.
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Titres");
    await importer(second);
    await page.locator(".ce-qui-a-change li").nth(3).waitFor();
    const bilan = await page.locator(".ce-qui-a-change li").allInnerTexts();
    assert.deepEqual(
      bilan.map(x => x.trim()),
      [
        ...["2 titres de plus dans tes playlists", "1 titre n'y est plus : il la quitte ici aussi"],
        ...["1 playlist à ranger", "1 album à ranger"],
      ],
    );
    // « A7X » manque à ce fichier : on choisit de la garder.
    await page.click('.chip:text-is("Les garder")');
    await page.click('text="Continuer"');
    assert.equal(await page.locator(".ou-va").count(), 1);
    await page.click('.ou-va .chip:text-is("Je les adore")');
    await page.click('text="Continuer"');
    await page.click('text="Ranger tout ça"');
    await leChoix(page, "Likes");
    assert.deepEqual(await titres(), ["Alpha", "Delta"]);
    const fin = await garde(page),
      joues = fin.morceaux.filter(m => m.j).map(m => m.t);
    assert.deepEqual(joues.toSorted(), ["Arrival", "Inédit", "Kid Ego", "Nightmare", "Stitch"]);
    assert.deepEqual(
      fin.morceaux.filter(m => m.e).map(m => m.t),
      ["Neuf"],
    );
    await laVue(page, "Artistes");
    await page.locator('.mur-d-artistes button:has-text("Avenged Sevenfold"):has-text("3 préférés")').waitFor();
    // Retirer un artiste laisse ses albums.
    await page.click('.tete-de-liste [aria-label="En choisir plusieurs"]');
    await page.click('.mur-d-artistes button:has-text("Avenged Sevenfold")');
    await page.click(".barre-de-choix .danger");
    assert.equal(await page.locator('.mur-d-artistes button:has-text("Avenged")').count(), 0);
    assert.ok((await garde(page)).lib.some(o => o.title == "City of Evil"));
    // Changer d'avis sur une playlist, plus tard.
    await page.click("header .outil");
    await page.click('.facon:has-text("Où vont mes playlists")');
    await page.click('.ou-va:has(b:has-text("Soir")) .chip:text-is("Ne pas ranger")');
    await page.click('text="Valider"');
    await page.locator(".importer").waitFor({ state: "detached" });
    assert.equal((await garde(page)).reserve.dest.Soir, "non");
    // Le même fichier, mais Tidal a changé tous ses numéros, et un titre y est deux fois : rien de neuf, et aucun doublon.
    const combien = async () => {
        const { morceaux, lib } = await garde(page);
        return [morceaux.length, lib.length];
      },
      deja = await combien(),
      autres = second.buffer
        .toString()
        .split("\n")
        .map((l, i) => (i ? l.replace(/"([a-z]\d)"$/, '"neuf-$1"') : l));
    await importer({
      ...second,
      buffer: Buffer.from([...autres, autres.find(l => /^"Delta"/.test(l)).replace("neuf-", "encore-")].join("\n")),
    });
    // Seule « A7X », gardée exprès la dernière fois, manque encore au fichier.
    await page.click('.chip:text-is("Les garder")');
    assert.equal(
      await page.locator('.ce-qui-a-change li:has-text("de plus"), .ce-qui-a-change li:has-text("à ranger")').count(),
      0,
    );
    await page.click('text="Continuer"');
    await page.locator(".importer").waitFor({ state: "detached" });
    await laVue(page, "Titres");
    await leChoix(page, "Likes");
    assert.deepEqual(await titres(), ["Alpha", "Delta"]);
    assert.deepEqual(await combien(), deja);
    await page.context().close();
  }

  /** Le téléphone et l'ordinateur écrivent chacun de leur côté, et se retrouvent par le fichier de la copie, en clair puis chiffré. */
  async function ordinateur() {
    const deTel = {
        ...journal,
        lib: [{ type: "Film", title: "Dune", status: "Terminé", log: {} }],
        d: { "2026-12-30": {} },
      },
      // Le fichier, tel que Drive le montre au téléphone ; l'ordinateur a le sien, dans son propre dossier.
      drive = { texte: "", date: 0 };
    deTel.d["2026-12-30"] = { men: { "Ce qui a compté": "La mer, ce matin" } };
    const contexteDuTel = { reducedMotion: "reduce", serviceWorkers: "block" },
      tel = await ouvrir(contexteDuTel, deTel, FAUX_TELEPHONE + "localStorage['nisshin2.echange'] = 1;"),
      pose = (texte, date = Date.now()) => Object.assign(drive, { texte, date });
    // Le faux téléphone apprend à écrire et à relire sa copie.
    await tel.exposeFunction("driveEcrire", texte => void pose(texte));
    await tel.exposeFunction("driveLire", () => drive);
    await tel.addInitScript(() => {
      let relue = 0;
      Object.assign(Telephone, {
        copieLieu: () => "Google Drive",
        copieEcrire: async texte => (await driveEcrire(texte), copie("ecrit", null)),
        copieRelire: async () => {
          const { texte, date } = await driveLire();
          if (date == relue) return copie("pareil", null);
          relue = date;
          copie("relu", texte);
        },
      });
    });
    await tel.reload();
    const attendre = async (quoi, fn) => {
      for (let n = 0; n < 60; n++) {
        // Le journal peut ne pas exister encore.
        if (await Promise.resolve(fn()).catch(() => false)) return;
        await new Promise(fin => setTimeout(fin, 150));
      }
      assert.fail("toujours pas : " + quoi);
    };
    await attendre("la première copie du téléphone", () => drive.texte.includes('"synchro"'));

    const pc = await ouvrir(
      {
        userAgent:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36",
        ...{ viewport: { width: 1720, height: 720 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
        ...{ reducedMotion: "reduce", serviceWorkers: "block" },
      },
      null,
      MOTEUR == "chromium"
        ? () => {
            const dossier = () => navigator.storage.getDirectory(),
              nom = ["nisshin-sauvegarde.json", { create: true }];
            FileSystemFileHandle.prototype.requestPermission = async () => "granted";
            FileSystemFileHandle.prototype.queryPermission = async () => "granted";
            window.showOpenFilePicker = async () => [await (await dossier()).getFileHandle(...nom)];
            window.lireIci = async () => (await (await (await dossier()).getFileHandle(...nom)).getFile()).text();
            window.poserIci = async texte => {
              const flux = await (await (await dossier()).getFileHandle(...nom)).createWritable();
              await flux.write(texte);
              await flux.close();
            };
          }
        : () => {},
    );
    // Dès la bienvenue, l'ordinateur propose de retrouver le journal du téléphone.
    const carte = pc.locator('section:has-text("Ton journal est sur ton téléphone ?")');
    await carte.waitFor();
    if (MOTEUR != "chromium") {
      await carte.locator("text=Ouvre cette page dans Chrome ou Edge").waitFor();
      await tel.context().close();
      return pc.context().close();
    }
    await pc.evaluate(t => poserIci(t), drive.texte);
    await carte.locator('text="Choisir ma copie"').click();
    await carte.locator("text=✓ Relié à nisshin-sauvegarde.json").waitFor();
    await attendre("le journal sur l'ordinateur", async () => (await garde(pc)).lib?.[0].title == "Dune");
    await pc.click("text=C'est parti");
    await pc.locator(".bureau").waitFor();

    // Chacun ajoute, et l'un efface, sans avoir vu l'autre.
    const change = (page, recette) =>
        page.evaluate(recette).then(async () => {
          await page.reload();
          await page.locator(".start, .bureau").first().waitFor();
        }),
      versPc = () => pc.evaluate(t => poserIci(t), drive.texte),
      versTel = async () => pose(await pc.evaluate(() => lireIci()));
    const ecrire = recette =>
      `(() => { const j = JSON.parse(localStorage["nisshin2.journal"]); (${recette})(j); localStorage["nisshin2.journal"] = JSON.stringify(j);
        localStorage["nisshin2.numero"] = +localStorage["nisshin2.numero"] + 9; localStorage["nisshin2.aCopier"] = localStorage["nisshin2.changeLe"] = Date.now(); })()`;
    await change(
      pc,
      ecrire(
        `j => { j.lib.unshift({ type: "Livre", title: "Écrit sur PC", status: "Terminé", log: {} }); j.d["2026-12-31"] = { men: { x: "pc" } }; }`,
      ),
    );
    await attendre("le fichier écrit par l'ordinateur", async () =>
      (await pc.evaluate(() => lireIci())).includes("Écrit sur PC"),
    );
    await change(
      tel,
      ecrire(
        `j => { j.lib = [{ type: "Album", title: "Écrit au téléphone", status: "Terminé", log: {} }]; j.d["2026-12-30"].men.y = "tel"; }`,
      ),
    );
    await attendre("le fichier écrit par le téléphone", () => drive.texte.includes("Écrit au téléphone"));
    // Le téléphone a recouvert le fichier sans voir ce que l'ordinateur avait écrit : rien ne doit s'en perdre.
    await versPc();
    const titres = async page =>
      (await garde(page)).lib
        .map(o => o.title)
        .sort()
        .join();
    await attendre(
      "les deux réunis sur l'ordinateur",
      async () => (await titres(pc)) == "Écrit au téléphone,Écrit sur PC",
    );
    await attendre("le fichier réuni", async () => /Écrit sur PC/.test(await pc.evaluate(() => lireIci())));
    await versTel();
    await tel.evaluate(() => window.revenir());
    await tel.click(".start");
    await tel.click('nav [aria-label="Réglages"]');
    await tel.click('.onglet:has-text("Données")');
    await tel.click('summary:has-text("Mon ordinateur")');
    await tel.click('text="Échanger maintenant"');
    await attendre(
      "les deux réunis sur le téléphone",
      async () => (await titres(tel)) == "Écrit au téléphone,Écrit sur PC",
    );
    const jt = await garde(tel),
      jp = await garde(pc);
    assert.deepEqual([jt.d["2026-12-31"].men.x, jt.d["2026-12-30"].men.y], ["pc", "tel"]);
    assert.deepEqual(jt.d, jp.d);
    // Sans rien de neuf, plus personne n'écrit : le fichier ne fait pas l'aller-retour sans fin.
    await new Promise(fin => setTimeout(fin, 1500));
    const fige = drive.date;
    await tel.click('text="Échanger maintenant"');
    await new Promise(fin => setTimeout(fin, 800));
    assert.equal(drive.date, fige);

    // Chiffré par le téléphone, comme le fait Coffre.java : l'ordinateur demande le mot de passe une fois, puis réécrit chiffré.
    const crypto = require("crypto"),
      sel = crypto.randomBytes(16),
      cle = crypto.pbkdf2Sync("karting-1234-nuit", sel, 600_000, 32, "sha256"),
      fermer = texte => {
        const iv = crypto.randomBytes(12),
          c = crypto.createCipheriv("aes-256-gcm", cle, iv),
          donnees = Buffer.concat([c.update(texte, "utf8"), c.final(), c.getAuthTag()]);
        return JSON.stringify({
          ...{ nisshin: "chiffre", version: 1, sel: sel.toString("base64") },
          ...{ iv: iv.toString("base64"), donnees: donnees.toString("base64") },
        });
      },
      ouvrirLeCoffre = texte => {
        const o = JSON.parse(texte),
          donnees = Buffer.from(o.donnees, "base64"),
          d = crypto.createDecipheriv("aes-256-gcm", cle, Buffer.from(o.iv, "base64"));
        d.setAuthTag(donnees.subarray(-16));
        return d.update(donnees.subarray(0, -16), undefined, "utf8") + d.final("utf8");
      };
    const clair = JSON.parse(drive.texte);
    clair.synchro = { ...clair.synchro, de: jt.de ?? "tel", n: 900, le: Date.now() };
    clair.lib.push({ type: "Film", title: "Secret", status: "Terminé", log: {} });
    await pc.evaluate(t => poserIci(t), fermer(JSON.stringify(clair)));
    await pc.reload();
    await pc.click('nav [aria-label="Réglages"]');
    await pc.click('.onglet:has-text("Données")');
    await pc.click('summary:has-text("Mon ordinateur")');
    for (const [code, attendu] of [
      ["pas-le-bon-du-tout", "text=Ce n'est pas le bon mot de passe."],
      ["karting-1234-nuit", "text=Dernier échange"],
    ]) {
      await pc.fill('[aria-label="Mot de passe de la copie"]', code);
      await pc.click('.chips >> text="Ouvrir"');
      await pc.locator(attendu).waitFor();
    }
    assert.ok((await titres(pc)).includes("Secret"));
    await change(pc, ecrire(`j => { j.d["2027-01-01"] = { men: { x: "chiffré" } }; }`));
    await attendre("le fichier réécrit, chiffré", async () => {
      const texte = await pc.evaluate(() => lireIci());
      return texte.includes('"chiffre"') && ouvrirLeCoffre(texte).includes("2027-01-01");
    });

    // La page s'étale : le menu est debout à gauche, les panneaux côte à côte, rien ne dépasse, et Échap fait Retour.
    const nav = await pc.locator("nav").boundingBox();
    assert.ok(nav.height > nav.width && nav.x < 40, "le menu n'est pas debout");
    // Le tableau de bord remplit l'écran : trois colonnes, le récit au clavier, et chaque tuile à un clic, d'où qu'on soit.
    const colonnes = await pc
      .locator(".bureau > div")
      .evaluateAll(l => l.map(x => x.getBoundingClientRect()).map(b => [b.x, b.right]));
    assert.equal(colonnes.length, 3);
    assert.ok(colonnes[0][0] < 300 && colonnes[2][1] > 1660, "le tableau de bord ne va pas d'un bord à l'autre");
    await pc.fill(".au-clavier textarea", "J'ai couru 30 minutes.");
    await pc.click('.au-clavier >> text="Ranger"');
    await pc.locator('h1:text-is("Raconte")').waitFor();
    await pc.locator("text=/couru/").first().waitFor();
    await pc.click('.lateral .tuile:has-text("Mental")');
    await pc.locator('h1:text-is("Mental")').waitFor();
    await pc.click('.lateral [aria-label="Tableau de bord"]');
    await pc.click('nav [aria-label="Réglages"]');
    await pc.click(".vers-le-guide");
    const places = () =>
      pc.locator(".page-guide > .panel").evaluateAll(l => l.map(x => Math.round(x.getBoundingClientRect().x)));
    await attendre("les colonnes du guide", async () => new Set(await places()).size == 3);
    const avant = await places();
    await pc.click(".sujet button >> nth=0");
    await new Promise(fin => setTimeout(fin, 300));
    assert.deepEqual(await places(), avant, "ouvrir un sujet change des panneaux de colonne");
    assert.ok((await pc.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await pc.keyboard.press("Escape");
    await pc.locator('h1:text-is("Réglages")').waitFor();
    // Une fiche s'ouvre dans un volet à droite, sur toute la hauteur ; Échap la referme.
    await pc.click('nav [aria-label="Bibliothèque"]');
    await pc.click('.rayons >> text="Musique"');
    await pc.click(".outil");
    const fiche = await pc.locator(".card").boundingBox();
    assert.ok(Math.round(fiche.x + fiche.width) == 1720 && Math.round(fiche.height) == 720, JSON.stringify(fiche));
    await pc.keyboard.press("Escape");
    await pc.locator(".card").waitFor({ state: "detached" });
    // Redevenue étroite, c'est la page du téléphone.
    await pc.setViewportSize({ width: 390, height: 800 });
    await attendre("le menu recouché", async () => {
      const b = await pc.locator("nav").boundingBox();
      return b.width > b.height;
    });
    assert.equal(await pc.locator("main").evaluate(m => m.style.gridTemplateColumns), "");
    await tel.context().close();
    await pc.context().close();
  }

  /** Les questions qui n'en appellent une autre que s'il le faut, la marche déjà comptée, et un bon moment passé par téléphone. */
  async function questions() {
    const jour = new Date().toLocaleDateString("sv"),
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        {
          ...journal,
          montre: { [jour]: { Pas: 8431 } },
          d: { [jour]: { spo: { Pas: 8431 }, men: { "Bien-être": ["Journal"] }, bil: { Éléments: ["Fierté"] } } },
        },
      ),
      tuile = async nom => {
        await page.click('nav [aria-label="Accueil"]');
        await page.click(`.tile:has-text("${nom}")`);
      },
      duJour = async () => (await garde(page)).d[jour];
    await page.click(".start");
    await tuile("Sommeil");
    const fatigue = page.locator('.lab:has-text("Fatigue au réveil")');
    assert.equal(await fatigue.count(), 0);
    await page.click('.chip:text-is("Fatigué")');
    await fatigue.waitFor();
    await page.locator('[aria-label^="Fatigue au réveil"]').first().focus();
    await page.keyboard.press("End");
    assert.equal((await duJour()).som["Fatigue au réveil"], 10);
    // Plus fatigué : la question s'en va, et sa note avec.
    await page.click('.chip:text-is("En forme")');
    await fatigue.waitFor({ state: "detached" });
    assert.equal((await duJour()).som["Fatigue au réveil"], undefined);
    await page.click('.chip:text-is("Migraine")');
    await page.click('.chip:text-is("Fort")');
    const { som } = await duJour();
    assert.deepEqual([som["Mal de tête au réveil"], som["Force du mal de tête"]], ["Migraine", "Fort"]);

    // La marche de la montre : la bulle ouvre sa fiche, déjà remplie, et n'en ajoute pas une seconde.
    await tuile("Santé");
    await page.click('.chip:text-is("Marche")');
    assert.equal(await page.inputValue('.oeuvre-du-jour [aria-label="Pas"]'), "8431");
    assert.equal(await page.locator('.rangees:has-text("Marche")').count(), 0);
    await page.click('.oeuvre-du-jour >> text="Valider"');
    // Rien de changé : elle reste celle de la montre, et aucune marche n'est dite.
    await page.locator('.rangees:has-text("de ta montre")').waitFor();
    assert.equal((await duJour()).spo.Marche, undefined);
    await page.click('.rangees button:has-text("Marche")');
    await page.fill('.oeuvre-du-jour [aria-label^="Durée marche"] >> nth=1', "40");
    await page.click('.oeuvre-du-jour >> text="Valider"');
    assert.equal(await page.locator(".rangees button:has-text('Marche')").count(), 1);
    await page
      .locator('.rangees button:has-text("8 431 pas"), .rangees button:has-text("8\u202f431 pas")')
      .first()
      .waitFor();
    assert.deepEqual([(await duJour()).spo.Marche, (await duJour()).spo.Pas], [true, 8431]);

    // Ce qui ne se propose plus reste lisible s'il a été dit, et s'enlève.
    await tuile("Mental");
    await page.click('text="Détails"');
    const bien = page.locator('.row:has(> .lab:has-text("Bien-être"))');
    assert.deepEqual(
      (await bien.locator(".chip").allInnerTexts()).map(t => t.trim()),
      ["Méditation", "Respiration", "Détente", "Temps pour moi", "Journal"],
    );
    await bien.locator('.chip:text-is("Journal")').click();
    assert.equal(await bien.locator(".chip").count(), 4);

    // Un moment de qualité, par appel : une seule ligne, et le Cercle sait que c'était au téléphone.
    await tuile("Relations");
    await page.click('.chip:text-is("Moment de qualité")');
    await page.click(".oeuvre-du-jour .personnes .chip >> nth=0");
    await page.click('.oeuvre-du-jour .chip:text-is("Appel")');
    await page.click('.oeuvre-du-jour >> text="Valider"');
    const vu = await garde(page);
    assert.equal(vu.meet[jour].length, 1);
    assert.equal(vu.meet[jour][0].how, "Appel");
    assert.deepEqual(vu.d[jour].soc.Interactions, ["Moment de qualité"]);
    await page.locator('.rangees button:has-text("Moment de qualité"):has-text("Appel")').waitFor();
    // « Éléments » ne se demande plus dans le bilan ; ce qui était écrit reste.
    await tuile("Quotidien");
    for (const details = page.locator('button:text-is("Détails")'); await details.count();)
      await details.first().click();
    assert.equal(await page.locator('.lab:text-is("Éléments")').count(), 0);
    assert.deepEqual((await duJour()).bil["Éléments"], ["Fierté"]);
    await page.context().close();
  }

  /** Vite : vingt albums et vingt groupes tiennent en quelques questions, et non en quarante. Un essai qui compte, pour que ça le reste. */
  async function vitesse() {
    const cors = { "access-control-allow-origin": "*" },
      vingt = Array.from({ length: 20 }, (_, i) => [
        "Disque " + "abcdefghijklmnopqrst"[i],
        "Groupe " + "abcdefghijklmnopqrst"[i],
      ]),
      demandes = { wikipedia: 0, albums: 0, pistes: 0 },
      image = "https://upload.wikimedia.org/essai.png";
    let refuse = true;
    const page = await ouvrir(
      { reducedMotion: "reduce", serviceWorkers: "block" },
      {
        ...journal,
        lib: vingt.map(([title, par]) => ({ type: "Album", title, par, status: "Terminé", log: {} })),
      },
      () => {
        localStorage["nisshin2.avecAffiches"] = "1";
      },
    );
    await page.route("https://en.wikipedia.org/**", route => {
      demandes.wikipedia++;
      if (refuse) return route.fulfill({ headers: cors, status: 429 });
      const titres = (new URL(route.request().url()).searchParams.get("titles") ?? "").split("|"),
        pages = titres.flatMap(title => {
          const groupe = /^(Groupe \w) \(band\)$/.exec(title),
            album = /^Disque \w \((Groupe \w) album\)$/.exec(title);
          // Le dernier album et le dernier groupe n'ont pas de page : ils se cherchent autrement.
          if (/Groupe t/.test(title) || !(groupe || album)) return [];
          return [
            {
              title,
              description: groupe ? "French metal band" : "2007 studio album by " + album[1],
              thumbnail: { source: image },
            },
          ];
        });
      return route.fulfill({ headers: cors, json: { query: { pages } } });
    });
    await page.route("https://musicbrainz.org/**", route => {
      const { pathname, searchParams } = new URL(route.request().url()),
        query = searchParams.get("query") ?? "";
      if (!pathname.endsWith("/release-group")) {
        demandes.pistes++;
        return route.fulfill({ headers: cors, json: {} });
      }
      demandes.albums++;
      // Un refus en route : la question groupée insiste.
      if (demandes.albums == 1) return route.fulfill({ headers: cors, status: 503 });
      const voulus = vingt.filter(([t, p]) => query.includes(t.toLowerCase()) && query.includes(p.toLowerCase()));
      return route.fulfill({
        headers: cors,
        json: {
          "release-groups": voulus.map(([title, name]) => ({
            ...{ id: title, title, score: 100, "first-release-date": "2007", "artist-credit": [{ name }] },
            tags: [{ name: "metal", count: 2 }],
          })),
        },
      });
    });
    for (const hote of ["upload.wikimedia.org", "coverartarchive.org"])
      await page.route(`https://${hote}/**`, route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    // Les artistes d'abord, et Wikipédia refuse : elle fait une pause, sans retenir les albums que MusicBrainz connaît.
    await musique(page, "Artistes");
    await page.waitForTimeout(1500);
    assert.ok(demandes.wikipedia > 0);
    const depart = Date.now();
    await laVue(page, "Albums");
    const images = n => page.waitForFunction(n => document.querySelectorAll(".panel img.affiche").length >= n, n);
    await images(20);
    assert.ok(Date.now() - depart < 12_000, "vingt pochettes en " + (Date.now() - depart) + " ms");
    assert.ok(demandes.albums <= 3, demandes.albums + " questions pour vingt albums");
    refuse = false;
    demandes.wikipedia = 0;
    await laVue(page, "Artistes");
    await page.waitForFunction(() => document.querySelectorAll(".mur-d-artistes img").length >= 19);
    // Deux paquets d'artistes, et le seul resté sans page.
    assert.ok(demandes.wikipedia <= 4, demandes.wikipedia + " questions à Wikipédia");
    // Les titres des albums s'apprennent d'avance, sans qu'on ait rien ouvert.
    await page.waitForTimeout(3500);
    assert.ok(demandes.pistes > 0, "les titres attendent qu'on les demande");
    await page.context().close();
  }

  /** Une envie dite en racontant se retrouve dans ce qui attend ; et les albums proposent les morceaux qu'on joue. */
  async function souhaits() {
    const cors = { "access-control-allow-origin": "*" },
      page = await ouvrir(
        { reducedMotion: "reduce", serviceWorkers: "block" },
        {
          ...journal,
          people: [{ name: "Julie", rel: "Famille proche" }],
          lib: [
            { type: "Album", title: "Blackbird", par: "Alter Bridge", an: "2007", status: "Terminé", log: {}, note: 5 },
            { type: "Album", title: "Iowa", par: "Slipknot", status: "À voir", log: {} },
          ],
        },
        () => {
          localStorage["nisshin2.avecAffiches"] = "1";
        },
      ),
      lib = async () => (await garde(page)).lib.map(o => [o.type, o.title, o.status, o.par ?? ""].join(" · "));
    await page.route("https://api.themoviedb.org/**", route => {
      const { pathname, searchParams } = new URL(route.request().url()),
        films = [
          ["Dune : Première partie", "2021-09-15"],
          ["Dune : Deuxième partie", "2024-02-27"],
          ["Dune : Troisième partie", "2026-12-16"],
        ].map(([title, release_date], i) => ({ id: i + 1, title, release_date, genre_ids: [878], vote_count: 900 }));
      route.fulfill({
        headers: cors,
        json: pathname.endsWith("search/movie")
          ? { results: searchParams.get("query") == "Dune 3" ? [films[0]] : films }
          : pathname.endsWith("search/collection")
            ? { results: [{ id: 9, name: "Dune - Saga" }] }
            : pathname.endsWith("collection/9")
              ? { parts: films }
              : { results: [] },
      });
    });
    let refus = 0;
    await page.route("https://musicbrainz.org/**", route => {
      const lue = new URL(route.request().url());
      // Débordée, elle refuse plusieurs fois de suite : on insiste, et on le dit.
      if (lue.pathname.endsWith("/release") && refus++ < 3) return route.fulfill({ headers: cors, status: 503 });
      if (lue.pathname.endsWith("/release/premiere"))
        return route.fulfill({
          headers: cors,
          json: { media: [{ tracks: ["Ties That Bind", "Come to Life", "Blackbird"].map(title => ({ title })) }] },
        });
      if (lue.pathname.endsWith("/release"))
        return route.fulfill({
          headers: cors,
          json: {
            releases: [
              { id: "tardive", title: "Blackbird", date: "2017", "track-count": 20, score: 100 },
              { id: "single", title: "Blackbird", date: "2006", "track-count": 1, score: 100 },
              { id: "premiere", title: "Blackbird", date: "2007-10-08", "track-count": 13, score: 90 },
            ],
          },
        });
      route.fulfill({
        headers: cors,
        json: {
          "release-groups": [
            ["Blackbird", "2007"],
            ["Fortress", "2013"],
            ["Walk the Sky", "2019"],
          ].map(([title, an]) => ({
            ...{ id: title, title, score: 100, "first-release-date": an, "artist-credit": [{ name: "Alter Bridge" }] },
            tags: [{ name: "metal", count: 2 }],
          })),
        },
      });
    });
    await page.route("https://coverartarchive.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    await page.route("https://en.wikipedia.org/**", route =>
      route.fulfill({ headers: cors, json: { query: { pages: [] } } }),
    );
    await page.click("text=Juste essayer");
    await page.click(".start");
    const raconter = async texte => {
      await page.click('nav [aria-label="Raconte"]');
      await page.fill("textarea", texte);
      await page.click('.ranger >> text="Ranger"');
      await page.locator('text="Enregistrer dans ma journée"').waitFor();
    };
    await raconter(
      "Grosse journée au travail. Je veux voir le film Dune 3. Il faut que j'écoute l'album d'Alter Bridge. Il faut que je voie Julie.",
    );
    assert.equal(await page.locator(".une-envie").count(), 2);
    // Vouloir voir un film n'est pas en avoir vu un.
    assert.equal(await page.locator('.chip:has-text("Écrans")').count(), 0);
    // Sa phrase ne se range pas deux fois ; celle de Julie, oui.
    assert.equal(await page.locator(".told").count(), 2);
    // « Dune 3 » ne s'appelle pas ainsi : le troisième de la saga, à confirmer.
    if (process.env.VITE_TMDB_CLE) await page.locator('.une-envie:has-text("Troisième partie")').waitFor();
    await page.click('text="Choisir l\'album"');
    const pochette = nom => page.locator(`.card .grille button:has-text("${nom}")`);
    await pochette("Fortress").waitFor();
    assert.ok(await pochette("Blackbird").isDisabled());
    await pochette("Fortress").click();
    await page.click('text="Garder Fortress"');
    await page.click('text="Enregistrer dans ma journée"');
    await page.locator("text=/Enregistré dans : .*Bibliothèque/").waitFor();
    assert.ok((await lib()).includes("Album · Fortress · À voir · Alter Bridge"));
    assert.ok((await lib()).some(o => /^Film · Dune.* · À voir/.test(o)));
    // Sans choisir, l'envie attend ; écartée, sa phrase redevient un souvenir.
    await raconter("J'aimerais lire un livre de Camus. Il faut que j'écoute Nevermind.");
    await page.click('.une-envie:has-text("Nevermind") .chip');
    assert.equal(await page.locator('.panel:has-text("Vérifie") .told').count(), 1);
    await page.click('text="Enregistrer dans ma journée"');
    await page.locator("text=/Enregistré dans/").waitFor();
    assert.ok((await lib()).includes("Livre · Un livre de Camus · À voir · Camus"));
    assert.ok(!(await lib()).some(o => /Nevermind/.test(o)));
    // « Je joue » : l'album qu'on écoute, sa première édition, et les titres qu'on joue.
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Je joue");
    await page.click('text="Dans un album"');
    assert.equal(await page.locator(".depuis-mes-albums .rangee button").count(), 1);
    await page.click('.depuis-mes-albums .rangee button:has-text("Blackbird")');
    await page.locator("text=La base est occupée, je réessaie").waitFor();
    await page.click('.une-piste:has-text("Ties That Bind")');
    await page.click('.une-piste:has-text("Come to Life")');
    await page.click('.une-piste:has-text("Come to Life")');
    await page.click('[role="dialog"] >> text="Terminé · 1 ajouté"');
    const joues = (await garde(page)).morceaux;
    assert.deepEqual(
      joues.map(m => [m.t, m.par, m.alb, m.j[0].n]),
      [["Ties That Bind", "Alter Bridge", "Blackbird", 2]],
    );
    // Trouvée une fois, la liste ne se redemande plus, même après avoir fermé l'app.
    refus = -99;
    await page.route("https://musicbrainz.org/**", route => route.abort());
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('nav [aria-label="Bibliothèque"]');
    await musique(page, "Je joue");
    await page.click('.depuis-mes-albums .rangee button:has-text("Blackbird")');
    await page.locator('.une-piste:has-text("Come to Life")').waitFor({ timeout: 3000 });
    await page.evaluate(() => [...document.querySelectorAll("#back")].at(-1).click());
    // « Titres » : mes albums se proposent d'abord, et leurs titres se trouvent sans réseau. Ceux à écouter en sont aussi.
    await laVue(page, "Titres");
    await page.locator('.depuis-mes-albums .rangee button:has-text("Fortress")').waitFor();
    await chercher(page, "come");
    await page.click('.depuis-mes-albums .un-morceau:has-text("Come to Life"):has-text("Alter Bridge · Blackbird")');
    await page.locator('[role="dialog"] h3:text-is("Come to Life")').waitFor();
    await page.click('[role="dialog"] >> text="Fermer"');
    // Ou l'on ouvre l'album, et l'on touche ceux qu'on adore : pas de niveau à dire, et un second appui reprend.
    await page.click('.tete-de-liste [aria-label="Chercher ou ajouter"]');
    await page.click('.depuis-mes-albums .rangee button:has-text("Blackbird")');
    assert.equal(await page.locator('[role="dialog"] .niveaux').count(), 0);
    assert.equal(await page.locator('[role="dialog"] .une-piste[aria-pressed="true"]').count(), 1);
    await page.click('[role="dialog"] .une-piste:has-text("Ties That Bind")');
    await page.click('[role="dialog"] >> text="Terminé · 1 ajouté"');
    assert.deepEqual(
      (await garde(page)).morceaux.map(m => [m.t, m.e, !!m.j]),
      [
        ["Come to Life", true, false],
        ["Ties That Bind", true, true],
      ],
    );
    await page.context().close();
  }

  /** Présenter ses proches d'une traite, et dire dans un récit qui l'on a vraiment vu. */
  async function proches() {
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, people: [] }),
      jour = new Date().toLocaleDateString("sv"),
      gens = async () => (await garde(page)).people.map(p => [p.name, p.rel, p.role ?? ""]);
    await page.click(".start");
    await page.click('nav [aria-label="Cercle"]');
    await page.click('text="Présenter mes proches"');
    await page.fill(
      "textarea",
      "Ma mère s'appelle Hélène et mon père Bernard, j'ai une sœur Julie son fils c'est Léo. Tonton Marc habite à Lyon. Mes amis Théo et Zorbek. Et Sacha.",
    );
    await page.click('text="Trouver les prénoms"');
    const ligne = nom => page.locator(`.proche-trouve:has-text("${nom}")`);
    // Retour garde le texte : on peut le reprendre.
    await ligne("Hélène").waitFor();
    await page.click("#back");
    assert.match(await page.locator("textarea").inputValue(), /Tonton Marc/);
    await page.click('text="Trouver les prénoms"');
    // « Son fils » n'est pas le mien, et personne n'a dit qui est Sacha : ils attendent une réponse.
    assert.deepEqual(
      (
        await page
          .locator('.proche-trouve [role="checkbox"]')
          .evaluateAll(l => l.map(b => [b.ariaLabel, b.ariaChecked]))
      ).flat(),
      "Hélène true Bernard true Julie true Tonton_Marc true Théo true Zorbek true Léo false Sacha false"
        .split(" ")
        .map(x => x.replace("_", " ")),
    );
    await ligne("Zorbek").locator("[role=checkbox]").click();
    await ligne("Théo").locator("[aria-expanded]").click();
    await ligne("Théo").locator('.chip:text-is("Meilleurs amis")').click();
    await ligne("Sacha").locator("[aria-expanded]").click();
    await ligne("Sacha").locator('.chip:text-is("Connaissances")').click();
    await page.click('text="Ajouter les 6 à mon cercle"');
    await page.locator('h1:text-is("Cercle")').waitFor();
    assert.deepEqual(await gens(), [
      ["Hélène", "Famille proche", "Mère"],
      ["Bernard", "Famille proche", "Père"],
      ["Julie", "Famille proche", "Sœur"],
      ["Tonton Marc", "Famille éloignée", "Oncle"],
      ["Théo", "Meilleurs amis", ""],
      ["Sacha", "Connaissances", ""],
    ]);
    // Ce n'est pas ma journée : rien n'est noté, personne n'est vu, et le texte de « Raconte » n'a pas bougé.
    const apres = await garde(page);
    assert.deepEqual(
      [apres.d, apres.meet ?? {}, apres.told ?? {}, apres.presente, apres.draft ?? ""],
      [{}, {}, {}, "", ""],
    );

    // Un récit : ce qui vaut pour Théo vaut pour Karine ; penser à quelqu'un n'est pas le voir.
    const raconter = async texte => {
        await page.click('nav [aria-label="Raconte"]');
        await page.fill("textarea", texte);
        await page.click('.ranger >> text="Ranger"');
        await page.locator('text="Enregistrer dans ma journée"').waitFor();
      },
      personne = nom => page.locator(`.personne-du-recit[aria-label="${nom}"]`),
      choix = nom => personne(nom).locator('.chip[aria-pressed="true"], .chip.on').allInnerTexts();
    await raconter(
      "J'ai mangé avec Théo et Karine à Lyon. J'ai pensé à Hélène. J'ai appelé Bernard. Nadia m'a fait rire.",
    );
    assert.deepEqual(
      [await choix("Théo"), await choix("Hélène"), await choix("Bernard"), await choix("Karine")],
      [["Vu en vrai"], ["Juste évoqué"], ["Appel"], []],
    );
    await personne("Karine").locator('.chip:text-is("Ajouter")').click();
    await personne("Karine").locator('.chip:text-is("Amis")').click();
    assert.deepEqual(await choix("Karine"), ["Ajouter", "Amis", "Vu en vrai"]);
    await personne("Nadia").locator('.chip:text-is("Ignorer")').click();
    await page.click('text="Enregistrer dans ma journée"');
    await page.locator('h3:text-is("Raconté ce jour-là")').waitFor();
    const fin = await garde(page);
    assert.deepEqual(fin.meet[jour].map(v => [v.name, v.how]).sort(), [
      ["Bernard", "Appel"],
      ["Karine", "En vrai"],
      ["Théo", "En vrai"],
    ]);
    assert.deepEqual((await gens()).at(-1), ["Karine", "Amis", ""]);
    assert.deepEqual(fin.pasProches, ["Nadia"]);
    // Ignorée une fois, elle ne se propose plus.
    await raconter("Nadia est passée.");
    assert.equal(await personne("Nadia").count(), 0);
    await page.context().close();
  }

  /** Le carnet de santé : l'agenda le remplit, le budget le compte une seule fois, et le rappel reste à demander. */
  async function soins() {
    const leJour = n => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv"),
      plan = {
        env: [{ nom: "Courses", max: 300 }],
        soins: [{ id: "vieux", j: leJour(-365), d: "Yeux", dans: 12 }],
      },
      page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...journal, plan }, () => {
        const jour = n => {
          const d = new Date(Date.now() + n * 86_400_000);
          return d.setHours(18, 30, 0, 0);
        };
        window.agenda = [
          { titre: "Karting", debut: jour(3), fin: 0, jour: false, id: "1", rep: false },
          // Un titre court, comme on l'écrit vraiment.
          { titre: "Psy 14h", debut: jour(4), fin: 0, jour: false, id: "5", rep: false },
          { titre: "RDV dentiste", debut: jour(200), fin: 0, jour: false, id: "2", rep: false },
          ...[7, 14, 21].map(n => ({ titre: "Kiné", debut: jour(n), fin: 0, jour: false, id: "3", rep: true })),
          { titre: "Dr Lopez", debut: jour(40), fin: 0, jour: false, id: "4", rep: false },
        ];
        window.Telephone = {
          barres() {},
          agenda: () => '{"etat":"ok","evenements":[]}',
          agendaDu: () => '{"etat":"ok","evenements":[]}',
          agendaEntre: () => JSON.stringify({ etat: "ok", evenements: window.agenda }),
          agendaAjouter: (...x) => (window.demande = x),
          copieLieu: () => "Drive",
          copieChiffree: () => "non",
          copieEcrire() {},
          protection: () => "{}",
          rappels: x => (window.rappels = JSON.parse(x)),
          rappelsPermis: () => true,
        };
      });
    const carnet = async () => (await garde(page)).plan,
      reperes = page.locator('.panel:has(h3:text-is("Repérés dans ton agenda"))'),
      fiche = page.locator('[role="dialog"]'),
      champ = nom => fiche.locator(`label:has(.lab:text-is("${nom}")) input`),
      enregistrer = () => fiche.locator('text="Enregistrer"').click();
    await page.click(".start");
    await page.click('nav [aria-label="Planner"]');
    await page.click('.tile:has-text("Carnet de santé")');
    // Les soins seulement, et la séance de chaque semaine une seule fois.
    await reperes.waitFor();
    assert.deepEqual(
      (await reperes.locator(".soin > span:nth-child(2)").allInnerTexts()).map(t => t.split("\n")[0].trim()),
      ["Psy 14h", "RDV dentiste", "Kiné", "Dr Lopez"],
    );
    await reperes.locator('.soin:has-text("Dr Lopez") >> text="Ignorer"').click();
    await reperes.locator('.soin:has-text("dentiste") >> text="Ajouter"').click();
    await fiche.locator('[aria-label="Nom du professionnel"]').fill("Dr Blanc");
    await enregistrer();
    let p = await carnet();
    assert.deepEqual(p.pasSoins, ["4"]);
    assert.deepEqual((({ j, h, d, p, a }) => [j, h, d, p, a])(p.soins.at(-1)), [
      leJour(200),
      "18:30",
      "Dentiste",
      "Dr Blanc",
      "2",
    ]);
    // Déplacé dans l'agenda, il suit ; et rien n'est proposé deux fois.
    await page.evaluate(() => {
      window.agenda.find(e => e.id == "2").debut += 2 * 86_400_000;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(() => !/dentiste/i.test(document.querySelector(".panel")?.textContent));
    assert.equal((await carnet()).soins.find(s => s.a == "2").j, leJour(202));
    // À refaire tous les ans : l'échéance est aujourd'hui.
    await page.locator('.panel:has(h3:text-is("À refaire bientôt")) >> text="Yeux"').waitFor();
    // Le rappel est coupé. Demandé, il n'allume pas les autres, et se tait les jours sans rien à dire.
    assert.deepEqual(await page.evaluate(() => [window.rappels.heures, window.rappels.messages]), [[], {}]);
    await page.click('.bascule:has-text("Me rappeler ce qui est à refaire")');
    const envoye = await page.evaluate(() => window.rappels);
    assert.deepEqual([envoye.heures, envoye.seul], [["10:00"], true]);
    assert.deepEqual(
      Object.entries(envoye.messages).map(([j, [m]]) => [j, m.texte, m.page]),
      [0, 7, 14, 21, 28].map(n => [leJour(n), "Carnet de santé, à refaire : Yeux.", "Carnet"]),
    );

    // Une visite payée, en partie remboursée, dans un domaine à moi.
    await page.click('text="Noter un rendez-vous"');
    await fiche.locator('.chip:text-is("+ Le mien")').click();
    await fiche.locator('[aria-label="Mon domaine"]').fill("Podologue");
    await champ("Date").fill(leJour(-3));
    await champ("Prix").fill("55");
    await champ("Remboursé").fill("15,50");
    await fiche.locator('.bascule:has-text("39,50 €")').waitFor();
    await enregistrer();
    p = await carnet();
    const op = p.ops.find(o => o.id.startsWith("soin:"));
    assert.deepEqual([op.j, op.n, op.c], [leJour(-3), 39.5, "Santé"]);
    assert.equal((await garde(page)).d[leJour(-3)].fin["Dépense (€)"], 39.5);
    // Noté d'avance avec son prix : rien dans le budget avant le jour. Et il s'ouvre dans l'agenda, déjà rempli.
    await page.click('text="Noter un rendez-vous"');
    await fiche.locator('.chip:text-is("Ostéopathe")').click();
    await champ("Date").fill(leJour(30));
    await champ("Prix").fill("60");
    await fiche.locator('text="Mettre dans mon agenda"').click();
    const demande = await page.evaluate(() => window.demande);
    assert.deepEqual(
      [demande[0], new Date(demande[1]).toISOString().slice(0, 10), demande[3]],
      ["Ostéopathe", leJour(30), true],
    );
    assert.equal((await carnet()).ops.filter(o => o.id.startsWith("soin:")).length, 1);
    // Enregistré là-bas, les deux se relient sans rien proposer.
    await page.evaluate(jour => {
      window.agenda.push({
        titre: "Ostéopathe",
        debut: +new Date(jour + "T09:15"),
        fin: 0,
        jour: false,
        id: "9",
        rep: false,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, leJour(30));
    await page.waitForTimeout(200);
    const relie = (await carnet()).soins.find(s => s.d == "Ostéopathe");
    assert.deepEqual([relie.a, relie.h], ["9", "09:15"]);

    // Le relevé montre les 55 € payés et le remboursement : reconnus, ils ne s'ajoutent pas. Une autre dépense de 55 €, si.
    await page.click("#back");
    await page.click('.tile:has-text("Budget")');
    await page.click('[aria-label="Mon relevé de banque"]');
    const date = n => leJour(n).split("-").reverse().join("/");
    await page.setInputFiles('[aria-label="Choisir mon relevé"]', {
      name: "releve.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        `Date;Libellé;Débit;Crédit\n${date(-2)};CB CABINET PIEDS;55;\n${date(-1)};CPAM;;15,50\n${date(-1)};CB CARREFOUR;20;`,
      ),
    });
    const deja = page.locator(".deja-au-carnet");
    await deja.waitFor();
    assert.equal(
      await deja
        .locator('.chip.on:text-is("C\'est la même"), .chip[aria-pressed="true"]:text-is("C\'est la même")')
        .count(),
      2,
    );
    await page.click('.wide:text-is("Vérifier")');
    await page.click('text="Valider"');
    p = await carnet();
    assert.deepEqual(
      p.ops.map(o => o.n).sort((a, b) => a - b),
      [20, 39.5],
    );
    // Retirée du budget, la visite n'y revient pas ; retirée du carnet, elle part des deux.
    assert.ok(p.soins.find(s => s.d == "Podologue").b);
    await page.click('nav [aria-label="Planner"]');
    await page.click('.tile:has-text("Carnet de santé")');
    await page.click('.lignes button:has-text("Podologue")');
    await page.locator(".soin").first().click();
    await fiche.locator('text="Supprimer"').click();
    await fiche.locator('text="Confirmer la suppression"').click();
    p = await carnet();
    assert.deepEqual([p.ops.map(o => o.n), p.soins.some(s => s.d == "Podologue")], [[20], false]);
    // Coupé, il ne laisse rien derrière lui, et ses rendez-vous restent dans le journal.
    await page.click('nav [aria-label="Réglages"]');
    await page.click('.onglet:has-text("Contenu")');
    await page.click('.chip:text-is("Carnet de santé")');
    await page.click('nav [aria-label="Planner"]');
    await page.locator('.tile:has-text("Budget")').waitFor();
    assert.equal(await page.locator('.tile:has-text("Carnet de santé")').count(), 0);
    assert.equal((await carnet()).soins.length, 3);
    assert.deepEqual(await page.evaluate(() => window.rappels.messages), {});
    await page.context().close();
  }

  /** Les cinq univers : chacun ouvre chaque page, écrit dans le même journal, et s'éteint sans rien laisser derrière lui. */
  async function univers() {
    const leJour = n => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv"),
      jour = leJour(0),
      hier = leJour(-1);
    const depart = {
        ...journal,
        d: { [hier]: { bil: { "Note de la journée": 7 } } },
        lib: [{ type: "Livre", title: "Dune", status: "Terminé", log: { [hier]: "Terminé" }, note: 4 }],
        plan: {
          obj: [{ id: "a", nom: "Exposer", etapes: [{ x: "Trier", ok: true }, { x: "Imprimer" }] }],
          env: [{ nom: "Courses", max: 300 }],
          ops: [{ id: "o", j: hier, x: "Marché", n: 42, c: "Courses" }],
        },
      },
      options = { reducedMotion: "reduce", serviceWorkers: "block" },
      apercu = page =>
        page.evaluate(() => ({
          attributs: { ...document.body.dataset },
          tuiles: document.querySelector("main").innerHTML.replace(/<style.*?<\/style>/gs, ""),
          fond: getComputedStyle(document.querySelector(".tile")).background,
          police: getComputedStyle(document.body).fontFamily,
          menu: document.querySelectorAll("nav button").length,
        })),
      temoin = await ouvrir(options, depart);
    await temoin.click(".start");
    await temoin.locator(".tile").first().waitFor();
    const normal = await apercu(temoin);
    await temoin.context().close();
    const essayer = async cle => {
      const page = await ouvrir(options, { ...depart, univ: cle, univOn: "1" }),
        // Un menu peut être plus long que l'écran : on va droit au bouton.
        aller = nom => page.locator(`nav [aria-label="${nom}"]`).first().dispatchEvent("click"),
        ouverte = async nom => {
          await page.waitForTimeout(120);
          assert.equal(await page.locator(".secours").count(), 0, `${cle} : ${nom} ne s'ouvre pas`);
          const trop = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          assert.ok(trop <= 0, `${cle} : ${nom} déborde de ${trop} px`);
        };
      await page.locator(`body[data-u="${cle}"]`).waitFor();
      await page.locator(".piece.seuil").waitFor();
      await ouverte("la bienvenue");
      await page.click(".start");
      // Une émotion touchée dans le dessin de l'univers s'écrit comme d'habitude, et s'enlève de même.
      await page.click('[data-tuile="Mental"]');
      const joie = page.locator('.piece [aria-label="Joie"], .piece button:has-text("Joie")').first(),
        emotions = async () => (await garde(page)).d[jour] ?? {};
      await joie.dispatchEvent("click");
      await page.waitForFunction(() => /Joie/.test(document.querySelector('.piece [aria-pressed="true"]')?.outerHTML));
      assert.ok(JSON.stringify(await emotions()).includes("Joie"), cle);
      await joie.dispatchEvent("click");
      assert.ok(!JSON.stringify(await emotions()).includes("Joie"), cle);
      for (const nom of [
        ...["Raconte", "Cercle", "Bibliothèque", "Planner", "Réglages", "Accueil"],
        ...(cle == "sumi" ? [] : ["Calendrier", "Budget", "Ciel"]),
      ]) {
        await aller(nom);
        await ouverte(nom);
      }
      await aller("Planner");
      await page.click('.planner .tile:has-text("Objectifs")');
      await page.locator('.piece:has-text("Exposer"), .piece [aria-label*="Exposer"]').first().waitFor();
      if (cle == "pedalier") {
        // Le bouton se tourne en glissant de côté ; rien ne s'enregistre avant que le doigt se lève.
        await aller("Accueil");
        await page.click('[data-tuile="Sommeil et rêves"]');
        const potard = page.locator(".potard").first();
        await potard.scrollIntoViewIfNeeded();
        const { x, y } = await placeDe(potard),
          lire = async () => JSON.stringify((await garde(page)).d[jour]?.som ?? {});
        await page.mouse.move(x + 40, y + 40);
        await page.mouse.down();
        await page.mouse.move(x + 40 + 14 * 4, y + 42, { steps: 6 });
        assert.equal(await lire(), "{}");
        await page.mouse.up();
        assert.match(await lire(), /:4\b/);
      }
      // Éteint : la même app, à l'attribut près, que si l'univers n'avait jamais existé.
      await aller("Réglages");
      await page.click('.onglet:has-text("Style")');
      await page.locator('.bascule:has-text("Changer d\'univers")').click();
      await page.locator("body:not([data-u])").waitFor();
      const apres = await garde(page);
      assert.ok(!("univOn" in apres));
      assert.deepEqual({ lib: apres.lib, plan: apres.plan }, { lib: depart.lib, plan: depart.plan });
      await page.evaluate(jour => {
        const j = JSON.parse(localStorage["nisshin2.journal"]);
        delete j.d[jour];
        localStorage["nisshin2.journal"] = JSON.stringify(j);
      }, jour);
      await page.reload();
      await page.click("text=Juste essayer");
      await page.click(".start");
      await page.locator(".tile").first().waitFor();
      assert.deepEqual(await apercu(page), normal, cle);
      await page.context().close();
    };
    const cles = ["sumi", "veille", "generique", "courbes", "pedalier"];
    if (MOTEUR == "webkit") for (const cle of cles) await essayer(cle);
    else await Promise.all(cles.map(essayer));
    // De l'un à l'autre, l'app ne repasse jamais par son allure habituelle ; et deux choix coup sur coup : le dernier gagne.
    const passage = await ouvrir(options, { ...depart, univ: "sumi", univOn: "1" });
    await passage.click(".start");
    await passage.locator('nav [aria-label="Réglages"]').first().dispatchEvent("click");
    await passage.click('.onglet:has-text("Style")');
    await passage.evaluate(() => {
      window.allures = [];
      new MutationObserver(() => window.allures.push(document.body.dataset.u ?? "aucune")).observe(document.body, {
        attributes: true,
        attributeFilter: ["data-u"],
      });
    });
    await passage.click(".carte-veille");
    await passage.locator('body[data-u="veille"]').waitFor();
    await passage.click(".carte-courbes");
    await passage.click(".carte-generique");
    await passage.locator('body[data-u="generique"]').waitFor();
    await passage.waitForTimeout(600);
    const allures = await passage.evaluate(() => [...window.allures, document.body.dataset.u]);
    assert.ok(!allures.includes("aucune"), allures.join(" "));
    assert.equal(allures.at(-1), "generique");
    await passage.context().close();
    // Un univers qui ne se charge pas, ou un nom inconnu : l'app garde son allure habituelle, et s'ouvre.
    const contexte = await navigateur.newContext({ ...iphone, ...options }),
      page = await contexte.newPage();
    await contexte.route(/veille-.*\.js/, r => r.abort());
    await page.addInitScript(PHRASE_DITE);
    await page.addInitScript(
      j => (localStorage["nisshin2.journal"] ??= j),
      JSON.stringify({ ...depart, univ: "veille", univOn: "1" }),
    );
    await page.goto(ADRESSE);
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.locator(".tile").first().waitFor();
    assert.equal(await page.locator("body[data-u]").count(), 0);
    await contexte.close();
    // Un téléphone dont l'horloge s'est remise à zéro : la veille tombe avant 1970, et l'œuvre d'hier s'ouvre quand même.
    const vieux = await navigateur.newContext({ ...iphone, ...options }),
      p70 = await vieux.newPage();
    p70.on("pageerror", e => erreurs.push("1970 : " + e.message));
    await p70.clock.setFixedTime(new Date("1970-01-01T12:00:00"));
    await p70.addInitScript(j => (localStorage["nisshin2.journal"] ??= j), JSON.stringify(depart));
    await p70.goto(ADRESSE);
    await p70.click("text=Juste essayer");
    await p70.locator(".start").waitFor();
    await p70.locator('.chip:has-text("Hier")').click();
    await p70.locator('.chip:has-text("Aujourd")').waitFor();
    await vieux.close();
    // De grands caractères sur un petit écran : quatre choix côte à côte passent à la ligne, avec ou sans univers.
    for (const plus of [{}, { univ: "sumi", univOn: "1" }]) {
      const petit = await ouvrir(
        { ...options, viewport: { width: 360, height: 640 } },
        { ...depart, fs: 130, ...plus },
      );
      await petit.click(".start");
      await petit.locator('nav [aria-label="Réglages"]').first().dispatchEvent("click");
      await petit.click('.onglet:has-text("Sons")');
      const sortis = await petit.locator(".segment").evaluateAll(l =>
        l.flatMap(s => {
          const bord = s.getBoundingClientRect().right;
          return [...s.children].filter(b => b.getBoundingClientRect().right > bord).map(b => b.textContent);
        }),
      );
      assert.deepEqual(sortis, []);
      await petit.context().close();
    }
  }

  /** Une donnée abîmée n'empêche ni d'ouvrir l'app, ni une page : elle est écartée, le reste est intact, l'original gardé. */
  async function abime() {
    const depart = {
      ...journal,
      d: { "2027-01-05": { bil: { "Note de la journée": 7 } } },
      plan: { env: [{ nom: "Courses", max: 100 }], ops: [], mots: ["J'avance"] },
    };
    for (const [ou, valeur] of [
      ["people", "x"],
      ["people", [null]],
      ["annees", null],
      ["plan", { ...depart.plan, obj: "x" }],
    ]) {
      const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, { ...depart, [ou]: valeur });
      await page.click(".start");
      for (const nom of ["Cercle", "Planner", "Accueil"]) {
        await page.click(`nav [aria-label="${nom}"]`);
        await page.waitForTimeout(150);
        assert.equal(await page.locator(".secours").count(), 0, `${ou} : ${nom} ne s'ouvre pas`);
      }
      const apres = await garde(page);
      assert.equal(apres.d["2027-01-05"].bil["Note de la journée"], 7);
      if (ou == "plan") assert.deepEqual(apres.plan, depart.plan);
      assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage["nisshin2.journalAbime"]))[ou], valeur);
      await page.context().close();
    }
    // La même personne notée deux fois : son prénom ne s'écrit qu'une fois.
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, journal);
    await page.evaluate(() => {
      const d = new Date(),
        jour = new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10),
        j = JSON.parse(localStorage["nisshin2.journal"]);
      j.d[jour] = { soc: { Interactions: ["Rencontre"] } };
      j.meet = { [jour]: [1, 2].map(() => ({ name: "Léa", how: "En vrai", ok: true })) };
      localStorage["nisshin2.journal"] = JSON.stringify(j);
      addEventListener("pagehide", e => e.stopImmediatePropagation(), true);
    });
    await page.reload();
    await page.click("text=Juste essayer");
    await page.click(".start");
    await page.click('.tile:has-text("Relations")');
    assert.match(await page.locator(".ligne-rangee").first().innerText(), /^\s*Léa\s*\n/);
    await page.context().close();
    // React dit tout haut ce que l'app vient de réparer : ces erreurs-là étaient attendues.
    erreurs.length = 0;
  }

  /** L'IA du téléphone : elle range, et le tri par mots-clés la remplace dès qu'elle invente, oublie, échoue ou se tait. */
  async function ia() {
    const depart = { ...journal, people: [{ name: "Léa", rel: "Amis" }] };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.demandes = [];
      window.etatIa ??= "a-telecharger";
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        protection: () => "{}",
        iaVerifier: () => setTimeout(() => window.ia("etat", window.etatIa)),
        iaTelecharger() {
          setTimeout(() => window.ia("recu", "1500000000"));
          setTimeout(() => window.ia("etat", (window.etatIa = "prete")), 800);
        },
        iaDemander: (n, demande) => window.demandes.push([n, demande]),
      };
    });
    const dictee =
      "alors euh ce matin j'étais claqué j'ai dû dormir cinq heures le boulot c'était long mais tranquille après j'ai mangé avec Léa on a bien rigolé j'en ai eu pour 24 euros et le soir j'ai gratté un peu du Metallica ça m'a vidé la tête";
    const zone = '[aria-label="Raconte-moi ta journée"]';
    const demandes = () => page.evaluate(() => window.demandes.length);
    /** Range la dictée ; l'IA répond ceci, ou échoue. */
    const ranger = async (reponse, echec) => {
      const avant = await demandes();
      await page.fill(zone, dictee);
      await page.click('.ranger >> text="Ranger"');
      await page.waitForFunction(n => window.demandes.length > n, avant);
      await page.locator('text="Je range…"').waitFor();
      await page.evaluate(
        ([reponse, echec]) => {
          const [n] = window.demandes.at(-1);
          window.ia((echec ? "rate:" : "reponse:") + n, reponse);
        },
        [reponse, echec],
      );
      await page.locator('text="Vérifie, puis enregistre"').waitFor();
      const lignes = await page
        .locator("main div.told:has(select)")
        .evaluateAll(l => l.map(d => d.querySelector("select").value + ":" + d.firstElementChild.textContent));
      const parIa = await page.locator("text=Rangé par Shin").count();
      return { lignes, parIa };
    };
    const annuler = () => page.click('text="Annuler"');
    await page.click(".start");
    // Rien ne se télécharge sans qu'on le demande ; en attendant, le tri d'avant.
    await page.click('[aria-label="Raconte"]');
    await page.fill(zone, dictee);
    await page.click('.ranger >> text="Ranger"');
    await page.locator('text="Vérifie, puis enregistre"').waitFor();
    assert.equal(await demandes(), 0);
    await annuler();
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Contenu")');
    await page.click('text="Télécharger le modèle"');
    await page.locator("text=/1.500 Mo/").waitFor();
    await page.locator('[role="status"]').waitFor({ state: "detached" });
    await page.click('[aria-label="Raconte"]');
    // La réponse d'un vrai téléphone, avec ses petits écarts de forme.
    const vraie = [
      "Sommeil : j'étais claqué, j'ai dû dormir cinq heures",
      "**Travail** : le boulot c'était long mais tranquille",
      "- Relations (les gens vus ou appelés) : j'ai mangé avec Léa, on a bien rigolé",
      "Argent : j'en ai eu pour 24 euros",
      "Loisirs : j'ai gratté un peu, du Metallica, ça m'a vidé la tête",
    ];
    let { lignes, parIa } = await ranger(vraie.join("\n"));
    assert.deepEqual([lignes.map(l => l.slice(0, 3)), parIa], [["som", "tra", "soc", "fin", "loi"], 1]);
    await page.click('text="Enregistrer dans ma journée"');
    const jour = Object.keys((await garde(page)).told)[0];
    assert.equal((await garde(page)).told[jour].length, 5);
    assert.equal((await garde(page)).meet[jour][0].name, "Léa");
    // Une ligne inventée s'écarte ; un oubli, une panne ou un bavardage rendent la main.
    await page.click('[aria-label="Raconte"]');
    ({ lignes, parIa } = await ranger([...vraie, "Santé : tu devrais consulter un médecin rapidement"].join("\n")));
    assert.deepEqual([lignes.length, parIa], [5, 1]);
    await annuler();
    for (const [reponse, echec] of [
      [vraie.slice(0, 2).join("\n")],
      ["Bien sûr ! Voici ton récit rangé."],
      [""],
      ["", true],
    ]) {
      ({ lignes, parIa } = await ranger(reponse, echec));
      assert.deepEqual([lignes.length, parIa], [1, 0]);
      await annuler();
    }
    // Quitter la page pendant qu'elle réfléchit : rien ne s'ouvre, et le texte est toujours là.
    const avant = await demandes();
    await page.fill(zone, dictee);
    await page.click('.ranger >> text="Ranger"');
    await page.waitForFunction(n => window.demandes.length > n, avant);
    await page.click('[aria-label="Accueil"]');
    await page.evaluate(r => window.ia("reponse:" + window.demandes.at(-1)[0], r), vraie.join("\n"));
    await page.click('[aria-label="Raconte"]');
    assert.equal(await page.inputValue(zone), dictee);
    // Coupée dans les réglages : on ne lui demande plus rien.
    await page.click('[aria-label="Réglages"]');
    await page.click('[role="switch"]:has-text("Ranger mes récits")');
    await page.click('[aria-label="Raconte"]');
    const total = await demandes();
    await page.click('.ranger >> text="Ranger"');
    await page.locator('text="Vérifie, puis enregistre"').waitFor();
    assert.equal(await demandes(), total);
    // Un relevé : elle propose pour les inconnus, on relit, et ce qu'elle invente ne compte pas.
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Contenu")');
    await page.click('[role="switch"]:has-text("Ranger mes récits")');
    await page.click('nav [aria-label="Planner"]');
    await page.click('text="Budget"');
    const importer = async () => {
      const avant = await demandes();
      await page.click('[aria-label="Mon relevé de banque"]');
      await page.setInputFiles('[aria-label="Choisir mon relevé"]', {
        name: "r.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          "Date;Libellé;Montant\n02/01/2027;CB BIDULE;-10,00\n03/01/2027;CB TRUCMUCHE;-7,00\n04/01/2027;CB LIDL;-5,00\n05/01/2027;CB ZOZO;-3,00",
        ),
      });
      await page.waitForFunction(n => window.demandes.length > n, avant);
    };
    const repondre = (type, texte) =>
      page.evaluate(([t, x]) => window.ia(t + ":" + window.demandes.at(-1)[0], x), [type, texte]);
    const lu = async () => (await page.locator(".releve-lu").innerText()).replace(/\s+/g, " ");
    await importer();
    const consigne = await page.evaluate(() => window.demandes.at(-1)[1]);
    assert.match(consigne, /1\. Bidule\n2\. Trucmuche\n3\. Zozo$/);
    // Seuls les noms lui sont donnés.
    assert(!/10,00|2027|Lidl/.test(consigne), consigne);
    await repondre("reponse", "1 : Restaurant\n2. Trucmuche : **Loisirs**\n3 : Astrologie\n9 : Santé");
    await page.locator('.wide:text-is("Relire et ranger")').waitFor();
    assert.match(await lu(), /seules 1 Proposées par Shin 2 À ranger 1, chez 1/);
    await page.click('.wide:text-is("Relire et ranger")');
    assert.match(await page.locator(".a-cocher").innerText(), /Bidule[^]*Restaurant[^]*Trucmuche[^]*Loisirs/);
    // Une proposition juste se confirme d'un toucher, l'autre se corrige : les deux restent sous les yeux.
    await page.locator('.a-cocher > div:has-text("Bidule") [role="checkbox"]').click();
    await page.click(`.actions-du-releve >> text="C'est bon"`);
    await page.locator('.a-cocher > div:has-text("Trucmuche") [role="checkbox"]').click();
    await page.click('.actions-du-releve >> text="Catégorie"');
    await page.click('.categories button:has-text("Cadeaux")');
    await page.click('text="Ranger ici"');
    assert.deepEqual(
      (await page.locator(".a-cocher > .traitee small").allInnerTexts()).map(t => t.trim()),
      ["Restaurant · à la main", "Cadeaux · à la main"],
    );
    await page.click(`text="C'est bon, ranger le reste"`);
    assert.match(await page.locator(".a-cocher").innerText(), /^\s*Zozo/);
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    await page.evaluate(() => [...document.querySelectorAll("#back")].pop()?.click());
    // En panne : on range soi-même, comme avant.
    await importer();
    await repondre("rate", "");
    await page.locator('.wide:text-is("Ranger")').waitFor();
    assert.match(await lu(), /seules 1 À ranger 3/);
    await page.context().close();
  }

  /** Le carnet : chercher, semer une idée, une photo par jour, le livre, et de quoi ne rien perdre. */
  async function carnet() {
    const ilYA = n => {
        const d = new Date();
        d.setDate(d.getDate() - n);
        return new Date(d - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
      },
      ecrit = bonheur => ({
        men: { "Petit bonheur du jour": bonheur },
        som: { "Description du rêve": "Un train dans la neige" },
      }),
      depart = {
        ...journal,
        d: { [ilYA(0)]: ecrit("Un café"), [ilYA(1)]: ecrit("Le karting à Montauban"), [ilYA(2)]: ecrit("La pluie") },
      };
    const page = await ouvrir({ reducedMotion: "reduce", serviceWorkers: "block" }, depart, () => {
      window.mails = [];
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => null,
        copieChiffree: () => "non",
        copieEnvoyer: texte => {
          window.mails.push(texte);
          setTimeout(() => window.copie("envoye"));
        },
        protection: () => "{}",
      };
    });
    await page.click(".start");
    // Trois jours écrits, aucune copie : l'app le dit, puis n'insiste pas. La pastille reste.
    await page.click('text="Plus tard"');
    assert.equal(await page.locator('text="Garder une copie"').count(), 0);
    assert.equal(await page.locator("nav .pastille").count(), 1);
    // La photo du jour vit à côté du journal, et se retrouve à la réouverture.
    await prendreLaPhoto(page);
    await page.reload();
    await page.click(".start");
    await page.locator(".photo-du-jour img").waitFor();
    // Ouverte, elle est entière : 800 pixels de long, sans recadrage, et tient à l'écran avec ses boutons. Enlevée, plus rien.
    const mesurer = async () => {
      await page.click("button.photo-du-jour");
      const mesures = await page.locator(".photo-ouverte").evaluate(async i => {
        await i.decode();
        const { width, height } = i.getBoundingClientRect();
        return { vraie: [i.naturalWidth, i.naturalHeight], proportion: width / height };
      });
      await page.locator('[role="dialog"] >> text="Changer"').waitFor();
      return mesures;
    };
    for (const [largeur, hauteur, attendu] of [
      [1600, 1200, [800, 600]],
      [900, 1600, [450, 800]],
      [300, 200, [300, 200]],
    ]) {
      const image = await page.evaluate(
        ([l, h]) => {
          const toile = Object.assign(document.createElement("canvas"), { width: l, height: h });
          // Une couleur par image : leurs vignettes doivent différer.
          Object.assign(toile.getContext("2d"), { fillStyle: `hsl(${l % 360} 80% 50%)` }).fillRect(0, 0, l, h);
          return toile.toDataURL("image/png").split(",")[1];
        },
        [largeur, hauteur],
      );
      const avant = await page.locator(".photo-du-jour img").getAttribute("src");
      await page.click("button.photo-du-jour");
      await page.click('[role="dialog"] >> text="Changer"');
      await page.setInputFiles('[role="dialog"] input', {
        name: "photo.png",
        mimeType: "image/png",
        buffer: Buffer.from(image, "base64"),
      });
      await page.waitForFunction(src => document.querySelector(".photo-du-jour img").src != src, avant);
      await page.locator('[role="dialog"]').waitFor({ state: "detached" });
      const { vraie, proportion } = await mesurer();
      assert.deepEqual(vraie, attendu);
      assert(Math.abs(proportion - largeur / hauteur) < 0.02, "photo déformée");
      await page.click('[role="dialog"] >> text="Fermer"');
    }
    // Le geste Retour d'Android referme la photo, et elle seule : ni l'app, ni la page du dessous.
    const geste = () =>
      page.evaluate(() => {
        const b = [...document.querySelectorAll("#back")].pop();
        b?.click();
        return !!b;
      });
    await page.click("button.photo-du-jour");
    await page.locator('[role="dialog"]').waitFor();
    assert(await geste(), "Retour quitterait l'app");
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    assert.equal(await page.locator(".tile").count(), 8);
    await page.click('[aria-label="Calendrier"]');
    await page.click("button.photo-du-jour");
    await page.locator('[role="dialog"]').waitFor();
    await geste();
    await page.locator('[role="dialog"]').waitFor({ state: "detached" });
    await page.locator(".mois").first().waitFor();
    await geste();
    await page.locator(".tile").first().waitFor();
    const lireLaBase = () =>
      page.evaluate(
        () =>
          new Promise(bien => {
            const o = indexedDB.open("nisshin2", 1);
            o.onsuccess = () => {
              const d = o.result.transaction("rayon").objectStore("rayon").getAllKeys();
              d.onsuccess = () => (o.result.close(), bien(d.result.map(c => String(c).split(":")[0])));
            };
          }),
      );
    assert((await lireLaBase()).includes("grande"));
    await page.click("button.photo-du-jour");
    await page.click('[role="dialog"] >> text="Enlever"');
    await page.locator('.photo-du-jour[aria-label="Photo ou film"]').waitFor();
    await page.waitForTimeout(300);
    assert(!(await lireLaBase()).some(c => c == "grande" || c == "photo"));
    await prendreLaPhoto(page);
    // Chercher : tous les mots, sans se soucier des accents ; Retour ramène à la recherche.
    await page.click('[aria-label="Raconte"]');
    const champ = '[aria-label="Chercher dans ton carnet"]';
    await page.fill(champ, "karting montauban");
    assert.equal(await page.locator(".jour-trouve").count(), 1);
    await page.click(".jour-trouve");
    await page.locator('.mois .choisi[aria-pressed="true"]').waitFor();
    await page.click("#back");
    assert.equal(await page.locator(".jour-trouve").count(), 1);
    await page.fill(champ, "");
    // Une graine, puis un rêve qui en devient une.
    await page.click('[aria-label="Mes graines"]');
    // La première fois, l'app demande quoi faire pousser. Une seule sorte : elle ne s'écrit nulle part.
    assert(await page.locator('[role="dialog"] .btn:text-is("C\'est parti")').isDisabled());
    await page.click('[role="dialog"] .chip:text-is("Cinéma")');
    await page.click('text="C\'est parti"');
    assert.equal(await page.locator('[role="dialog"] .sortes').count(), 0);
    await page.fill('[aria-label="Une nouvelle idée"]', "Un phare la nuit");
    await page.click('text="Semer"');
    await page.click(".graine > button");
    await page.click('.graine .chip:text-is("En écriture")');
    await page.click('text="Fermer"');
    await page.click('[aria-label="Accueil"]');
    await page.click('.tile:has-text("Sommeil")');
    await page.click('text="En faire une graine de film"');
    await page.click("#back");
    assert.deepEqual(
      (await garde(page)).graines.map(g => [g.x, g.e]),
      [
        ["Un train dans la neige", undefined],
        ["Un phare la nuit", 1],
      ],
    );
    // Le mail emporte tout : le journal, la photo et l'état gardé cette semaine.
    await page.click('[aria-label="Réglages"]');
    await page.click('.onglet:has-text("Données")');
    await page.click('summary:has-text("Envoyer par mail")');
    await page.click('text="Préparer le mail"');
    await page.locator("details[open] >> text=Choisis à qui l'envoyer").waitFor();
    assert.equal(await page.locator("nav .pastille").count(), 0);
    const mail = await page.evaluate(() => JSON.parse(window.mails[0]));
    assert.equal(Object.keys(mail.photos).length, 1);
    // Les grandes restent sur le téléphone : la copie ne porte que des vignettes.
    assert(!JSON.stringify(mail).includes("grande:") && Object.values(mail.photos)[0].length < 40_000);
    assert.equal(Object.keys(mail.archives).length, 1);
    // Tout effacer par erreur, puis revenir en arrière.
    await page.evaluate(() => {
      const j = JSON.parse(localStorage["nisshin2.journal"]);
      window.copie("lu", JSON.stringify({ d: { "2020-01-01": { men: { Joie: true } } }, name: j.name }));
    });
    await page.click('summary:has-text("Google Drive")');
    await page.click('text="Remplacer par la sauvegarde"');
    assert.deepEqual(Object.keys((await garde(page)).d), ["2020-01-01"]);
    await page.click('summary:has-text("Revenir en arrière")');
    await page.locator("details[open] .chip").last().click();
    await page.click('text="Remplacer par la sauvegarde"');
    await page.locator("details[open] >> text=C'est fait.").waitFor();
    assert.equal(Object.keys((await garde(page)).d).length, 3);
    // Le livre : mes bons moments, et Retour vers le calendrier.
    await page.click('[aria-label="Accueil"]');
    await page.click('[aria-label="Calendrier"]');
    await page.click('text="Année"');
    await page.click('text="Ouvrir mon livre"');
    // Au Nouvel An, le jour cherché plus haut est de l'année d'avant : on ouvre celle d'aujourd'hui.
    await page.click(`.editions .chip:text-is("Année ${ilYA(0).slice(0, 4)}")`);
    await page.locator('.livre >> text="Un café"').waitFor();
    assert.equal(await page.locator(".livre .planche img").count(), 1);
    await page.click("#back");
    await page.locator('.segment .on:text-is("Année")').waitFor();
    // Des albums au mur ; sans image en ligne, un tableau prend la place.
    let reponse = true;
    await page.route("https://en.wikipedia.org/**", route => {
      const titres = new URL(route.request().url()).searchParams.get("titles").split("|");
      const pages = titres.map(title => ({
        title,
        ...(reponse && { thumbnail: { source: "https://upload.wikimedia.org/pochette.png" } }),
      }));
      route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { query: { pages } } });
    });
    await page.route("https://upload.wikimedia.org/**", route => route.fulfill({ path: SITE + "/icone-180.png" }));
    const auMur = async (oter, mettre) => {
      await page.click('[aria-label="Réglages"]');
      await page.click('.onglet:has-text("Contenu")');
      await page.click(`.rangee .chip:text-is("${mettre}")`);
      await page.click(`.rangee .chip:text-is("${oter}")`);
      await page.click('[aria-label="Accueil"]');
      await page.click('[aria-label="Page d’accueil"]');
    };
    // Une autre œuvre, une seule fois par jour ; c'est elle que la galerie retient.
    await page.click('[aria-label="Accueil"]');
    await page.click('[aria-label="Page d’accueil"]');
    const prevue = await page.locator(".frame img").getAttribute("alt");
    await page.click('[aria-label="Tirer une autre œuvre"]');
    await page.waitForFunction(t => document.querySelector(".frame img").alt != t, prevue);
    assert.equal(await page.locator('[aria-label="Tirer une autre œuvre"]').count(), 0);
    assert.deepEqual(Object.keys((await garde(page)).autre), [ilYA(0)]);
    await page.evaluate(() => {
      const j = JSON.parse(localStorage["nisshin2.journal"]);
      delete j.autre;
      localStorage["nisshin2.journal"] = JSON.stringify(j);
    });
    await page.reload();
    await page.click(".start");
    await auMur("Tableaux", "Albums");
    await page.locator('text="L’album du jour"').waitFor();
    await page.locator('.frame img[src$="pochette.png"]').waitFor();
    // Un appui long range l'album du jour dans la bibliothèque.
    await page.locator(".frame").hover();
    await page.mouse.down();
    await page.locator(".card").waitFor();
    await page.mouse.up();
    await page.waitForTimeout(120);
    await page.click('.card >> text="À écouter"');
    await page.click('.card >> text="Écouté"');
    await page.locator("text=✓ Dans ta bibliothèque").waitFor();
    await page.click('.card >> text="Fermer"');
    const rangees = (await garde(page)).lib.filter(o => o.type == "Album");
    assert.equal(rangees.length, 1);
    assert.equal(rangees[0].status, "Terminé");
    await page.click(".start");
    reponse = false;
    await auMur("Albums", "Films");
    await page.locator('text="L’œuvre du jour"').waitFor();
    await page.locator('.frame img[src$=".webp"]').waitFor();
    await page.context().close();
  }

  /** Choisir ce que l'app montre, tenir ses habitudes, et relire sa vie dans le calendrier. */
  async function monNisshin() {
    const cinq = new Date();
    cinq.setDate(cinq.getDate() + 5);
    const dansCinqJours = new Date(cinq - cinq.getTimezoneOffset() * 60_000).toISOString().slice(0, 10),
      people = journal.people.map(p => (p.name == "Léa" ? { ...p, anniv: dansCinqJours.slice(5) } : p));
    const page = await ouvrir({ reducedMotion: "reduce" }, { ...journal, people }, () => {
      window.rappels = [];
      window.Telephone = {
        barres() {},
        agenda: () => '{"etat":"permission"}',
        copieLieu: () => "Drive",
        copieChiffree: () => "non",
        copieEcrire: texte => localStorage.setItem("copie envoyée", texte),
        protection: () => "{}",
        rappels: contenu => void window.rappels.push(JSON.parse(contenu)),
        rappelsPermis: () => true,
        rappelsAutoriser() {},
      };
    });
    const allerA = async (onglet, page) => {
      await page.click('[aria-label="Réglages"]');
      await page.click(`.onglet:has-text("${onglet}")`);
    };
    await page.locator("text=Dans 5 jours, Léa fête son anniversaire").waitFor();
    await page.click(".start");
    assert.equal(await page.locator(".tile").count(), 8);
    // Les habitudes : une seule touche, puis une quantité.
    await page.click(".titre-lien");
    await page.click("text=Méditer");
    await page.click('.card >> text="Ajouter"');
    await page.click("text=Boire de l'eau");
    await page.click('.card >> text="Ajouter"');
    assert.equal((await garde(page)).dec, undefined);
    await page.click('.habitude [aria-label="Méditer"]');
    await page.locator("text=1 sur 7 cette semaine").first().waitFor();
    // Une sur deux : la découverte s'ouvre, et reste.
    await page.locator("text=Ta découverte du jour").waitFor();
    for (let i = 0; i < 8; i++) await page.click('.habitude [aria-label^="Boire de l\'eau"]');
    // Des traits sur le tableau.
    assert.ok((await page.locator(".tableau path").count()) >= 3);
    const jour = Object.keys((await garde(page)).hd)[0];
    assert.deepEqual(Object.values((await garde(page)).hd[jour]), [1, 2]);

    // Essentiel : trois tuiles, des pages en moins, et rien de perdu.
    await allerA("Contenu", page);
    await page.click(".formules >> text=Essentiel");
    assert.equal(await page.locator("nav button").count(), 3);
    // Puis à la carte : le Cercle revient.
    await page.click('.bascule:has-text("Cercle")');
    assert.equal(await page.locator("nav button").count(), 4);
    await page.click("nav button >> nth=0");
    assert.equal(await page.locator(".tile").count(), 3);
    await page.click('.tile:has-text("Mental")');
    assert.equal(await page.locator(".row").count(), 2);
    await page.click('text="Joie"');
    // Trois rappels au plus, et silence quand la journée est faite.
    await allerA("Moi", page);
    // L'heure suit le réglage, pas la langue du téléphone.
    await page.click('text="9:00 PM"');
    await page.click('summary:has-text("Rappels")');
    await page.click("text=Me rappeler de noter ma journée");
    await page.click("text=+ Un autre rappel");
    await page.click("text=+ Un autre rappel");
    assert.equal(await page.locator("text=+ Un autre rappel").count(), 0);
    const dernier = () => page.evaluate(() => window.rappels.at(-1));
    assert.equal(await page.locator('.heure-de-rappel >> text="PM"').count(), 2);
    await page.click('text="21:00"');
    await page.locator('[aria-label="Heure du rappel 1, heures"]').pressSequentially("2230");
    assert.equal((await dernier()).heures[0], "22:30");
    await page.locator('[aria-label="Heure du rappel 1, heures"]').pressSequentially("2100");
    assert.deepEqual((await dernier()).heures, ["21:00", "08:00", "13:00"]);
    assert.equal((await dernier()).faite, "");
    assert.equal((await dernier()).vibre, false);
    await page.click('[role="switch"]:has-text("Faire vibrer")');
    assert.equal((await dernier()).vibre, true);
    // Les phrases ne citent le journal et les proches que si on le demande.
    assert.deepEqual((await dernier()).messages, {});
    await page.click("text=Rappels personnels");
    const prevues = async () => Object.values((await dernier()).messages).flat(),
      textes = async () => (await prevues()).map(m => m.texte).join();
    assert.equal((await prevues()).length, 14 * 3);
    assert.match(await textes(), /petit mot à (Paul|Marie-Claire|Inès)/);
    // Un anniversaire dans cinq jours : la veille au dernier rappel, le jour même au premier.
    const fetes = (await prevues()).filter(m => m.famille == "anniversaires");
    assert.deepEqual(
      fetes.map(m => [m.texte, m.toujours]),
      [
        ["Demain, Léa fête son anniversaire.", true],
        ["Aujourd'hui, Léa fête son anniversaire.", true],
      ],
    );
    const { messages } = await dernier();
    assert.equal(
      messages[dansCinqJours].findIndex(m => m.famille == "anniversaires"),
      1,
    );
    // Deux dimanches en deux semaines ; un anniversaire le lendemain passe avant le bilan.
    const dimanches = Object.keys(messages).filter(d => new Date(d + "T12:00").getDay() == 0);
    assert.equal(dimanches.length, 2);
    for (const d of dimanches) assert.match(messages[d][0].famille, /bilan|anniversaires/);
    // Les dessins suivent, une fois prêts.
    await page.waitForFunction(() => window.rappels.at(-1).images.anniversaires?.length > 200);
    await page.click('.chip.on:has-text("Mes proches")');
    assert.doesNotMatch(await textes(), /petit mot|petit message/);
    // Un rappel ouvre la bonne page.
    await page.evaluate(() => window.ouvrirPage("Bilan"));
    await page.locator("text=Ma semaine").waitFor();
    await page.click("nav button >> nth=0");
    for (let i = 0; i < 3; i++) {
      await page.locator(".tile").nth(i).click();
      if (!(await page.locator('[aria-label="Rouvrir la tuile"]').count()))
        await page.click('[aria-label="Marquer comme terminée"]');
      await page.click("#back");
    }
    assert.equal((await dernier()).faite, jour);

    // Le calendrier relit la journée.
    await page.click('[aria-label="Calendrier"]');
    await page.click('text="Mois"');
    await page.locator('dd:text-is("Joie"), summary:has-text("Joie")').first().waitFor();
    await page.click('text="Année"');
    assert.equal(await page.locator(".annee button").count(), 12);

    // Les données fictives remplissent tout, sans toucher au vrai journal ni à sa copie.
    const vrai = await garde(page);
    await page.evaluate(() => localStorage.removeItem("copie envoyée"));
    await allerA("Données", page);
    await page.click('text="Voir avec des données fictives"');
    await page.locator(".fictif").waitFor();
    await page.click(".start");
    await page.locator(".tile").nth(3).click();
    await page.click('[aria-label="Marquer comme terminée"], [aria-label="Rouvrir la tuile"]');
    await page.click('[aria-label="Accueil"]');
    await page.click('[aria-label="Calendrier"]');
    await page.click('text="Tendances"');
    await page.locator(".cartes .panel").nth(5).waitFor();
    await page.click('text="1 an"');
    await page.locator("text=Ce qui va ensemble").waitFor();
    await page.locator(".cartes .panel").nth(4).click();
    await page.locator("svg.stats").first().waitFor();
    // Glisser vers une autre courbe, puis Retour : aux tendances, pas aux tuiles.
    const titreDeLaCourbe = await page.locator("h1").innerText();
    await page
      .locator("svg.stats")
      .first()
      .evaluate(e => {
        const toucher = (type, liste, x) =>
          e.dispatchEvent(
            Object.assign(new Event(type, { bubbles: true }), { [liste]: [{ clientX: x, clientY: 300 }] }),
          );
        toucher("touchstart", "touches", 80);
        toucher("touchend", "changedTouches", 260);
      });
    assert.notEqual(await page.locator("h1").innerText(), titreDeLaCourbe);
    // La flèche fait le chemin inverse.
    await page.click('[aria-label="Après"]');
    assert.equal(await page.locator("h1").innerText(), titreDeLaCourbe);
    await page.locator("svg.stats").first().waitFor();
    await page.click("#back");
    await page.locator('.segment .on:text-is("Tendances")').waitFor();
    // Glisser change de mois.
    await page.click('text="Mois"');
    const mois = await page.locator(".entre h3").innerText();
    await page.locator(".mois").evaluate(e => {
      // Le moteur de Safari ne laisse pas fabriquer de vrais touchers.
      const toucher = (type, liste, x) =>
        e.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { [liste]: [{ clientX: x, clientY: 300 }] }));
      toucher("touchstart", "touches", 80);
      toucher("touchend", "changedTouches", 260);
    });
    assert.notEqual(await page.locator(".entre h3").innerText(), mois);
    await page.click('text="Tendances"');
    await page.locator(".cartes .panel").first().click();
    for (const duree of ["30 jours", "3 mois", "1 an"]) await page.locator(`.chip:text-is("${duree}")`).first().click();
    await page.evaluate(() => dispatchEvent(new Event("visibilitychange")));
    assert.deepEqual(await garde(page), vrai);
    // La copie partie en quittant la page est celle du vrai journal, jamais du faux.
    const copiee = await page.evaluate(() => localStorage["copie envoyée"]);
    if (copiee) assert.deepEqual(JSON.parse(copiee).d, vrai.d);
    await page.click(".fictif");
    await page.locator(".fictif").waitFor({ state: "detached" });
    await page.locator(".start").waitFor();
    assert.deepEqual(await garde(page), vrai);
    assert.equal(await page.evaluate(() => localStorage["nisshin2.journalFictif"]), undefined);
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
    // Le logo d'origine s'ouvre selon le mouvement ; les autres emblèmes ont leur animation, la même partout.
    const page = await ouvrir({}, { ...journal, mouv, logo: "origine" });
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
    for (const [nom, traits] of [
      ["Daruma", 6],
      ["L'éveil", 6],
    ]) {
      await page.click(`.logos button:has-text("${nom}")`);
      if (nom == "Daruma") {
        await page.click('[aria-label="Noir"]');
        assert.equal((await garde(page)).dar, "noir");
      }
      await page.click("text=Revoir l'ouverture");
      await page
        .locator(".dawn .embleme path")
        .nth(traits - 1)
        .waitFor({ state: "attached" });
      await page.locator(".dawn").waitFor({ state: "detached" });
    }
    // Rejouer l'ouverture ne touche pas au journal.
    assert.equal((await garde(page)).people.length, 6);
    await page.context().close();
  }

  const SEULS = {
    ...{
      cercle,
      empreinte,
      bibliotheque,
      carnet,
      travail,
      sante,
      projets,
      planner,
      retours,
      clavier,
      curseurs,
      nouveautes,
      liaisons,
      suites,
      voix,
      fois,
      ia,
      japonais,
      abime,
      univers,
      proches,
      titres,
      autres,
      artistes,
      vitrine,
      choisir,
      morceaux,
      famille,
      glisser,
      pyramide,
      tidal,
      ordinateur,
      questions,
      vitesse,
      souhaits,
      guide,
      ludique,
      cases,
      envies,
      lecture,
      envois,
      soins,
      monNisshin,
      sons,
      usage,
      cadres,
    },
    versions1: async () => {
      await reprendreLaVersion1();
      await copieDeLaVersion1();
    },
    styles1: () => styles(STYLES.slice(0, 8)),
    styles2: () => styles(STYLES.slice(8)),
    mouvements: () => mouvements("encre"),
  };
  /** Les mêmes essais, répartis : le moteur de Safari les passe tous sur GitHub, en quatre machines à la fois. */
  const GROUPES = {
    // « usage » en dernier : il coupe le serveur, pour essayer hors ligne.
    safari1: ["mouvements", "cercle", "empreinte", "bibliotheque", "versions1", "envies", "usage"],
    safari2: ["carnet", "travail", "sante", "projets", "retours", "clavier", "cases", "lecture", "envois"],
    safari3: [
      "planner",
      "curseurs",
      "nouveautes",
      "liaisons",
      "proches",
      "soins",
      "titres",
      "autres",
      "artistes",
      "vitrine",
    ],
    safari4: [
      "suites",
      "voix",
      "fois",
      "ia",
      "japonais",
      "abime",
      "univers",
      "monNisshin",
      "guide",
      "ludique",
      "cases",
      "envies",
      "choisir",
      "morceaux",
      "famille",
      "glisser",
      "pyramide",
      "tidal",
      "ordinateur",
      "questions",
      "vitesse",
      "souhaits",
    ],
  };
  if (GROUPES[MOITIE])
    for (const nom of GROUPES[MOITIE]) {
      const depart = Date.now();
      enCours = nom;
      await SEULS[nom]();
      console.log(nom, Math.round((Date.now() - depart) / 1000) + " s");
    }
  else if (SEULS[MOITIE]) await SEULS[MOITIE]();
  else if (MOITIE != "usage") {
    await Promise.all([styles(STYLES.slice(0, 8)), styles(STYLES.slice(8))]);
    await cadres();
  }
  if (MOITIE != "styles" && !SEULS[MOITIE] && !GROUPES[MOITIE]) {
    // Une à la fois : plusieurs animations en même temps étouffent une petite machine.
    for (const mouv of ["", "encre", "jarvis", "classique"]) await mouvements(mouv);
    await cercle();
    await empreinte();
    await bibliotheque();
    await carnet();
    await travail();
    await sante();
    await projets();
    await planner();
    await retours();
    await clavier();
    await curseurs();
    await nouveautes();
    await liaisons();
    await suites();
    await voix();
    await fois();
    await ia();
    await japonais();
    await abime();
    await univers();
    await proches();
    await titres();
    await autres();
    await artistes();
    await vitrine();
    await choisir();
    await morceaux();
    await famille();
    await glisser();
    await pyramide();
    await tidal();
    await souhaits();
    await guide();
    await ludique();
    await cases();
    await envies();
    await lecture();
    await envois();
    await soins();
    await monNisshin();
    await reprendreLaVersion1();
    await copieDeLaVersion1();
    if (MOTEUR != "webkit") await sons();
    await usage();
  }
  assert.deepEqual(
    // Safari se plaint quand la page se ferme pendant que l'archive de la semaine se comprime, ou qu'un de nos propres fichiers
    // arrive : rien ne se perd, tout se refait. Un fichier de la même adresse ne peut pas être refusé pour une autre raison.
    erreurs.filter(e => !/open-meteo|Failed to load resource|(blob:|localhost:)\S+ due to access control/.test(e)),
    [],
  );
  console.log("Version web : tout passe");
  process.exit();
})().catch(e => {
  console.error(e, e.actual);
  process.exit(1);
});
