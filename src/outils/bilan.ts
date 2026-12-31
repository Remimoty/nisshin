import { MESURES, type Mesure } from "../donnees/statistiques";
import { SORTES } from "../donnees/fois";
import { themeDe, THEMES, type Champ } from "../donnees/themes";
import { couleurDeTheme } from "./couleurs";
import { arrondi, decaler, enDuree, moisDe } from "./dates";
import { direLaFois, estVide, foisDu } from "./fois";
import { faite, faitesCetteSemaine, habitudesDe, semaineDe } from "./habitudes";
import { direHeure } from "./heures";
import { reponses, type Journal, type Reponse, themesEcrits } from "./journal";
import { frEn, langue, tr } from "./langue";
import { niveau } from "./panneaux";

/* Ce que le journal raconte dans la durée : pour le calendrier et les tendances. */

const joursAvant = (jour: string, n: number) => Array.from({ length: n }, (_, i) => decaler(jour, i - n + 1));

export function moyenne(valeurs: (number | null)[]) {
  const remplies = valeurs.filter(v => v != null);
  return remplies.length ? remplies.reduce((a, b) => a + b, 0) / remplies.length : null;
}

/** Coupe une suite de jours en morceaux d'une semaine ou plus, et fait la moyenne de chacun. */
export const parMorceaux = <T>(liste: T[], taille: number) =>
  Array.from({ length: Math.ceil(liste.length / taille) }, (_, i) => liste.slice(i * taille, (i + 1) * taille));

/** Une façon de colorier le calendrier : de 0 (rien) à 1 (le plus), null si le jour n'est pas rempli. */
export interface Vue {
  cle: string;
  nom: string;
  couleur: string;
  part: (jour: string) => number | null;
}

const borner = (x: number) => Math.max(0, Math.min(1, x));

/** Ce qui se lit bien d'un coup d'œil, parmi les thèmes visibles. */
export function vuesDuCalendrier(j: Journal): Vue[] {
  const mesure = (id: string, nom: string, part: (v: number) => number): Vue => ({
    cle: id,
    nom,
    couleur: couleurDeTheme(j, id),
    part: jour => {
      const v = MESURES[id].lire(reponses(j, jour, id), jour, j);
      return v == null ? null : borner(part(v));
    },
  });
  const surDix = (v: number) => v / 10;
  return [
    {
      cle: "",
      nom: tr("Journal"),
      couleur: "#ee5a3f",
      // Six thèmes remplis font une journée bien racontée.
      part: (jour: string) => {
        const n = themesEcrits(j, jour).length;
        return n ? Math.min(1, 0.25 + n / 8) : null;
      },
    },
    ...((j.hab ?? []).length
      ? [
          {
            cle: "hab",
            nom: tr("Habitudes"),
            couleur: "#2a9d8f",
            part: (jour: string) => {
              const toutes = (j.hab ?? []).filter(h => faite(j, h, jour)).length;
              return toutes ? borner(toutes / Math.max(1, habitudesDe(j, jour).length)) : null;
            },
          },
        ]
      : []),
    mesure("bil", tr("Note"), surDix),
    mesure("som", tr("Sommeil"), h => (h - 4) / 5),
    mesure("men", tr("Anxiété"), surDix),
    mesure("spo", tr("Sport"), h => h / 1.5),
    mesure("tra", tr("Productivité"), surDix),
    mesure("tec", tr("Écran"), h => h / 6),
  ].filter(vue => !MESURES[vue.cle] || niveau(j, vue.cle) != "0");
}

/** « Heure du coucher : 23:10 » */
function dire({ type }: Champ, valeur: Reponse) {
  if (type == "case") return "";
  if (type == "duree") return enDuree(valeur as number);
  if (Array.isArray(valeur)) return valeur.map(tr).join(", ");
  if (type == "heure") return direHeure(String(valeur));
  if (type == "note") return valeur + "/10";
  return typeof valeur == "number" ? valeur.toLocaleString(langue()) : tr(String(valeur));
}

