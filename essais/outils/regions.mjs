// Prépare les régions et les villes de chaque pays (public/monde/regions/NNN.json). Déjà fait : à relancer seulement pour changer un nom
// ou la finesse. Données : Natural Earth, domaine public. Dans un dossier à part :
// npm install topojson-server topojson-client topojson-simplify d3-geo i18n-iso-countries, y copier ce fichier, y télécharger
// ne_10m_admin_1_states_provinces.geojson et ne_10m_populated_places.geojson (dépôt nvkelso/natural-earth-vector), puis :
// node regions.mjs <régions> <villes> /chemin/vers/public/monde
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance, geoPath, geoTransform } from "d3-geo";
import { feature, mergeArcs } from "topojson-client";
import { topology } from "topojson-server";
import * as simplifier from "topojson-simplify";
const iso = createRequire(import.meta.url)("i18n-iso-countries");
const [, , REGIONS, VILLES, SORTIE] = process.argv,
  regions = JSON.parse(readFileSync(REGIONS)).features,
  villes = JSON.parse(readFileSync(VILLES)).features,
  LARGEUR = 360,
  HAUTEUR = 320,
  /** Deux morceaux trop éloignés ne tiennent pas sur la même carte. En kilomètres, et davantage pour un très grand pays. */
  LOIN = 800;

const FRANCAIS = {
  ...{ England: "Angleterre", Scotland: "Écosse", Wales: "Pays de Galles", "Northern Ireland": "Irlande du Nord" },
  ...{ Toscana: "Toscane", Sicily: "Sicile", Sicilia: "Sicile", Sardegna: "Sardaigne", Lombardia: "Lombardie" },
  ...{ Piemonte: "Piémont", Veneto: "Vénétie", Lazio: "Latium", Campania: "Campanie", Puglia: "Pouilles" },
  ...{ Apulia: "Pouilles", Calabria: "Calabre", Liguria: "Ligurie", Umbria: "Ombrie", Abruzzo: "Abruzzes" },
  ...{
    Marche: "Marches",
    "Emilia-Romagna": "Émilie-Romagne",
    "Valle d'Aosta": "Vallée d'Aoste",
    Basilicata: "Basilicate",
  },
  ...{ "Trentino-Alto Adige": "Trentin-Haut-Adige", "Friuli-Venezia Giulia": "Frioul-Vénétie julienne" },
  ...{ Andalucía: "Andalousie", Cataluña: "Catalogne", Aragón: "Aragon", "Castilla y León": "Castille-et-León" },
  ...{
    "Castilla-La Mancha": "Castille-La Manche",
    Galicia: "Galice",
    Valenciana: "Pays valencien",
    Navarra: "Navarre",
  },
  ...{ "Foral de Navarra": "Navarre", "País Vasco": "Pays basque", Extremadura: "Estrémadure", Asturias: "Asturies" },
  ...{ "Islas Baleares": "Baléares", "Canary Is.": "Canaries", Murcia: "Murcie", Cantabria: "Cantabrie" },
};
/** « Préfecture d'Ōita » se lit mieux « Ōita ». */
const court = nom =>
  nom
    .replace(
      /^(Préfecture|Province|Comté|Région|Oblast|District|Département|État|Gouvernorat|Wilaya|Canton) (autonome )?(de la |de l'|de |du |des |d'|d’)/i,
      "",
    )
    .replace(/^./, l => l.toUpperCase());

const parPays = Map.groupBy(regions, r => r.properties.adm0_a3);
mkdirSync(SORTIE + "/regions", { recursive: true });
let combien = 0,
  poids = 0;
