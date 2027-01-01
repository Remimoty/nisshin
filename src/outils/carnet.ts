import { evenementsDeLAnnee, type Evenement } from "./agenda";
import { aujourdhui, decaler, enJour, heureEtMinute } from "./dates";
import { journal, type Journal, type Planner, type Soin } from "./journal";
import { tr } from "./langue";
import { creerMagasin } from "./magasin";
import { montre } from "./panneaux";
import { nouvelIdentifiant, planifier } from "./planner";
import { simplifier } from "./recit";

/* Le carnet de santé : des rendez-vous, rangés par domaine, et ce qui est à refaire. Il reconnaît ceux de l'agenda et les propose ;
   rien n'y entre sans accord, et l'agenda n'est jamais modifié. */

/** Les domaines proposés, et ce qui les dit dans un agenda. L'ordre compte : le plus précis d'abord. Le nom sert de rangement. */
const DOMAINES: [string, RegExp][] = [
  ["Dentiste", /dentiste|dentaire|\bdents?\b|orthodont|detartrage|dentist/],
  [
    "Yeux",
    /ophtal|opticien|orthoptiste|\byeux\b|\bvue\b.*controle|controle.*\bvue\b|optician|eye (?:exam|test|doctor)/,
  ],
  ["Psy", /\bpsys?\b|psychiatr|psycholog|psychother|psychanal|\btherapeute\b|\btherapie\b|therapist|\bshrink\b/],
  ["Kiné", /\bkine|physio/],
  ["Ostéopathe", /osteo/],
  [
    "Médecine douce",
    /acupunct|naturopath|sophro|reflexolog|hypnos|hypnoth|homeopath|chiropract|etiopath|shiatsu|reiki|magnetis|massage/,
  ],
  ["Vaccin", /vaccin/],
  [
    "Analyses",
    /bilan sanguin|\blabo\b|\bradio\b|\banalyses\b(?! d)|\banalyses? (?:de |d |du )?(?:sang|urine|medic)|prise de sang|laboratoire|radiolog|radiograph|scanner|\birm\b|echograph|blood test|\bmri\b/,
  ],
  [
    "Médecin",
    /medecin|docteur|\bdr\b|generaliste|doctolib|dermato|cardio(?:log|\b)|gynec|urolog|\borl\b|rhumato|allergolog|gastro(?!nom)|pneumolog|neurolog|endocrino|\bdiabeto|oncolog|podolog|pedicure|sage femme|infirmi|orthophon|nutritionniste|dieteticien|toubib|\bmedicale?\b|\burgences\b|hopital|clinique|consultation|doctor|hospital/,
  ],
];
const BASE = DOMAINES.map(([nom]) => nom),
  /** Dans l'ordre où on les cherche à l'œil. */
  A_L_ECRAN = ["Médecin", "Dentiste", "Yeux", "Kiné", "Ostéopathe", "Psy", "Médecine douce", "Analyses", "Vaccin"];

export const soinsDe = (p: Planner | undefined) => p?.soins ?? [];
/** Ceux de l'app, puis les siens. */
export const domainesDe = (soins: Soin[]) => [
  ...A_L_ECRAN,
  ...[...new Set(soins.map(s => s.d))].filter(d => !BASE.includes(d)).sort((a, b) => a.localeCompare(b)),
];
/** Les professionnels déjà vus dans ce domaine, le plus récent d'abord. */
export const prosDe = (soins: Soin[], d: string) => [
  ...new Set(
    soins
      .filter(s => s.d == d && s.p)
      .sort(plusRecent)
      .map(s => s.p!),
  ),
];
const moment = (s: Soin) => s.j + (s.h ?? "");
export const plusRecent = (a: Soin, b: Soin) => (moment(a) < moment(b) ? 1 : -1);

export const aVenir = (soins: Soin[]) => soins.filter(s => s.j >= aujourdhui()).sort((a, b) => -plusRecent(a, b));

/** Le même jour, tant de mois plus tard ; le 31 devient le dernier jour d'un mois plus court. */
export function moisPlusTard(jour: string, n: number) {
  const [a, m, j] = jour.split("-").map(Number),
    fin = new Date(Date.UTC(a, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(j, fin))).toISOString().slice(0, 10);
}
/** Ce qu'il faut refaire, et quand. Un rendez-vous plus récent au même endroit le remplace. */
export const aRefaire = (soins: Soin[]) =>
  soins
    .filter(
      s => s.dans && !soins.some(x => x.d == s.d && plusRecent(x, s) < 0 && x != s && (!x.p || !s.p || x.p == s.p)),
    )
    .map(s => ({ s, quand: moisPlusTard(s.j, s.dans!) }))
    .sort((a, b) => (a.quand < b.quand ? -1 : 1));
/** On le dit deux mois avant : le temps de trouver une place. */
const BIENTOT = 60;
export const aRefaireBientot = (soins: Soin[]) =>
  aRefaire(soins).filter(({ quand }) => quand <= decaler(aujourdhui(), BIENTOT));

