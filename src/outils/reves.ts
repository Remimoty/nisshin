import type { Point } from "../animations/formes";
import { modifier, type Journal } from "./journal";
import { anglais } from "./langue";
import { simplifier } from "./recit";

/* L'atlas des rêves : ce qui revient dans les descriptions, et ce qui revient ensemble. Tout se lit sur le téléphone, avec une liste de
   motifs, les prénoms du Cercle et les mots que la personne ajoute. Aucune interprétation : seulement des retrouvailles. */

export interface Motif {
  cle: string;
  nom: string;
  picto: string;
  /** Les jours où il a été rêvé, du plus récent au plus ancien. */
  jours: string[];
}
/** Un motif par ligne : clé, français, anglais, dessin, et les mots qui le trahissent, en français et en anglais, sans accents. */
const MOTIFS: [string, string, string, string, RegExp][] = [
  [
    "eau",
    "l'eau",
    "water",
    "eau",
    /\b(eaux?|mer|oceans?|vagues?|rivieres?|lacs?|piscine|nager?|nageais|noye|plage|water|sea|waves?|river|lake|swim\w*|drown\w*|beach)\b/,
  ],
  ["train", "le train", "the train", "train", /\b(trains?|gares?|metro|quai|wagons?|subway|railway)\b/],
  [
    "voiture",
    "la voiture",
    "the car",
    "voiture",
    /\b(voitures?|conduis\w*|volant|route|autoroute|garage|cars?|driving|drove|road)\b/,
  ],
  ["avion", "l'avion", "the plane", "avion", /\b(avions?|aeroport|decoll\w*|planes?|airport)\b/],
  [
    "maison",
    "la maison",
    "the house",
    "maison",
    /\b(maisons?|appartement|chambre|cuisine|grenier|cave|house|flat|bedroom|kitchen|attic|cellar)\b/,
  ],
  [
    "ecole",
    "l'école",
    "school",
    "ecole",
    /\b(ecole|college|lycee|classe|examen|prof\w*|devoirs|school|exam|teacher|classroom)\b/,
  ],
  [
    "travail",
    "le travail",
    "work",
    "travail",
    /\b(travail|boulot|bureau|chef|patron|collegues?|office|boss|colleagues?)\b/,
  ],
  ["voler", "voler", "flying", "oiseau", /\b(vol(er|ais|ait|e)|planer?|flying|flew|oiseaux?|birds?)\b/],
  ["tomber", "tomber", "falling", "descend", /\b(tomb\w+|chute|vertige|falling|fell)\b/],
  [
    "courir",
    "courir, fuir",
    "running away",
    "marche",
    /\b(cour(ir|ais|ait|s)|fui\w*|poursui\w*|echapp\w*|running|chased?|escap\w*)\b/,
  ],
  ["foret", "la forêt", "the forest", "arbre", /\b(forets?|bois|arbres?|jungle|forest|woods|trees?)\b/],
  ["montagne", "la montagne", "the mountain", "montagne", /\b(montagnes?|falaise|sommet|mountains?|cliff)\b/],
  ["ville", "la ville", "the city", "lieu", /\b(villes?|rues?|immeubles?|city|streets?|buildings?)\b/],
  ["nuit", "la nuit", "the night", "lune", /\b(nuit|obscurite|noir|lune|night|dark(ness)?|moon)\b/],
  ["feu", "le feu", "fire", "flamme", /\b(feu|incendie|brul\w*|flammes?|fire|burn\w*)\b/],
  ["neige", "la neige", "snow", "neige", /\b(neig\w*|glace|snow\w*|ice)\b/],
  [
    "animal",
    "un animal",
    "an animal",
    "chien",
    /\b(chiens?|chats?|loups?|cheval|chevaux|serpents?|animal|animaux|araignees?|dogs?|cats?|wolf|wolves|horses?|snakes?|animals?|spiders?)\b/,
  ],
  [
    "inconnu",
    "un inconnu",
    "a stranger",
    "personne",
    /\b(inconnue?s?|quelqu un|silhouette|visage|homme|femme|stranger|someone|figure|face)\b/,
  ],
  [
    "famille",
    "la famille",
    "family",
    "couple",
    /\b(famille|mere|pere|maman|papa|parents?|freres?|soeurs?|grand mere|grand pere|family|mother|father|mum|mom|dad|brother|sister)\b/,
  ],
  ["amour", "l'amour", "love", "coeur", /\b(amour\w*|embrass\w*|baiser|love|kiss\w*)\b/],
  ["enfant", "un enfant", "a child", "bebe", /\b(enfants?|bebes?|enceinte|child(ren)?|bab(y|ies)|pregnant)\b/],
  [
    "mort",
    "la mort",
    "death",
    "sablier",
    /\b(mort\w*|mourir|enterrement|cimetiere|tombe|death|dead|dying|funeral|grave)\b/,
  ],
  ["retard", "être en retard", "being late", "sablier", /\b(en retard|rater?|rate|manque|late|missed)\b/],
  ["perdu", "être perdu", "being lost", "lieu", /\b(perdue?s?|labyrinthe|cherch\w*|lost|maze)\b/],
  [
    "film",
    "un film",
    "a film",
    "film",
    /\b(films?|camera|tourn(e|age|ais)|acteurs?|cinema|movies?|shooting|actors?)\b/,
  ],
  [
    "musique",
    "la musique",
    "music",
    "musique",
    /\b(musique|concert|guitare|chanson|chant\w*|music|guitar|song|sing\w*)\b/,
  ],
  ["telephone", "le téléphone", "the phone", "telephone", /\b(telephone|portable|appel\w*|phone|calls?|calling)\b/],
  ["argent", "l'argent", "money", "argent", /\b(argent|billets?|banque|money|bank)\b/],
  ["repas", "un repas", "a meal", "repas", /\b(mang\w*|repas|table|restaurant|eat\w*|meal|dinner)\b/],
  ["fete", "une fête", "a party", "fete", /\b(fete|soiree|mariage|anniversaire|party|wedding|birthday)\b/],
  ["dents", "les dents", "teeth", "rire", /\b(dents?|tooth|teeth)\b/],
  ["combat", "se battre", "fighting", "podium", /\b(batt\w*|combat|guerre|arme\w*|fight\w*|war|weapons?)\b/],
  ["voyage", "un voyage", "a journey", "avion", /\b(voyag\w*|valises?|travel\w*|journey|suitcase)\b/],
  [
    "porte",
    "une porte",
    "a door",
    "maison",
    /\b(portes?|cles?|escaliers?|ascenseur|couloirs?|doors?|keys?|stairs|elevator|corridor)\b/,
  ],
];

