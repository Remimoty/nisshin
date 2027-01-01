import { themeDe, type Champ } from "../donnees/themes";
import { evenementsConnus, type Evenement } from "./agenda";
import { terminee } from "./avancement";
import { aujourdhui, decaler, enJour } from "./dates";
import { FICTIF, journal, modifier, reponses, themesEcrits, type Journal } from "./journal";
import { retenir, seRappeler } from "./memoire";
import { etapesDe, montre, niveau } from "./panneaux";

/* Jours de travail et jours libres. Un jour de travail ne demande que trois réponses ; un jour libre montre tout.
   Sans choix, l'agenda décide : l'app retient le nom de l'événement des jours où l'on a dit travailler. */

/** « t » : travail ; « e » : travail, mais de l'énergie pour tout remplir ; « l » : libre. */
export type SorteDeJour = "t" | "e" | "l";

const enNom = (titre: string | null) => (titre ?? "").trim().toLowerCase(),
  LONG = 4 * 3_600_000;

/** Seulement ce qui commence ce jour-là : une nuit de travail ne compte pas aussi pour le lendemain. */
const duJourMeme = (jour: string) =>
  evenementsConnus(jour).filter(e => enNom(e.titre) && (e.jour || enJour(new Date(e.debut)) == jour));

/** L'événement qui ressemble à du travail : le plus long, s'il dure au moins quatre heures ; sinon, un de la journée entière. */
function leTravail(evenements: Evenement[]) {
  const duree = (e: Evenement) => e.fin - e.debut,
    longs = evenements.filter(e => !e.jour && duree(e) >= LONG).sort((a, b) => duree(b) - duree(a));
  return longs[0] ?? evenements.find(e => e.jour);
}

export function sorteDeJour(j: Journal, jour: string): SorteDeJour {
  if (!montre(j, "jours")) return "l";
  const choisie = j.jours?.[jour];
  if (choisie) return choisie;
  // Les vieux jours restent comme ils ont été remplis ; hier compte encore, on le remplit parfois le lendemain.
  if (!j.boulot?.length || jour < decaler(aujourdhui(), -1)) return "l";
  return duJourMeme(jour).some(e => j.boulot!.includes(enNom(e.titre))) ? "t" : "l";
}

export const choisirSorteDeJour = (jour: string, sorte: SorteDeJour) =>
  modifier(j => {
    (j.jours ??= {})[jour] = sorte;
  });

/** Passe du travail au jour libre, ou l'inverse, et en tire une leçon pour les prochains jours. */
export function basculerLeJour(j: Journal, jour: string) {
  const travaille = sorteDeJour(j, jour) == "l",
    evenements = duJourMeme(jour),
    appris = travaille ? leTravail(evenements) : undefined,
    noms = evenements.map(e => enNom(e.titre));
  modifier(j => {
    (j.jours ??= {})[jour] = travaille ? "t" : "l";
    const boulot = (j.boulot ?? []).filter(nom => travaille || !noms.includes(nom)),
      nom = appris && enNom(appris.titre);
    if (nom && !boulot.includes(nom)) boulot.push(nom);
    if (boulot.length || j.boulot) j.boulot = boulot;
  });
}

/** Ce que le calendrier en dit : seulement ce qui a été choisi, ou deviné pour aujourd'hui. Un jour jamais dit reste sans rien. */
export const jourConnu = (j: Journal, jour: string): "travail" | "libre" | undefined => {
  // Un jour à venir que l'agenda devine n'est pas encore travaillé.
  if (!montre(j, "jours") || (jour > aujourdhui() && !j.jours?.[jour])) return;
  if (sorteDeJour(j, jour) != "l") return "travail";
  return j.jours?.[jour] ? "libre" : undefined;
};

/** Combien de jours l'agenda se relit en arrière : des vacances sans ouvrir l'app, pas plus. */
const EN_ARRIERE = 7;
/** Un jour deviné par l'agenda et laissé vide compte quand même comme travaillé. Une fois par jour, et jamais sur un jour déjà écrit. */
export function retenirLeTravail() {
  const j = journal();
  if (FICTIF || !j.boulot?.length || !montre(j, "jours") || seRappeler("travailRetenu") == aujourdhui()) return;
  retenir("travailRetenu", aujourdhui());
  const travailles = Array.from({ length: EN_ARRIERE }, (_, i) => decaler(aujourdhui(), -1 - i)).filter(
    jour =>
      !j.jours?.[jour] &&
      !themesEcrits(j, jour).length &&
      duJourMeme(jour).some(e => j.boulot!.includes(enNom(e.titre))),
  );
  if (travailles.length) modifier(j => void travailles.forEach(jour => ((j.jours ??= {})[jour] = "t")));
}

export interface QuestionBreve {
  theme: string;
  champ: Champ;
}
const BREVES = [
  ["som", "État au réveil"],
  ["tra", "Ressenti au travail"],
  ["bil", "Note de la journée"],
];
/** Les questions d'un jour de travail, sans celles des thèmes cachés. */
export const questionsBreves = (j: Journal): QuestionBreve[] =>
  BREVES.filter(([theme]) => niveau(j, theme) != "0").map(([theme, nom]) => {
    const champ = themeDe(theme).champs.find(c => c.nom == nom)!;
    return { theme, champ: { ...champ, options: champ.options.filter(o => o != "Pas travaillé") } };
  });

/** Vrai si ce jour ne demande que les questions brèves. */
export const estBref = (j: Journal, jour: string) => sorteDeJour(j, jour) == "t" && questionsBreves(j).length > 0;

/** Ce qui est fait et ce qui reste : les questions brèves un jour de travail, les tuiles les autres jours. */
export const avancementDuJour = (j: Journal, jour: string): boolean[] =>
  estBref(j, jour)
    ? questionsBreves(j).map(({ theme, champ }) => reponses(j, jour, theme)[champ.nom] != null)
    : etapesDe(j).map(tuile => terminee(j, jour, tuile));
