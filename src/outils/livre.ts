import { moyenne } from "./bilan";
import { aujourdhui, decaler, moisDe } from "./dates";
import { faite, moisPeints } from "./habitudes";
import { FICTIF, reponses, sommeil, type Journal, themesEcrits } from "./journal";
import { frEn, tr } from "./langue";
import { retenir, seRappeler } from "./memoire";
import { montre } from "./panneaux";
import { MESURES } from "../donnees/statistiques";

/* Le livre : une édition par saison, et une pour l'année. Comme les rappels, il ne garde que le bon. */

export interface Edition {
  cle: string;
  nom: string;
  debut: string;
  fin: string;
  /** Un carnet de voyage : tout ce qui a été raconté, jour après jour. */
  voyage?: boolean;
}
/** Premier et dernier jour de chaque saison ; l'hiver est à cheval sur deux années. */
const SAISONS = [
  ["hiver", "Hiver", "12-21", "03-19"],
  ["printemps", "Printemps", "03-20", "06-20"],
  ["ete", "Été", "06-21", "09-21"],
  ["automne", "Automne", "09-22", "12-20"],
] as const;

export function saisonDe(jour: string): Edition {
  const jourDuMois = jour.slice(5),
    [cle, nom, debut, fin] = SAISONS.find(([, , d, f]) =>
      d < f ? jourDuMois >= d && jourDuMois <= f : jourDuMois >= d || jourDuMois <= f,
    )!,
    an = +jour.slice(0, 4) + (cle == "hiver" && jourDuMois >= debut ? 1 : 0);
  return {
    cle: an + "-" + cle,
    nom: tr(nom) + " " + (cle == "hiver" ? an - 1 + "-" + an : an),
    debut: (cle == "hiver" ? an - 1 : an) + "-" + debut,
    fin: an + "-" + fin,
  };
}
const annee = (an: string): Edition => ({
  cle: an,
  nom: frEn("Année ", "Year ") + an,
  debut: an + "-01-01",
  fin: an + "-12-31",
});

const estEcrit = (j: Journal, jour: string) => themesEcrits(j, jour).length > 0;

/** Les éditions qui ont quelque chose à raconter, la plus récente d'abord ; les années avant leurs saisons. */
export function editions(j: Journal): Edition[] {
  const toutes = new Map<string, Edition>();
  for (const jour of Object.keys(j.d)
    .filter(d => estEcrit(j, d))
    .sort()
    .reverse())
    for (const e of [annee(jour.slice(0, 4)), saisonDe(jour)]) if (!toutes.has(e.cle)) toutes.set(e.cle, e);
  const voyages = montre(j, "voyages") ? (j.voyages ?? []).filter(v => v.du <= aujourdhui()) : [];
  return [
    ...voyages
      .toSorted((a, b) => (a.du < b.du ? 1 : -1))
      .map(v => ({ cle: "v-" + v.id, nom: v.nom, debut: v.du, fin: v.au, voyage: true })),
    ...toutes.values(),
  ];
}

/** L'édition finie depuis moins de dix jours, si elle vaut la peine et n'a pas été ouverte. */
export function livreToutFrais(j: Journal): Edition | undefined {
  if (FICTIF) return;
  const jour = aujourdhui(),
    vu = seRappeler("livreVu");
  return [annee(String(+jour.slice(0, 4) - 1)), saisonDe(decaler(saisonDe(jour).debut, -1))].find(
    e =>
      e.cle != vu &&
      e.fin >= decaler(jour, -10) &&
      e.fin < jour &&
      Object.keys(j.d).filter(d => d >= e.debut && d <= e.fin && estEcrit(j, d)).length >= 7,
  );
}
export const marquerLeLivreVu = (cle: string) => retenir("livreVu", cle);

const BONS_MOMENTS: [string, string][] = [
  ["bil", "Meilleur moment"],
  ["men", "Petit bonheur du jour"],
  ["bil", "Ce dont je suis fier"],
  ["bil", "Ce qui m'a rendu heureux"],
];