/** Ce qui reste à refaire, jour par jour, pour les rappels : le jour dit, puis une fois par semaine pendant un mois. */
export function aRappeler(j: Journal, jour: string) {
  if (!montre(j, "planner") || !montre(j, "plSante")) return [];
  return aRefaire(soinsDe(j.plan))
    .filter(({ quand }) => {
      const n = Math.round((Date.parse(jour) - Date.parse(quand)) / 86_400_000);
      return n >= 0 && n <= 28 && n % 7 == 0;
    })
    .map(({ s }) => s);
}

/* L'agenda. */

export interface Repere {
  cle: string;
  titre: string;
  j: string;
  h?: string;
  d: string;
  p?: string;
}
const mots = (x: string) => " " + simplifier(x).replace(/[^a-z0-9]+/g, " ") + " ";
/** Le domaine d'un titre d'agenda, et le professionnel s'il est déjà connu ; rien si ce n'est pas un soin. */
export function reconnaitre(titre: string, soins: Soin[]): { d: string; p?: string } | null {
  if (/anniversaire|birthday/i.test(titre)) return null;
  const dit = mots(titre),
    // « Mme Martin » se reconnaît à « Martin ».
    connu = soins.toSorted(plusRecent).find(s => {
      const noms = mots(s.p ?? "")
        .replace(/ (?:dr|docteur|mme|madame|m|mr|monsieur|cabinet|centre) /g, " ")
        .trim();
      return noms.length > 2 && dit.includes(" " + noms + " ");
    }),
    // Un domaine à soi passe d'abord : « Podologue » plutôt que « Médecin ».
    domaine =
      domainesDe(soins).find(d => !BASE.includes(d) && d.length > 2 && dit.includes(" " + mots(d).trim() + " ")) ??
      DOMAINES.find(([, motif]) => motif.test(dit))?.[0];
  if (!connu) return domaine ? { d: domaine } : null;
  return { d: connu.d, p: connu.p };
}
const jourDe = (e: Evenement) => (e.jour ? new Date(e.debut).toISOString().slice(0, 10) : enJour(new Date(e.debut)));
/** Un rendez-vous qui revient a un même numéro chaque fois : on y ajoute son jour. */
const cleDe = (e: Evenement) => (e.rep ? e.id + "@" + jourDe(e) : e.id!);

const reperes = creerMagasin({ liste: [] as Repere[] });
export const useReperes = () => reperes.utiliser().liste;
/** Relit l'année à venir : suit les rendez-vous déplacés, relie ceux qui sont des deux côtés, et propose les autres. */
export function relireLesSoins() {
  const evenements = evenementsDeLAnnee(),
    { soins = [], pasSoins = [] } = journal().plan ?? {},
    suivre = new Map<string, Partial<Soin>>(),
    libres = new Set(soins.filter(s => !s.a && s.j >= aujourdhui()).map(s => s.id)),
    liste: Repere[] = [],
    vus = new Set<string>();
  for (const e of evenements) {
    if (!e.id || !e.titre) continue;
    const cle = cleDe(e),
      j = jourDe(e),
      h = e.jour ? undefined : heureEtMinute(e.debut),
      suivi = soins.find(s => s.a == cle);
    if (suivi) {
      if (suivi.j != j || (h && suivi.h != h)) suivre.set(suivi.id, { j, ...(h && { h }) });
      continue;
    }
    if (pasSoins.includes(e.id)) continue;
    const vu = reconnaitre(e.titre, soins);
    if (!vu) continue;
    const meme = soins.find(s => libres.has(s.id) && s.j == j && (s.d == vu.d || (!!h && s.h == h)));
    if (meme) {
      libres.delete(meme.id);
      suivre.set(meme.id, { a: cle, ...(h && !meme.h && { h }) });
      continue;
    }
    // Une séance par semaine : seulement la prochaine.
    if (e.rep && (vus.has(e.id) || soins.some(s => s.a?.startsWith(e.id + "@") && s.j >= aujourdhui()))) continue;
    vus.add(e.id);
    liste.push({ cle, titre: e.titre, j, ...(h && { h }), ...vu });
  }
  if (suivre.size) planifier(p => void (p.soins = p.soins!.map(s => ({ ...s, ...suivre.get(s.id) }))));
  reperes.ecrire({ liste });
}
export function ignorerLeRepere(r: Repere) {
  planifier(p => void (p.pasSoins = [...new Set([...(p.pasSoins ?? []), r.cle.split("@")[0]])]));
  relireLesSoins();
}
export const soinDuRepere = (r: Repere): Soin => ({
  ...{ id: nouvelIdentifiant(), j: r.j, d: r.d, a: r.cle },
  ...(r.h && { h: r.h }),
  ...(r.p && { p: r.p }),
});

/** « Ostéopathe » tel qu'on le montre : les domaines de l'app se traduisent, les siens non. */
export const nomDuDomaine = (d: string) => (BASE.includes(d) ? tr(d) : d);
