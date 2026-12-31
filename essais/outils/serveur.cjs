const http = require("http"),
  fs = require("fs"),
  path = require("path");

const TYPES = {
  ...{ html: "text/html", css: "text/css", js: "text/javascript", png: "image/png", webp: "image/webp" },
  ...{ woff2: "font/woff2", webmanifest: "application/manifest+json", json: "application/json" },
};
/** Sert un dossier déjà fabriqué. Sans numéro, le port est choisi libre. */
exports.servir = (dossier, port = 0) =>
  new Promise(pret => {
    const serveur = http
      .createServer((question, reponse) => {
        const fichier = path.join(dossier, path.normalize(question.url.split("?")[0]).slice(1) || "index.html");
        fs.readFile(fichier, (erreur, contenu) => {
          reponse.writeHead(erreur ? 404 : 200, { "content-type": TYPES[fichier.split(".").pop()] || "text/plain" });
          reponse.end(contenu);
        });
      })
      .listen(port, () => pret(`http://localhost:${serveur.address().port}/`));
  });

/** L'app Android, en faux : ce que la page attend du téléphone. À compléter selon ce qu'on regarde. */
exports.FAUX_TELEPHONE = `window.Telephone = {
  barres() {}, marges: () => "30,16", agenda: () => '{"etat":"aucun"}', copieLieu: () => null,
  copieChiffree: () => "non", copieChoisir() {}, copieEnvoyer() {}, protection: () => "{}", ecouter() {}, arreter() {} };
localStorage["nisshin2.phraseRare"] = "1";
localStorage["nisshin2.phrases"] ??= JSON.stringify(
  [[new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10), "7"]]);
localStorage["nisshin2.verrouChoisi"] = 1; localStorage["nisshin2.copieRemise"] = Date.now();`;