/** Ce qui s'est passé de bon ce jour-là, avec les mots de la personne ; rien d'une journée difficile. */
export function bonMoment(j: Journal, jour: string) {
  const note = reponses(j, jour, "bil")["Note de la journée"] as number | undefined;
  if (note != null && note < 5) return "";
  return (
    BONS_MOMENTS.map(([theme, champ]) => reponses(j, jour, theme)[champ])
      .map(r => (typeof r == "string" ? r.trim() : ""))
      .find(t => t.length > 3) ?? ""
  );
}

/** n éléments répartis sur toute la liste, plutôt que les n premiers. */
const repartir = <T>(liste: T[], n: number) =>
  liste.length <= n ? liste : Array.from({ length: n }, (_, i) => liste[Math.floor((i * liste.length) / n)]);

export function composer(j: Journal, { debut, fin, voyage }: Edition, photos: Record<string, string>) {
  const dedans = (jour: string) => jour >= debut && jour <= fin,
    jours = Object.keys(j.d)
      .filter(d => dedans(d) && estEcrit(j, d))
      .sort(),
    texteDe = (jour: string, theme: string, champ: string) => {
      const r = reponses(j, jour, theme)[champ];
      return typeof r == "string" ? r.trim() : "";
    };
  const moments = jours.flatMap(jour => {
    const texte = bonMoment(j, jour);
    return texte ? [{ jour, texte }] : [];
  });
  const vus = new Map<string, number>();
  for (const [jour, rencontres] of Object.entries(j.meet ?? {}))
    if (dedans(jour)) for (const { name } of rencontres) vus.set(name, (vus.get(name) ?? 0) + 1);
  const nuits = jours.map(d => sommeil(reponses(j, d, "som"))),
    notes = jours.map(d => MESURES.bil.lire(reponses(j, d, "bil"), d, j)),
    peints = new Set(moisPeints(j));
  /** Un voyage raconte tout ; une saison ne garde que quelques bons moments. */
  const recits = !voyage
    ? []
    : [...new Set([...jours, ...Object.keys(j.told ?? {}).filter(dedans)])]
        .sort()
        .flatMap(jour =>
          [
            ...(j.told?.[jour] ?? []).map(r => r.x),
            ...BONS_MOMENTS.map(([theme, champ]) => texteDe(jour, theme, champ)).filter(t => t.length > 3),
          ].map(texte => ({ jour, texte })),
        );
  return {
    recits,
    semaines: Object.entries(j.sem ?? {})
      .filter(([lundi]) => dedans(lundi))
      .sort()
      .map(([jour, texte]) => ({ jour, texte })),
    rencontres: vus.size,
    combienDePhotos: Object.keys(photos).filter(dedans).length,
    jours: jours.length,
    habitudes: jours.reduce((n, d) => n + (j.hab ?? []).filter(h => faite(j, h, d)).length, 0),
    sommeil: moyenne(nuits),
    note: moyenne(notes),
    photos: repartir(Object.keys(photos).filter(dedans).sort(), 24).map(jour => ({ jour, image: photos[jour] })),
    mois: [...new Set(jours.map(moisDe))].map(mois => ({
      mois,
      peint: peints.has(mois),
      moments: repartir(
        moments.filter(m => moisDe(m.jour) == mois),
        5,
      ),
    })),
    gens: [...vus].sort((a, b) => b[1] - a[1]).slice(0, 8),
    reves: repartir(
      jours.flatMap(jour => {
        const cauchemar = (reponses(j, jour, "som")["Type de rêve"] as string[] | undefined)?.includes("Cauchemar"),
          texte = texteDe(jour, "som", "Description du rêve");
        return texte && !cauchemar ? [{ jour, texte }] : [];
      }),
      3,
    ),
    oeuvres: (j.lib ?? [])
      .filter(o => Object.entries(o.log).some(([jour, fait]) => fait == "Terminé" && dedans(jour)))
      .sort((a, b) => (b.note ?? 0) - (a.note ?? 0))
      .slice(0, 12),
    graines: (j.graines ?? []).filter(g => g.j && dedans(g.j)).slice(0, 12),
    podiums: debut.endsWith("01-01") ? (j.lib ?? []).filter(o => o.top).sort((a, b) => a.top! - b.top!) : [],
  };
}