const MOT = "mot:",
  PRENOM = "qui:";
/** Autant de motifs que la carte en porte sans se brouiller. */
const COMBIEN = 11;

export const texteDuReve = (j: Journal, jour: string) => {
  const x = j.d[jour]?.som?.["Description du rêve"];
  return typeof x == "string" && x.trim().length > 3 ? x.trim() : "";
};
export const joursReves = (j: Journal) =>
  Object.keys(j.d)
    .filter(jour => texteDuReve(j, jour))
    .sort()
    .reverse();

const enEntier = (mot: string) =>
  new RegExp(
    "(^|[^a-z0-9])" +
      simplifier(mot)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
      "s?($|[^a-z0-9])",
  );

/** Tout ce qui revient, du plus fréquent au plus rare. */
export function motifsDe(j: Journal): Motif[] {
  const textes = joursReves(j).map(jour => [jour, simplifier(texteDuReve(j, jour))] as const),
    { non = [], mots = [] } = j.reves ?? {},
    liste: [string, string, string, RegExp][] = [
      ...mots.map((m): [string, string, string, RegExp] => [MOT + m, m, "etoile", enEntier(m)]),
      ...(j.people ?? [])
        .filter(p => p.name.trim().length > 2)
        .map((p): [string, string, string, RegExp] => [PRENOM + p.name, p.name, "personne", enEntier(p.name)]),
      ...MOTIFS.map(([cle, fr, en, picto, motif]): [string, string, string, RegExp] => [
        ...([cle, anglais() ? en : fr, picto, motif] as const),
      ]),
    ];
  return liste
    .filter(([cle]) => !non.includes(cle))
    .map(([cle, nom, picto, motif]) => ({
      ...{ cle, nom, picto },
      jours: textes.filter(([, x]) => motif.test(x)).map(([jour]) => jour),
    }))
    .filter(m => m.jours.length)
    .sort((a, b) => b.jours.length - a.jours.length || (a.jours[0] < b.jours[0] ? 1 : -1))
    .slice(0, COMBIEN);
}
/** Les motifs rêvés la même nuit : de quel rang à quel rang, et combien de fois. */
export const liens = (motifs: Motif[]) =>
  motifs.flatMap((a, i) =>
    motifs.slice(i + 1).flatMap((b, k): [number, number, number][] => {
      const n = b.jours.filter(jour => a.jours.includes(jour)).length;
      return n ? [[i, i + 1 + k, n]] : [];
    }),
  );

