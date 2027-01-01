// Prépare les traits de pinceau des adages (public/pinceau/traits.bin). À relancer si adages.txt gagne un signe nouveau.
// Usage : node essais/outils/pinceau.mjs dossier-d-animCJK      (git clone https://github.com/parsimonhi/animCJK)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ranger } from "./traits.mjs";
const dossier = process.argv[2],
  signes = new Set(
    readFileSync("src/donnees/adages.txt", "utf8")
      .trim()
      .split("\n")
      .flatMap(ligne => [...ligne.split("|")[2].replace("/", "")])
      // Les douze animaux, pour « Ciel et nombres ».
      .concat([..."子丑寅卯辰巳午未申酉戌亥"]),
  ),
  traits = {};
for (const fichier of ["graphicsJa.txt", "graphicsJaKana.txt"])
  for (const ligne of readFileSync(`${dossier}/${fichier}`, "utf8").split("\n").filter(Boolean)) {
    const { character, strokes, medians } = JSON.parse(ligne);
    // Le contour de chaque trait, puis le chemin du pinceau qui le remplit.
    if (signes.has(character)) traits[character] = strokes.map((contour, i) => [contour, medians[i]]);
  }
const absents = [...signes].filter(s => !traits[s]);
if (absents.length) throw Error("Sans tracé : " + absents.join(" "));
const rangees = ranger(traits);
writeFileSync("public/pinceau/traits.bin", rangees);
console.log(`${signes.size} signes, ${Math.round(rangees.length / 1024)} Ko`);

// Tous les signes courants, pour écrire en japonais une phrase de la personne : par paquets, on ne lit que ceux qu'il faut.
const PAQUETS = 96,
  paquets = Array.from({ length: PAQUETS }, () => ({}));
// Les signes de l'école et des prénoms : au-delà, la police du téléphone suffit.
const courants = new Set(
  readFileSync(`${dossier}/dictionaryJa.txt`, "utf8")
    .split("\n")
    .filter(l => /"set":\["g[1-8]"/.test(l))
    .map(l => JSON.parse(l).character),
);
let combien = 0;
for (const fichier of ["graphicsJa.txt", "graphicsJaKana.txt"])
  for (const ligne of readFileSync(`${dossier}/${fichier}`, "utf8").split("\n").filter(Boolean)) {
    const { character, strokes, medians } = JSON.parse(ligne);
    if (signes.has(character) || (fichier == "graphicsJa.txt" && !courants.has(character))) continue;
    paquets[character.codePointAt(0) % PAQUETS][character] = strokes.map((contour, i) => [contour, medians[i]]);
    combien++;
  }
mkdirSync("public/pinceau/tous", { recursive: true });
paquets.forEach((p, i) => writeFileSync(`public/pinceau/tous/${i}.bin`, ranger(p)));
console.log(`${combien} autres signes`);

// Les signes que l'univers « Sumi » dessine lui-même : le menu, les tuiles, les émotions, les jours et les nombres.
const sumi = {},
  tousLesSignes = Object.assign({}, traits, ...paquets);
for (const s of "家語縁暦蔵道設眠体心知機日他始済新平喜福静恩誇志悲失懐孤暇圧憂怒悔一二三四五六七八九十月火水木金土")
  sumi[s] = tousLesSignes[s].map(([contour]) => contour).join("");
writeFileSync("src/univers/sumi/signes.json", JSON.stringify(sumi) + "\n");
console.log(`${Object.keys(sumi).length} signes pour Sumi`);