/** Tout ce qui est écrit ce jour-là, thème par thème. Un export peut taire les prénoms. */
export function resumeDuJour(j: Journal, jour: string, avecPrenoms = true) {
  return THEMES.map(({ id, champs }) => {
    const r = reponses(j, jour, id),
      lignes: [string, string][] = [],
      parcourir = (liste: Champ[]) => {
        for (const champ of liste) {
          // « Non » n'apprend rien en relisant sa journée.
          if (r[champ.nom] == null || r[champ.nom] === "Non") continue;
          // Ce qui est arrivé plusieurs fois se relit une fois par ligne.
          const cle = id + "|" + champ.nom,
            fois =
              cle in SORTES
                ? foisDu(j, jour, cle)
                    .map(f => (avecPrenoms ? f : { ...f, avec: undefined }))
                    .filter(f => !estVide(f))
                : [];
          if (fois.length) {
            const simples = Array.isArray(r[champ.nom])
              ? (r[champ.nom] as string[]).filter(o => !fois.some(f => f.o == o))
              : [];
            if (simples.length) lignes.push([tr(champ.nom), dire(champ, simples)]);
            for (const f of fois) {
              const { nom, detail } = direLaFois(cle, f);
              lignes.push([
                nom == tr(f.o ?? champ.nom) ? nom : tr(champ.nom),
                [nom != tr(f.o ?? champ.nom) && nom, ...detail].filter(Boolean).join(" · "),
              ]);
            }
            continue;
          }
          lignes.push([tr(champ.nom), dire(champ, r[champ.nom])]);
          parcourir(champ.sousChamps);
        }
      };
    parcourir(champs);
    if (id == "loi")
      for (const { title, type, note, avis, log } of Array.isArray(j.lib) ? j.lib : [])
        if (log[jour])
          lignes.push([
            tr(type == "Jeu" ? "Jeu vidéo" : type),
            [title, tr(log[jour]).toLowerCase(), note && "★ " + note.toLocaleString(langue()), avis]
              .filter(Boolean)
              .join(" · "),
          ]);
    if (id == "obj")
      for (const { nom, log } of j.plan?.obj ?? [])
        if (log?.[jour] != null) lignes.push([nom, log[jour] || tr("J'ai avancé")]);
    return { id, nom: themeDe(id).nom, lignes };
  }).filter(theme => theme.lignes.length);
}

export interface Tendance {
  id: string;
  mesure: Mesure;
  valeurs: (number | null)[];
  enMoyenne: number;
  avant: number | null;
}
/** Une tendance par thème visible, s'il y a au moins quatre jours remplis. */
export const tendances = (j: Journal, jour: string, duree: number): Tendance[] =>
  THEMES.filter(({ id }) => niveau(j, id) != "0" && id != "mai").flatMap(({ id }) => {
    const mesure = MESURES[id],
      toutes = joursAvant(jour, duree * 2).map(d => mesure.lire(reponses(j, d, id), d, j)),
      valeurs = toutes.slice(duree);
    if (valeurs.filter(v => v != null).length < 4) return [];
    return [{ id, mesure, valeurs, enMoyenne: moyenne(valeurs)!, avant: moyenne(toutes.slice(0, duree)) }];
  });

/** La valeur moyenne, dite avec son unité. */
export const direLaMesure = ({ forme }: Mesure, v: number) =>
  forme == "ouiNon" ? Math.round(v * 100) + " %" : arrondi(v).toLocaleString(langue());

/** Part des semaines tenues, semaine en cours comprise si elle l'est déjà. */
export const regularite = (j: Journal, jour: string, duree: number) =>
  habitudesDe(j, jour)
    .map(h => {
      const jours = joursAvant(jour, duree),
        premier = jours.find(d => faite(j, h, d));
      if (!premier) return { h, fois: 0, tenues: 0, semaines: 0 };
      const lundis = [...new Set(jours.filter(d => d >= premier).map(d => semaineDe(d)[0]))].filter(
          lundi => semaineDe(lundi)[6] <= jour || faitesCetteSemaine(j, h, lundi) >= h.fois,
        ),
        tenues = lundis.filter(lundi => faitesCetteSemaine(j, h, lundi) >= h.fois).length;
      return { h, fois: jours.filter(d => faite(j, h, d)).length, tenues, semaines: lundis.length };
    })
    .filter(({ fois }) => fois);

/* Deux choses qui vont ensemble : on coupe les jours en deux selon la première, et on compare la seconde. */
interface Lien {
  cause: string;
  effet: string;
  /** Ce qui sépare les deux groupes de jours. */
  si: (j: Journal, jour: string) => boolean | null;
  phrase: (avec: string, sans: string) => [string, string];
}
const mesurer = (j: Journal, id: string, jour: string) => MESURES[id].lire(reponses(j, jour, id), jour, j);
const auMoins =
  (id: string, seuil: number) =>
  (j: Journal, jour: string): boolean | null => {
    const v = mesurer(j, id, jour);
    return v == null ? null : v >= seuil;
  };
