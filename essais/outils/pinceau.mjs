// Prépare les traits de pinceau des adages (public/pinceau/traits.json). À relancer si adages.txt gagne un signe nouveau.
// Usage : node essais/outils/pinceau.mjs dossier-d-animCJK      (git clone https://github.com/parsimonhi/animCJK)
import { readFileSync, writeFileSync } from "node:fs";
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
const texte = JSON.stringify(traits);
writeFileSync("public/pinceau/traits.json", texte);
console.log(`${signes.size} signes, ${Math.round(texte.length / 1024)} Ko`);
