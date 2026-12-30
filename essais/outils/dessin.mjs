// Ajoute un petit dessin de Lucide (lucide.dev, licence ISC) à src/donnees/pictos.ts.
// Usage : node essais/outils/dessin.mjs nom-français nom-chez-lucide       Exemple : disque disc-3
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , nom, lucide] = process.argv,
  FICHIER = "src/donnees/pictos.ts";
if (!/^[a-z]+$/.test(nom ?? "") || !/^[a-z0-9-]+$/.test(lucide ?? "")) throw Error("Usage : dessin.mjs nom nom-lucide");
const source = readFileSync(FICHIER, "utf8");
if (source.includes(`\n  ${nom}:`)) throw Error(`Le dessin « ${nom} » existe déjà : le journal s'en sert peut-être`);

const dossier = mkdtempSync(join(tmpdir(), "lucide-"));
const [paquet] = JSON.parse(execFileSync("npm", ["pack", "lucide-static", "--json", "--pack-destination", dossier]));
execFileSync("tar", ["-xzf", join(dossier, paquet.filename), "-C", dossier, `package/icons/${lucide}.svg`]);
const trace = readFileSync(join(dossier, "package/icons", lucide + ".svg"), "utf8")
  .replace(/<!--[^]*?-->|<svg[^>]*>|<\/svg>/g, "")
  .replace(/\s+/g, " ")
  .replace(/> </g, "><")
  .replace(/ \/>/g, "/>")
  .trim();
writeFileSync(FICHIER, source.replace(/\n};/, `\n  ${nom}: '${trace}',\n};`));
console.log(`${nom} ajouté`);