for (const [a3, siennes] of parPays) {
  const numero = iso.alpha3ToNumeric(a3);
  if (!numero || siennes.length < 2) continue;
  // Des dizaines de petits morceaux : on les réunit en grandes régions, quand les données les nomment.
  const nommees = siennes.filter(r => r.properties.region).length,
    champ =
      a3 == "GBR" ? "geonunit" : a3 != "RUS" && siennes.length > 51 && nommees > siennes.length * 0.8 ? "region" : null,
    cle = r => (champ && r.properties[champ]) || r.properties.adm1_code,
    groupes = Map.groupBy(siennes, cle);
  const morceaux = [...groupes].map(([id, membres]) => ({
    ...{ id, membres, aire: membres.reduce((s, m) => s + geoArea(m), 0) },
    centre: geoCentroid({ type: "FeatureCollection", features: membres }),
  }));
  // Le plus grand ensemble de régions voisines fait la carte.
  const loin = Math.max(LOIN, 0.6 * 6371 * Math.sqrt(morceaux.reduce((s, m) => s + m.aire, 0)));
  const reste = new Set(morceaux),
    ensembles = [];
  while (reste.size) {
    const file = [[...reste][0]],
      pris = [];
    reste.delete(file[0]);
    while (file.length) {
      const m = file.pop();
      pris.push(m);
      for (const v of reste)
        if (geoDistance(m.centre, v.centre) * 6371 < loin) {
          reste.delete(v);
          file.push(v);
        }
    }
    ensembles.push(pris);
  }
  const ici = ensembles.sort((a, b) => b.reduce((s, m) => s + m.aire, 0) - a.reduce((s, m) => s + m.aire, 0))[0],
    tout = { type: "FeatureCollection", features: ici.flatMap(m => m.membres) },
    [lon, lat] = geoCentroid(tout),
    projection = geoAzimuthalEqualArea()
      .rotate([-lon, -lat])
      .fitExtent(
        [
          [6, 6],
          [LARGEUR - 6, HAUTEUR - 6],
        ],
        tout,
      ),
    // Des coordonnées déjà à plat, pour simplifier à l'œil, en pixels.
    aPlat = geoProjectPlat(tout, projection);
  let topo = simplifier.presimplify(topology({ r: aPlat }, 1e4));
  topo = simplifier.filter(simplifier.simplify(topo, 0.35), simplifier.filterWeight(topo, 0.6));
  const plat = geoPath(
      geoTransform({
        point(x, y) {
          this.stream.point(x, y);
        },
      }),
    ).digits(1),
    geometries = Map.groupBy(topo.objects.r.geometries, g => cle(g)),
    nomDe = ({ id, membres }) => {
      const p = membres[0].properties,
        brut = champ ? id : p.name_en || p.name || id;
      return champ
        ? [FRANCAIS[id] ?? id, id]
        : [
            court(p.name_fr || p.name || id),
            court(brut).replace(/ (Prefecture|Province|County|Governorate|Region|District)$/, ""),
          ];
    };
  const lignes = morceaux
    .filter(m => m.membres[0].properties.name || champ)
    .map(m => {
      const g = geometries.get(m.id);
      const trace = g && ici.includes(m) ? plat(mergeArcs2(topo, g)) : "";
      return [m.id.replace(/^[A-Z]{3}[-+]/, ""), ...nomDe(m), trace ?? ""];
    })
    .sort((a, b) => a[1].localeCompare(b[1], "fr"));
  // Les plus grandes villes, sans que leurs noms se marchent dessus.
  const places = [];
  for (const v of villes
    .filter(v => v.properties.ADM0_A3 == a3)
    .sort((a, b) => b.properties.ADM0CAP - a.properties.ADM0CAP || b.properties.POP_MAX - a.properties.POP_MAX)) {
    if (places.length >= 16) break;
    const [x, y] = projection(v.geometry.coordinates).map(n => +n.toFixed(1)),
      fr = v.properties.NAME_FR || v.properties.NAME,
      large = fr.length * 6;
    if (x < 0 || y < 0 || x > LARGEUR || y > HAUTEUR) continue;
    if (places.some(p => Math.abs(p[3] - y) < 13 && Math.abs(p[2] - x) < (large + p[0].length * 6) / 2 + 8)) continue;
    places.push([fr, v.properties.NAME_EN || v.properties.NAME, x, y, ...(v.properties.ADM0CAP ? [1] : [])]);
  }
  const texte = JSON.stringify({ r: lignes, v: places });
  writeFileSync(`${SORTIE}/regions/${numero}.json`, texte);
  combien++;
  poids += texte.length;
}
console.log(combien, "pays,", Math.round(poids / 1000), "Ko");

function geoProjectPlat(collection, projection) {
  const point = p => projection(p),
    anneaux = a => a.map(r => r.map(point));
  return {
    ...collection,
    features: collection.features.map(f => ({
      ...f,
      geometry: {
        ...f.geometry,
        coordinates:
          f.geometry.type == "Polygon" ? anneaux(f.geometry.coordinates) : f.geometry.coordinates.map(anneaux),
      },
    })),
  };
}
function mergeArcs2(topo, geometries) {
  return feature(topo, mergeArcs(topo, geometries));
}
