import { INDICES, REGLES } from "../donnees/regles";
import { TOUS_LES_CHAMPS, type TypeDeChamp } from "../donnees/themes";
import type { Envie } from "./envies";
import { enAnglais } from "./langue";

/* Tri du récit par mots-clés, entièrement dans le téléphone. */

interface Phrase {
  texte: string;
  theme: string;
}
export interface Trouvaille {
  theme: string;
  champ: string;
  type: TypeDeChamp;
  principal: boolean;
  valeur: string | number | boolean | string[];
  /** Décoché : l'information ne sera pas enregistrée. */
  garde: boolean;
}
/** « En vrai », « Appel », « Message », ou seulement évoqué : celui-là ne compte pas comme une rencontre. */
export const EVOQUE = "Évoqué";
export interface Evoquee {
  nom: string;
  comment: string;
  /** Pas encore dans le Cercle : ce qu'on en sait, et ce que la personne veut en faire. */
  neuf?: { role: string; rel: string; since?: string; choix: "" | "ajouter" | "ignorer" };
}
export interface Recit {
  phrases: Phrase[];
  trouvailles: Trouvaille[];
  personnes: Evoquee[];
  /** Ce que j'ai envie de voir, de lire ou d'écouter : voir envies.ts. */
  envies?: Envie[];
  /** Découpé et rangé par l'IA du téléphone : voir ia.ts. */
  ia?: boolean;
}

/** Minuscules, sans accents ni apostrophes, pour comparer des mots. */
export const simplifier = (texte: string) =>
  texte
    .replace(/livrée?s?(?![\wà-ÿ])/gi, "livraison")
    .replace(/(\b(?:le|au|du|un|les|des) )marchés?(?![\wà-ÿ])/gi, "$1bazar")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'\-]/g, " ")
    .replace(/\bpas mal\b/g, "assez")
    .replace(/\s+/g, " ");

export const memeNom = (a: string, b: string) => simplifier(a).trim() == simplifier(b).trim();

const enNombre = (texte: string) => +texte.replace(",", ".");

/** Durée citée dans un morceau de phrase, en minutes. */
function dureeCitee(morceau: string): number | null {
  const m = morceau.replace(/\b(a|at|vers|around|jusqu a|until|des)\s+\d{1,2}\s*(h|:|heures?|am|pm)\s*\d{0,2}/g, " ");
  const heuresEtMinutes = m.match(/\b(\d+)\s*h(?:eures?|ours?)?\s*(?:et |and )?(\d{1,2})\b/);
  if (heuresEtMinutes) return +heuresEtMinutes[1] * 60 + +heuresEtMinutes[2];
  if (/une heure et demie|an hour and a half/.test(m)) return 90;
  const heures = m.match(/(\d+(?:[.,]\d+)?)\s*h(?:eures?|ours?)?\b/);
  if (heures) return Math.round(enNombre(heures[1]) * 60) + (/heures? et demie/.test(m) ? 30 : 0);
  const minutes = m.match(/(\d+)\s*(?:min|mn|minutes?)\b/);
  if (minutes) return +minutes[1];
  if (/demi heure|half an hour/.test(m)) return 30;
  if (/\b(une heure|an hour|one hour)\b/.test(m)) return 60;
  return null;
}

/** Heure citée juste après un de ces verbes : « couché vers 23h30 » donne « 23:30 ». */
function heureCitee(morceau: string, verbes: string, leSoir = false): string | null {
  const m = morceau.match(
    RegExp(
      `(?:${verbes})[a-z ]{0,14}?\\b(?:a|at|vers|around)\\s+(?:(minuit|midnight)|(\\d{1,2})\\s*(?:(?:h|:|heures?)\\s*(\\d{2})?)?\\s*(am|pm)?)`,
    ),
  );
  if (!m) return null;
  if (m[1]) return "00:00";
  let heure = +m[2];
  if (m[4] == "pm" && heure < 12) heure += 12;
  if (m[4] == "am" && heure == 12) heure = 0;
  if (!m[4] && leSoir && /bed|sleep/.test(m[0]) && heure > 6 && heure < 12) heure += 12;
  const minute = +(m[3] || 0);
  return heure < 24 && minute < 60 ? String(heure).padStart(2, "0") + ":" + String(minute).padStart(2, "0") : null;
}

