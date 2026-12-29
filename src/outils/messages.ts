import type { Reponse } from "./journal";
import { aujourdhui, decaler, moisDe } from "./dates";
import { hasard, motDuJour } from "./duJour";
import { faitesCetteSemaine, habitudesDe, tableauDuMois } from "./habitudes";
import { reponses, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { lienDe } from "./liens";
import { montre } from "./panneaux";

/* Les phrases des rappels personnels, puisées dans le journal. Que du positif : on ne ressort ni une mauvaise journée ni
   une émotion difficile, et on ne reproche jamais rien. */

export const FAMILLES = {
  souvenirs: "Mes bons moments",
  proches: "Mes proches",
  habitudes: "Mes habitudes",
  projets: "Mes projets et mes lectures",
  curiosites: "Une curiosité",
};
export type Famille = keyof typeof FAMILLES;

const JOURS_D_AVANCE = 14;
/** On rejoue aussi les jours passés, pour ne pas redire demain ce qui vient d'être dit. */
const JOURS_REJOUES = 21;
/** Jours avant de redire la même chose. Une personne ne revient pas plus d'une fois toutes les trois semaines. */
const repos = (famille: Famille) => (famille == "proches" ? 21 : 7);
/** Le nombre de semaines change, mais c'est toujours la même phrase. */
const sansChiffres = (texte: string) => texte.replace(/\d+/g, "");

const court = (texte: string, n = 90) => {
  const propre = texte.trim().replace(/\s+/g, " ");
  return propre.length > n ? propre.slice(0, n).replace(/\s+\S*$/, "") + "…" : propre;
};
const texteDe = (r: Reponse | undefined) => (typeof r == "string" && r.trim().length > 3 ? court(r) : "");

/** Il y a une semaine, un mois, trois mois, un an. */
const REGARDS: [number, string, string][] = [
  [7, "Il y a une semaine", "A week ago"],
  [30, "Il y a un mois", "A month ago"],
  [91, "Il y a trois mois", "Three months ago"],
  [365, "Il y a un an", "A year ago"],
];
const BONS_MOMENTS: [string, string][] = [
  ["men", "Petit bonheur du jour"],
  ["bil", "Meilleur moment"],
  ["bil", "Ce qui m'a rendu heureux"],
  ["bil", "Ce dont je suis fier"],
];

function souvenirs(j: Journal, jour: string) {
  return REGARDS.flatMap(([n, fr, en]) => {
    const alors = decaler(jour, -n),
      note = reponses(j, alors, "bil")["Note de la journée"] as number | undefined;
    if (note != null && note < 6) return [];
    return BONS_MOMENTS.flatMap(([theme, champ]) => {
      const texte = texteDe(reponses(j, alors, theme)[champ]);
      return texte ? [`${frEn(fr, en)} : « ${texte} »`] : [];
    }).slice(0, 1);
  });
}

const PROCHES = ["Famille proche", "Meilleurs amis", "Amis proches"];
function proches(j: Journal, jour: string) {
  if (!montre(j, "cercle")) return [];
  const vus: Record<string, string> = {};
  for (const [quand, rencontres] of Object.entries(j.meet ?? {}))
    for (const { name } of rencontres) if (quand > (vus[name] ?? "")) vus[name] = quand;
  return (j.people ?? [])
    .filter(p => !p.tait && (PROCHES.includes(lienDe(p)) || p.prio == 3))
    .flatMap(({ name }) => {
      const jours = vus[name] ? Math.round((Date.parse(jour) - Date.parse(vus[name])) / 86_400_000) : null;
      if (jours == null)
        return [frEn(`Et si tu envoyais un petit mot à ${name} ?`, `How about a quick message to ${name}?`)];
      if (jours < 14) return [];
      const semaines = Math.round(jours / 7);
      return [
        frEn(
          `Un petit message à ${name} ? Ton journal n'en parle plus depuis ${semaines} semaines.`,
          `${name} was last in your journal ${semaines} weeks ago. A quick message?`,
        ),
      ];
    });
}

function habitudes(j: Journal, jour: string) {
  if (!montre(j, "habitudes")) return [];
  const { poses } = tableauDuMois(j, moisDe(jour)),
    phrases = habitudesDe(j, jour).flatMap(h => {
      const reste = h.fois - faitesCetteSemaine(j, h, jour);
      if (h.fois == 7 || reste != 1) return [];
      return [
        frEn(`${h.nom} : encore une fois et ta semaine est tenue.`, `${h.nom}: once more and your week is complete.`),
      ];
    });
  // Le début du mois n'a encore rien à montrer.
  if (poses > 5)
    phrases.push(
      frEn(
        `Ton tableau du mois compte ${poses} coups de pinceau. Va le voir.`,
        `This month's painting has ${poses} strokes. Have a look.`,
      ),
    );
  return phrases;
}

function projets(j: Journal, jour: string) {
  const phrases: string[] = [],
    voulu = texteDe(reponses(j, decaler(jour, -1), "bil")["Demain je veux"]);
  if (voulu) phrases.push(frEn(`Hier, tu voulais : « ${voulu} »`, `Yesterday, you wanted: “${voulu}”`));
  for (let n = 2; n < 60; n++) {
    const suite = texteDe(reponses(j, decaler(jour, -n), "obj")["Progression et prochaine étape"]);
    if (!suite) continue;
    phrases.push(
      frEn(`Ton projet, là où tu l'as laissé : « ${suite} »`, `Your project, where you left it: “${suite}”`),
    );
    break;
  }
  if (montre(j, "biblio"))
    for (const { title, status, log } of j.lib ?? []) {
      const dernier = Object.keys(log).sort().at(-1);
      if (status == "En cours" && (!dernier || dernier < decaler(jour, -4)))
        phrases.push(frEn(`Tu en es où dans « ${court(title, 50)} » ?`, `Where are you in “${court(title, 50)}”?`));
    }
  return phrases;
}

const curiosites = (_: Journal, jour: string) => {
  const { mot, sens } = motDuJour(jour);
  return [frEn(`Le mot du jour : ${mot}. ${sens}`, `Word of the day: ${mot}. ${sens}`)];
};

const PUISER: Record<Famille, (j: Journal, jour: string) => string[]> = {
  souvenirs,
  proches,
  habitudes,
  projets,
  curiosites,
};

/** Des phrases toutes faites, sans rien de personnel. */
export const TEXTES = [
  "Une minute pour ta journée ?",
  "Qu'est-ce que tu veux garder d'aujourd'hui ?",
  "Ta journée t'attend, à ton rythme.",
  "Un mot sur aujourd'hui, même court.",
  "Il s'est passé quoi de bien aujourd'hui ?",
];

/**
 * Les phrases des deux prochaines semaines, une par rappel. Chaque jour change de famille ; un rappel sur quatre reste
 * neutre, et ce qui manque de matière l'est aussi. Le même journal donne toujours les mêmes phrases.
 */
export function messagesAVenir(j: Journal, familles: Famille[], parJour: number): Record<string, string[]> {
  const plan: Record<string, string[]> = {},
    /** Le rang du jour où chaque phrase a été dite pour la dernière fois. */
    dites = new Map<string, number>();
  for (let n = -JOURS_REJOUES; n < JOURS_D_AVANCE; n++) {
    const jour = decaler(aujourdhui(), n),
      ordre = familles.toSorted((a, b) => hasard(jour + a) - hasard(jour + b));
    const phrases = Array.from({ length: parJour }, (_, rang) => {
      const neutre = tr(TEXTES[(hasard(jour) + rang) % TEXTES.length]);
      if (hasard("neutre" + jour + rang) % 4 == 0) return neutre;
      for (const famille of ordre.splice(0)) {
        const neuves = PUISER[famille](j, jour).filter(t => n - (dites.get(sansChiffres(t)) ?? -99) > repos(famille));
        if (!neuves.length) continue;
        ordre.push(...familles.filter(f => f != famille));
        const texte = neuves[hasard(jour + rang + famille) % neuves.length];
        dites.set(sansChiffres(texte), n);
        return texte;
      }
      return neutre;
    });
    if (n >= 0) plan[jour] = phrases;
  }
  return plan;
}
