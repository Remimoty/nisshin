// Prépare la carte du monde du Planner (public/monde/pays.json). Déjà fait : à relancer seulement pour changer un nom ou la finesse.
// Dans un dossier à part : npm install world-atlas topojson-client topojson-simplify d3-geo i18n-iso-countries,
// y copier ce fichier, puis : node carte.mjs /chemin/vers/public/monde/pays.json
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import * as simplifier from "topojson-simplify";
const requis = createRequire(import.meta.url),
  noms = requis("i18n-iso-countries");
for (const langue of ["fr", "en"]) noms.registerLocale(requis(`i18n-iso-countries/langs/${langue}.json`));

/** Les noms trop longs ou trop officiels, et les lieux sans numéro international. */
const MIEUX = {
    ...{ 840: "États-Unis|United States", 826: "Royaume-Uni|United Kingdom", 643: "Russie|Russia" },
    ...{ 410: "Corée du Sud|South Korea", 408: "Corée du Nord|North Korea", 336: "Vatican|Vatican City" },
    ...{ 834: "Tanzanie|Tanzania", 748: "Eswatini|Eswatini", 104: "Birmanie|Myanmar", 96: "Brunei|Brunei" },
    ...{ 158: "Taïwan|Taiwan", 760: "Syrie|Syria", 498: "Moldavie|Moldova", 583: "Micronésie|Micronesia" },
    ...{ 807: "Macédoine du Nord|North Macedonia", 418: "Laos|Laos", 275: "Palestine|Palestine", 364: "Iran|Iran" },
    ...{ 270: "Gambie|Gambia", 156: "Chine|China", 180: "Congo-Kinshasa|DR Congo", 178: "Congo-Brazzaville|Congo" },
    ...{ 238: "Îles Malouines|Falkland Islands", 850: "Îles Vierges américaines|US Virgin Islands" },
    ...{ 92: "Îles Vierges britanniques|British Virgin Islands", 384: "Côte d'Ivoire|Ivory Coast" },
    ...{
      86: "Océan Indien britannique|British Indian Ocean",
      260: "Terres australes françaises|French Southern Lands",
    },
    ...{ 239: "Géorgie du Sud|South Georgia", 334: "Îles Heard et McDonald|Heard and McDonald Islands" },
    ...{ 663: "Saint-Martin, côté français|Saint Martin, French side", 203: "Tchéquie|Czechia" },
    ...{ 534: "Saint-Martin, côté néerlandais|Sint Maarten", 784: "Émirats arabes unis|United Arab Emirates" },
    ...{ 214: "République dominicaine|Dominican Republic", 140: "Centrafrique|Central African Republic" },
    ...{ 682: "Arabie saoudite|Saudi Arabia", 792: "Turquie|Turkey" },
    ...{
      "N. Cyprus": "Chypre du Nord|Northern Cyprus",
      "Indian Ocean Ter.": "Îles Christmas et Cocos|Christmas Island",
    },
  },
  LARGEUR = 360,
  HAUTEUR = 190;

let monde = simplifier.presimplify(JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json")));
monde = simplifier.simplify(monde, simplifier.quantile(monde, 0.45));
const pays = feature(monde, monde.objects.countries).features.filter(
    // Sans l'Antarctique, ni un glacier disputé, ni un récif australien au même numéro que l'Australie.
    p => p.geometry && p.id != "010" && !/Siachen|Ashmore/.test(p.properties.name),
  ),
  dessiner = geoPath(
    geoNaturalEarth1().fitSize([LARGEUR, HAUTEUR], { type: "FeatureCollection", features: pays }),
  ).digits(2),
  lignes = pays.flatMap(p => {
    const trace = dessiner(p),
      officiel = p.properties.name;
    if (!trace) return [];
    const [fr, en] = (MIEUX[+p.id] ?? MIEUX[officiel])?.split("|") ?? [
        noms.getName(p.id ?? "", "fr") || officiel,
        noms.getName(p.id ?? "", "en") || officiel,
      ],
      [[x0, y0], [x1, y1]] = dessiner.bounds(p),
      // Trop petit pour être touché : un point par-dessus.
      petit = Math.max(x1 - x0, y1 - y0) < 1.2;
    return [[p.id ?? officiel, fr, en, trace, ...(petit ? [dessiner.centroid(p).map(v => +v.toFixed(2))] : [])]];
  });
writeFileSync(process.argv[2], "[\n" + lignes.map(l => JSON.stringify(l)).join(",\n") + "\n]\n");
console.log(lignes.length, "pays,", new Set(lignes.map(l => l[0])).size, "numéros");