/** Le mot trouvé à cette place est-il nié ? « je n'ai pas couru » */
const estNie = (morceau: string, place: number, longueur: number) =>
  /\b(pas|jamais|aucune?|sans|not|never|no|without|didn t|wasn t)\b[a-z ]{0,16}$/.test(morceau.slice(0, place)) ||
  (/\b(ne|n)\b/.test(morceau.slice(0, place)) && /^[a-z]*\s+(pas|jamais|plus)\b/.test(morceau.slice(place + longueur)));

/** Coupe une phrase simplifiée à chaque virgule ou mot de liaison, sans séparer un nombre de ce qu'il mesure. */
const morceaux = (phrase: string) =>
  phrase
    .split(/,\s|;|\.\s|\bpuis\b|\bensuite\b|\bthen\b|\bmais\b|\bbut\b|\bet (?!demie?\b|quart|\d)|\band (?!a half|\d)/)
    .reduce<string[]>((liste, m) => {
      if (liste.length && /^\s*\d/.test(m) && !REGLES.some(r => r.motif.test(m))) liste[liste.length - 1] += " " + m;
      else liste.push(m);
      return liste;
    }, []);

/** Ce qui dit qu'on a vu quelqu'un, et ce qui dit qu'on n'a fait qu'y penser. Dans le doute, évoqué : mieux vaut une rencontre à
 *  ajouter d'un toucher qu'une rencontre inventée. */
const VU =
    /\bavec\b|\bvue?s?\b|\bvoir\b|\bmang|dejeun|\bdine|\bchez\b|rejoin|retrouv|rencontr|visite|accompagn|\binvite|\bvenue?s?\b|ensemble|\bcrois|\bsorti|\bpassee?s? |embrass|\baide|\bsaw\b|\bsee\b|\bmet\b|\bwith\b|lunch|dinner|visited|together/,
  PENSE = /\bpens|\bmanqu|\breve|souvien|\bparl\w* de\b|\banniversaire de\b|\bthought|\bthink|\bmiss|remember|dream/,
  ORDRE = [EVOQUE, "Message", "Appel", "En vrai"];

/** Place d'un prénom, en mots entiers, ou -1. */
const placeDuNom = (morceau: string, nom: string) => {
  const mots = (texte: string) => " " + texte.replace(/[^a-z0-9]/g, " ") + " ";
  return nom ? mots(morceau).indexOf(mots(nom)) : -1;
};