/** Le jour compte s'il est rempli, même sans sport. */
const duSport = (j: Journal, jour: string) =>
  themesEcrits(j, jour).length > 1 ? (mesurer(j, "spo", jour) ?? 0) >= 0.5 : null;

const LIENS_POSSIBLES: Lien[] = [
  {
    cause: "som",
    effet: "men",
    si: auMoins("som", 7),
    phrase: (a, b) => [
      `Quand tu dors au moins 7 h, ton anxiété est à ${a}, contre ${b} les autres jours.`,
      `When you sleep at least 7 h, your anxiety is at ${a}, against ${b} on other days.`,
    ],
  },
  {
    cause: "spo",
    effet: "men",
    si: duSport,
    phrase: (a, b) => [
      `Les jours où tu bouges au moins 30 minutes, ton anxiété est à ${a}, contre ${b} les autres jours.`,
      `On days you move for at least 30 minutes, your anxiety is at ${a}, against ${b} on other days.`,
    ],
  },
  {
    cause: "som",
    effet: "tra",
    si: auMoins("som", 7),
    phrase: (a, b) => [
      `Après une nuit d'au moins 7 h, ta productivité est à ${a}, contre ${b}.`,
      `After at least 7 h of sleep, your productivity is at ${a}, against ${b}.`,
    ],
  },
  {
    cause: "tec",
    effet: "bil",
    si: auMoins("tec", 3),
    phrase: (a, b) => [
      `Les jours à plus de 3 h d'écran, tu notes ta journée ${a}, contre ${b} les autres jours.`,
      `On days with over 3 h of screen time, you rate your day ${a}, against ${b} on other days.`,
    ],
  },
  {
    cause: "spo",
    effet: "bil",
    si: duSport,
    phrase: (a, b) => [
      `Les jours où tu bouges au moins 30 minutes, tu notes ta journée ${a}, contre ${b}.`,
      `On days you move for at least 30 minutes, you rate your day ${a}, against ${b}.`,
    ],
  },
];

/** Au moins dix jours de chaque côté et un écart d'un point : en dessous, ce serait du bruit. */
export const liens = (j: Journal, jour: string, duree: number) =>
  LIENS_POSSIBLES.flatMap(({ cause, effet, si, phrase }) => {
    if (niveau(j, cause) == "0" || niveau(j, effet) == "0") return [];
    const avec: number[] = [],
      sans: number[] = [];
    for (const d of joursAvant(jour, duree)) {
      const groupe = si(j, d),
        v = mesurer(j, effet, d);
      if (groupe != null && v != null) (groupe ? avec : sans).push(v);
    }
    if (avec.length < 10 || sans.length < 10) return [];
    const a = moyenne(avec)!,
      b = moyenne(sans)!;
    if (Math.abs(a - b) < 1) return [];
    const ecrire = (v: number) => arrondi(v).toLocaleString(langue());
    return [{ id: effet, texte: frEn(...phrase(ecrire(a), ecrire(b))) }];
  });

/** Combien de jours notés dans un mois ou une année. */
export const joursNotes = (j: Journal, debut: string) =>
  Object.keys(j.d).filter(
    jour => (debut.length == 4 ? jour.slice(0, 4) : moisDe(jour)) == debut && themesEcrits(j, jour).length > 0,
  ).length;

/** Les sept derniers jours en quelques lignes, comparés aux sept d'avant. */
export function semaineEnBref(j: Journal, jour: string) {
  const jours = joursAvant(jour, 7),
    avant = joursAvant(decaler(jour, -7), 7),
    remplis = jours.filter(d => themesEcrits(j, d).length > 0),
    enMoyenne = (id: string, liste: string[]) => moyenne(liste.map(d => mesurer(j, id, d))),
    moments = jours
      .toReversed()
      .flatMap(d => [reponses(j, d, "bil")["Meilleur moment"], reponses(j, d, "men")["Petit bonheur du jour"]])
      .filter(t => typeof t == "string" && t.trim());
  return {
    remplis: remplis.length,
    habitudes: jours.reduce((n, d) => n + (j.hab ?? []).filter(h => faite(j, h, d)).length, 0),
    vus: [...new Set(jours.flatMap(d => (j.meet?.[d] ?? []).map(r => r.name)))],
    moments: [...new Set(moments as string[])].slice(0, 3),
    chiffres: (["bil", "som", "men"] as const)
      .filter(id => niveau(j, id) != "0")
      .map(id => ({ id, mesure: MESURES[id], valeur: enMoyenne(id, jours), avant: enMoyenne(id, avant) }))
      .filter(c => c.valeur != null),
  };
}