export const LARGEUR = 380;
export interface Place {
  x: number;
  y: number;
  r: number;
}
/** Le plus fréquent au milieu, les autres autour, sans se toucher ni couvrir les noms. Toujours pareil pour les mêmes rêves. */
export function disposer(motifs: Motif[]): { places: Place[]; hauteur: number } {
  const plus = motifs[0]?.jours.length ?? 1,
    places: Place[] = [];
  motifs.forEach(({ jours, nom }, i) => {
    const r = 17 + 27 * Math.sqrt(jours.length / plus),
      large = Math.max(r, nom.length * 3.7) + 6;
    if (!i) return void places.push({ x: LARGEUR / 2, y: 0, r });
    for (let tour = 0; tour < 900; tour++) {
      const a = i * 2.399 + tour * 0.21,
        d = 62 + tour * 0.75,
        [x, y]: Point = [LARGEUR / 2 + Math.cos(a) * d, Math.sin(a) * d * 1.2];
      if (x < large || x > LARGEUR - large) continue;
      const libre = places.every((p, k) => {
        const autre = Math.max(p.r, motifs[k].nom.length * 3.7) + 6,
          dy = y - p.y;
        // Le nom s'écrit sous le rond : il lui faut sa place.
        return (
          Math.hypot(x - p.x, dy) > r + p.r + 16 && (Math.abs(x - p.x) > large + autre || Math.abs(dy) > r + p.r + 30)
        );
      });
      if (libre) return void places.push({ x, y, r });
    }
    places.push({ x: LARGEUR / 2, y: Math.max(...places.map(p => p.y + p.r)) + 60, r });
  });
  const haut = Math.min(...places.map(p => p.y - p.r)) - 22,
    bas = Math.max(...places.map(p => p.y + p.r)) + 38;
  return { places: places.map(p => ({ ...p, y: p.y - haut })), hauteur: Math.max(300, bas - haut) };
}

export const cacherLeMotif = (cle: string) =>
  modifier(j => {
    const reves = (j.reves ??= {});
    // Un mot ajouté à la main s'enlève ; les autres se cachent, et peuvent revenir.
    if (cle.startsWith(MOT)) reves.mots = reves.mots?.filter(m => MOT + m != cle);
    else reves.non = [...(reves.non ?? []), cle];
  });
export const remontrerLesMotifs = () => modifier(j => void delete j.reves?.non);
export const suivreUnMot = (mot: string) =>
  modifier(j => {
    const reves = (j.reves ??= {});
    reves.mots = [...(reves.mots ?? []).filter(m => m != mot), mot];
  });