/** Découpe le récit en phrases, choisit leur catégorie et repère les champs et les personnes. */
export function trierLeRecit(recit: string, nomsConnus: string[]): Recit {
  const phrases: Phrase[] = [],
    trouvailles = new Map<string, Trouvaille>(),
    notesTrouvees = new Set<string>(),
    personnes = new Map<string, Evoquee>();

  const ajouter = (theme: string, champ: string, valeur: Trouvaille["valeur"], additionner = false) => {
    const connu = TOUS_LES_CHAMPS.find(c => c.theme.id == theme && c.champ.nom == champ);
    if (!connu) return;
    const { parent } = connu,
      cle = theme + "|" + champ,
      avant = trouvailles.get(cle)?.valeur;
    if (parent?.type == "ouiNon") ajouter(theme, parent.nom, "Oui");
    if (parent?.type == "case") ajouter(theme, parent.nom, true);
    if (Array.isArray(avant) && Array.isArray(valeur)) valeur = [...new Set([...avant, ...valeur])];
    else if (additionner && avant != null) valeur = (avant as number) + (valeur as number);
    trouvailles.set(cle, { theme, champ, type: connu.champ.type, principal: !parent, valeur, garde: true });
  };

  for (const texte of recit
    .split(/(?<=[.!?…])\s+|\n+/)
    .map(p => p.trim())
    .filter(Boolean)) {
    const points: Record<string, number> = {},
      compter = (theme: string, n: number) => (points[theme] = (points[theme] ?? 0) + n),
      phrase = simplifier(texte);
    /** « avec Théo et Marie » : ce qui vaut pour l'un vaut pour l'autre. */
    let meme = "";

    for (let m of morceaux(phrase)) {
      const pas = m.match(/(\d[\d ]*)(pas|steps)\b/);
      if (pas) {
        ajouter("spo", "Marche", true);
        ajouter("spo", "Pas", +pas[1].replace(/ /g, ""));
        compter("spo", 1);
        m = m.replace(pas[0], " ");
      }

      const duree = dureeCitee(m),
        distance = m.match(/(\d+(?:[.,]\d+)?)\s*(?:km|kilomet)/);
      let dureeUtilisee = false;
      for (const regle of REGLES) {
        const vu = m.match(regle.motif);
        if (!vu) continue;
        compter(regle.theme, regle.champ == "Émotions" ? 0.5 : 1);
        if (estNie(m, vu.index!, vu[0].length)) continue;
        if (regle.champ) ajouter(regle.theme, regle.champ, regle.valeur!);
        if (regle.champDuree && duree && !dureeUtilisee) {
          ajouter(regle.theme, regle.champDuree, duree);
          dureeUtilisee = true;
        }
        if (regle.champDistance && distance) ajouter(regle.theme, regle.champDistance, enNombre(distance[1]));
      }

      const coucher = heureCitee(m, "couchee?|endormie?|to bed|asleep", true),
        lever = heureCitee(m, "levee?|reveillee?|woke up|got up");
      if (coucher) {
        ajouter("som", "Heure du coucher", coucher);
        compter("som", 1);
      }
      if (lever) {
        ajouter("som", "Heure du réveil", lever);
        compter("som", 1);
      }
      const reveils = m.match(/reveillee? (\d+) fois|woke up (\d+) times/);
      if (reveils) {
        ajouter("som", "Réveils nocturnes", "Oui");
        ajouter("som", "Nombre de réveils", +(reveils[1] || reveils[2]));
      }

      const somme = m.match(/(\d+(?:[.,]\d+)?)\s*(?:€|euros?\b)|[€]\s*(\d+(?:[.,]\d+)?)/);
      if (somme) {
        const depense = m.match(/depens|\bpaye|achet|\bcoute|\bspent\b|\bpaid\b|\bbought\b|\bcost\b/),
          revenu = m.match(/\bgagne|\brecue?\b|\btouche\b|encaisse|\bearned\b|\breceived\b/),
          verbe = depense || revenu;
        compter("fin", 1);
        if (verbe && !estNie(m, verbe.index!, verbe[0].length))
          ajouter("fin", depense ? "Dépense (€)" : "Revenu (€)", enNombre(somme[1] || somme[2]), true);
      }

      // Notes : « anxiété 4 sur 10 », avec le nom français ou anglais du champ.
      for (const { theme, champ, parent } of TOUS_LES_CHAMPS) {
        if (champ.type != "note" || parent) continue;
        for (const nom of [champ.nom, enAnglais(champ.nom)]) {
          if (!nom) continue;
          const mot = simplifier(nom),
            note = m.match(RegExp(`\\b${mot}\\b[^\\d]{0,15}(\\d+)\\s*(?:/|sur|out of)\\s*10\\b`));
          if (!note || +note[1] > 10 || notesTrouvees.has(mot)) continue;
          ajouter(theme.id, champ.nom, +note[1]);
          notesTrouvees.add(mot);
          compter(theme.id, 1);
        }
      }

      for (const nom of nomsConnus) {
        const simple = simplifier(nom).trim(),
          place = placeDuNom(m, simple);
        if (place < 0 || estNie(m, place, simple.length)) continue;
        compter("soc", 1);
        const seul = m.trim().split(" ").length <= simple.split(" ").length + 2,
          dit = /telephon|\bappel|\bcalled\b|\bphone\b/.test(m)
            ? "Appel"
            : /\bsms\b|message|\btexted\b/.test(m)
              ? "Message"
              : PENSE.test(m)
                ? EVOQUE
                : VU.test(m)
                  ? "En vrai"
                  : "",
          comment = dit || (seul && meme) || EVOQUE;
        meme = comment;
        // Évoqué ici, vu plus loin : le plus fort l'emporte.
        if (ORDRE.indexOf(comment) > ORDRE.indexOf(personnes.get(nom)?.comment ?? ""))
          personnes.set(nom, { nom, comment });
      }
    }

    for (const [theme, indice] of Object.entries(INDICES)) if (indice.test(phrase)) compter(theme, 1);
    const meilleur = Object.entries(points).sort((a, b) => b[1] - a[1])[0];
    phrases.push({ texte, theme: meilleur?.[0] ?? "exp" });
  }
  return { phrases, trouvailles: [...trouvailles.values()], personnes: [...personnes.values()] };
}
