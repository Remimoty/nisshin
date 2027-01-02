import { aUneFiche, estPour, SORTES, titreDe } from "../donnees/fois";
import { themeDe, type Champ } from "../donnees/themes";
import { enDuree } from "./dates";
import { direHeure } from "./heures";
import { journal, modifier, type Fois, type Journal, type Reponse, type Reponses } from "./journal";
import { langue, tr } from "./langue";
import { nouvelIdentifiant } from "./planner";

/* Chaque fois est gardée dans `fois`, et la réponse du jour en reste la somme : les durées s'ajoutent, les notes font une moyenne, les textes se
   suivent. Les courbes, le livre et la recherche la lisent donc sans rien savoir des fiches. Un jour d'avant les fiches se lit comme s'il
   n'y avait eu qu'une fois ; il ne se réécrit que si l'on y touche. */

const COMMENT: Record<string, string> = { Appel: "Appel", Message: "Messages", "En vrai": "Rencontre" };
export const champDe = (cle: string): Champ => {
  const [theme, nom] = cle.split("|");
  return themeDe(theme).champs.find(c => c.nom == nom)!;
};
/** De vive voix, par appel ou par message : la réponse le dit, ou la fiche (« Moment de qualité », par appel). */
export const COMMENTS = ["En vrai", "Appel", "Message"];
export const commentDe = ({ o, c }: Fois) => c ?? (o == "Appel" ? "Appel" : o == "Messages" ? "Message" : "En vrai");
/** « Rencontre », « Appel » et « Messages » le disent déjà. */
export const demandeComment = (cle: string, o?: string) =>
  !!SORTES[cle].avec && !Object.values(COMMENT).includes(o ?? "");
const vide = (x: unknown) => x == null || x === "" || (Array.isArray(x) && !x.length);
export const estVide = (f: Fois) => !f.avec?.length && !f.h && Object.values(f.r).every(vide);

/** Un jour d'avant les fiches : ce qui était écrit devient la première fois. */
function dAvant(j: Journal, jour: string, cle: string): Fois[] {
  const [theme, nom] = cle.split("|"),
    champ = champDe(cle),
    t = j.d[jour]?.[theme] ?? {},
    recu = j.montre?.[jour] ?? {},
    valeur = t[nom],
    options =
      champ.type == "choixMultiple"
        ? ((valeur as string[] | undefined) ?? []).filter(o => aUneFiche(cle, o))
        : champ.type == "choix"
          ? [valeur as string].filter(o => o && aUneFiche(cle, o))
          : valeur === true || valeur === "Oui"
            ? [undefined]
            : [],
    fois = options.map((o, i): Fois => ({ id: "avant" + i, ...(o && { o }), r: {} }));
  if (SORTES[cle].avec)
    for (const v of (j.meet?.[jour] ?? []).filter(v => !v.o)) {
      const o = COMMENT[v.how ?? "En vrai"] ?? "Rencontre",
        // « Famille », « Amis », « Moment de qualité » : une vraie rencontre, dite autrement.
        sienne =
          fois.find(f => f.o == o) ?? (o == "Rencontre" ? fois.find(f => !/^(Appel|Messages)$/.test(f.o!)) : undefined);
      // Notée deux fois le même jour, une personne ne s'écrit qu'une fois.
      if (sienne?.avec?.includes(v.name)) continue;
      if (sienne) (sienne.avec ??= []).push(v.name);
      else fois.push({ id: "avec" + fois.length, o, avec: [v.name], r: {} });
    }
  for (const { nom: detail } of champ.sousChamps)
    // Ce que la montre a donné n'est pas une fiche : personne ne l'a écrite.
    if (!vide(t[detail]) && t[detail] !== recu[detail]) {
      const sienne = fois.find(f => estPour(cle, detail, f.o));
      if (sienne) sienne.r[detail] = t[detail];
    }
  return fois;
}
export const foisDu = (j: Journal, jour: string, cle: string): Fois[] => j.fois?.[jour]?.[cle] ?? dAvant(j, jour, cle);

/** Plusieurs réponses au même détail n'en font qu'une pour la journée. */
function reunir({ type, nom }: Champ, valeurs: Reponse[]): Reponse {
  const nombres = valeurs as number[];
  switch (type) {
    case "duree":
    case "nombre":
      return +nombres.reduce((a, b) => a + b, 0).toFixed(2);
    case "note":
      return +(nombres.reduce((a, b) => a + b, 0) / nombres.length).toFixed(1);
    case "heure":
      return nom == "Fin" ? [...(valeurs as string[])].sort().at(-1)! : [...(valeurs as string[])].sort()[0];
    case "choixMultiple":
      return [...new Set(valeurs.flat() as string[])];
    case "ouiNon":
      return valeurs.includes("Oui") ? "Oui" : valeurs[0];
    case "texte":
      return valeurs.join("\n");
    default:
      return valeurs.at(-1)!;
  }
}

/** Range les fois d'une question, et refait la réponse du jour. */
export function rangerLesFois(j: Journal, jour: string, cle: string, liste: Fois[]) {
  const [theme, nom] = cle.split("|"),
    champ = champDe(cle),
    t = ((j.d[jour] ??= {})[theme] ??= {}),
    recu = j.montre?.[jour] ?? {},
    avant = t[nom];
  ((j.fois ??= {})[jour] ??= {})[cle] = liste;
  // Coupée en matin et après-midi, la réponse se coche dans ses deux moitiés.
  if (!j.demi?.[jour]?.[cle]) {
    let valeur: Reponse | undefined;
    if (champ.type == "choixMultiple") {
      const options = liste.flatMap(f => f.o ?? []),
        // Une œuvre tient sa réponse allumée sans avoir de fiche ici.
        restent = ((avant as string[] | undefined) ?? []).filter(
          o =>
            !aUneFiche(cle, o) ||
            options.includes(o) ||
            (theme == "loi" && j.pan?.biblio != "0" && estUneOeuvre(nom, o)),
        );
      valeur = [...new Set([...restent, ...options])];
    } else if (champ.type == "choix") valeur = liste[0]?.o ?? (aUneFiche(cle, avant as string) ? undefined : avant);
    else if (champ.type == "ouiNon") valeur = liste.length ? "Oui" : avant == "Non" ? avant : undefined;
    else valeur = liste.length ? true : undefined;
    if (vide(valeur)) delete t[nom];
    else t[nom] = valeur!;
    const ordre = ((j.o ??= {})[jour] ?? []).filter(c => c != cle);
    j.o[jour] = vide(valeur) ? ordre : [...ordre, cle];
  }
  for (const detail of champ.sousChamps) {
    const valeurs = liste.map(f => f.r[detail.nom]).filter(x => !vide(x));
    if (valeurs.length) t[detail.nom] = reunir(detail, valeurs);
    else if (t[detail.nom] !== recu[detail.nom] || recu[detail.nom] == null) delete t[detail.nom];
  }
  if (SORTES[cle].avec) {
    const vus = new Map((j.meet?.[jour] ?? []).filter(v => v.o).map(v => [v.name, v]));
    for (const f of liste)
      for (const name of f.avec ?? [])
        vus.set(name, {
          name,
          how: commentDe(f),
          ...(f.h && { at: f.h }),
          ok: true,
        });
    (j.meet ??= {})[jour] = [...vus.values()];
  }
}
/** Ces réponses-là mènent à la bibliothèque : voir composants/OeuvresDuJour.tsx. */
const OEUVRES: Record<string, string[]> = {
  Écrans: ["Film", "Série", "Animé", "Jeu vidéo", "Documentaire"],
  Lecture: ["Livre", "BD"],
  Musique: ["Nouvel album", "Album intégral"],
};
const estUneOeuvre = (nom: string, o: string) => !!OEUVRES[nom]?.includes(o);

const changer = (jour: string, cle: string, recette: (liste: Fois[]) => Fois[] | void) => {
  // Une copie : ce qui est lu d'un jour d'avant n'existe pas encore dans le journal.
  const liste = structuredClone(foisDu(journal(), jour, cle)),
    suite = recette(liste) ?? liste;
  modifier(j => rangerLesFois(j, jour, cle, suite));
};
export function ajouterUneFois(jour: string, cle: string, o?: string, partie: Partial<Fois> = {}): string {
  const id = nouvelIdentifiant();
  changer(jour, cle, liste => void liste.push({ id, ...(o && { o }), r: {}, ...partie }));
  return id;
}
export const changerUneFois = (jour: string, cle: string, id: string, recette: (f: Fois) => void) =>
  changer(jour, cle, liste => {
    const f = liste.find(f => f.id == id);
    if (f) recette(f);
  });
export const oterUneFois = (jour: string, cle: string, id: string) =>
  changer(jour, cle, liste => liste.filter(f => f.id != id));
/** Les pas que la montre a donnés ce jour-là. */
export const pasDeLaMontre = (j: Journal, jour: string) => j.montre?.[jour]?.Pas as number | undefined;
/** La marche est déjà là, comptée par la montre : sa fiche ne sert qu'à la compléter. */
const ditParLaMontre = (jour: string, cle: string) => cle == "spo|Marche" && !!pasDeLaMontre(journal(), jour);
/** Ouverte puis refermée sans rien écrire : elle ne reste que si elle est seule à dire que c'est arrivé. */
export function purger(jour: string, cle: string, id: string) {
  const liste = foisDu(journal(), jour, cle),
    f = liste.find(f => f.id == id);
  if (f && estVide(f) && (ditParLaMontre(jour, cle) || liste.some(x => x != f && x.o == f.o && !x.w)))
    oterUneFois(jour, cle, id);
}
/** Les réponses cochées ailleurs (matin et après-midi) : une fiche pour chacune, et plus aucune pour les autres. */
export function suivreLesReponses(j: Journal, jour: string, cle: string, options: string[]) {
  const liste = j.fois?.[jour]?.[cle];
  if (!liste) return;
  const voulues = options.filter(o => aUneFiche(cle, o)),
    restent = liste.filter(f => voulues.includes(f.o!));
  rangerLesFois(j, jour, cle, [
    ...restent,
    ...voulues.filter(o => !restent.some(f => f.o == o)).map(o => ({ id: nouvelIdentifiant(), o, r: {} })),
  ]);
}

/* Dire une fois, en une ligne. */

/** « 1 h 10 », « 8 431 pas », « intensité 7 » */
function direLeDetail({ type, nom }: Champ, x: Reponse): string {
  if (type == "duree") return enDuree(x as number);
  if (type == "heure") return direHeure(String(x));
  if (type == "note") return tr(nom).toLowerCase() + " " + (x as number).toLocaleString(langue());
  if (Array.isArray(x)) return x.map(tr).join(", ");
  if (type == "nombre") {
    const unite = /\((.+)\)/.exec(tr(nom))?.[1];
    return (
      (x as number).toLocaleString(langue()) +
      " " +
      (unite && !/facult|opt/.test(unite) ? unite : tr(nom).split(" (")[0].toLowerCase())
    );
  }
  if (type == "ouiNon") return x == "Oui" ? tr(nom).toLowerCase() : "";
  const texte = String(x).trim().split("\n")[0];
  return type == "texte" ? (texte.length > 60 ? texte.slice(0, 58) + "…" : texte) : tr(texte);
}
/** Le nom de la ligne, et le reste. */
export function direLaFois(cle: string, f: Fois): { nom: string; detail: string[] } {
  const { nom, sousChamps, type } = champDe(cle),
    titre = titreDe(cle, f.o),
    ecrit = titre && typeof f.r[titre] == "string" ? (f.r[titre] as string).trim().split("\n")[0] : "",
    laquelle = tr(f.o ?? nom),
    dit = ecrit || f.avec?.join(", ") || laquelle;
  return {
    nom: dit,
    detail: [
      dit != laquelle && (f.o || type == "case") ? laquelle : "",
      f.c ? tr(f.c) : "",
      f.h ? direHeure(f.h) : "",
      ...sousChamps.filter(c => c.nom != titre && !vide(f.r[c.nom])).map(c => direLeDetail(c, f.r[c.nom])),
    ].filter(Boolean),
  };
}

/* Ce qui a déjà été noté un autre jour, pour ne pas le retaper. */

export interface Connue {
  texte: string;
  r: Reponses;
}
/** Les plus fréquentes d'abord, puis les plus récentes ; chacune avec les détails de la dernière fois. */
export function dejaNotees(j: Journal, jour: string, cle: string, o?: string): Connue[] {
  const { garder } = SORTES[cle],
    titre = titreDe(cle, o);
  if (!garder || !titre || !garder.includes(titre)) return [];
  const connues = new Map<string, Connue & { n: number; quand: string }>(),
    theme = cle.split("|")[0];
  for (const d of Object.keys(j.d).sort()) {
    if (d == jour || !j.d[d][theme]) continue;
    for (const f of foisDu(j, d, cle)) {
      const texte = typeof f.r[titre] == "string" ? (f.r[titre] as string).trim() : "";
      if (!texte || texte.length > 80 || texte.includes("\n")) continue;
      const avant = connues.get(texte.toLowerCase());
      connues.set(texte.toLowerCase(), {
        texte,
        r: Object.fromEntries(garder.filter(g => !vide(f.r[g])).map(g => [g, f.r[g]])),
        n: (avant?.n ?? 0) + 1,
        quand: d,
      });
    }
  }
  // L'ancienne liste des activités, d'avant les fiches.
  for (const texte of j.mem?.[titre] ?? [])
    if (!connues.has(texte.toLowerCase()))
      connues.set(texte.toLowerCase(), { texte, r: { [titre]: texte }, n: 0, quand: "" });
  return [...connues.values()].sort((a, b) => b.n - a.n || (a.quand < b.quand ? 1 : -1));
}

/** Un récit parle d'une question qui a des fiches : il en ajoute une, complète celle restée vide, et ne répète pas ce qui est déjà noté.
 *  valeurs : la réponse et ses détails, sous leurs noms. */
export function raconterUneFois(j: Journal, jour: string, cle: string, valeurs: Reponses) {
  const champ = champDe(cle),
    dite = valeurs[champ.nom],
    options = Array.isArray(dite)
      ? dite.filter(o => aUneFiche(cle, o))
      : champ.type == "choix"
        ? [String(dite)]
        : [undefined],
    liste = structuredClone(foisDu(journal(), jour, cle));
  options.forEach((o, i) => {
    const r = Object.fromEntries(
        champ.sousChamps
          .filter(c => !vide(valeurs[c.nom]) && !i && estPour(cle, c.nom, o))
          .map(c => [c.nom, valeurs[c.nom]]),
      ),
      pareille = liste.find(f => f.o == o && Object.entries(r).every(([nom, x]) => String(f.r[nom]) == String(x))),
      enAttente = liste.find(f => f.o == o && estVide(f));
    if (pareille) return;
    if (enAttente) enAttente.r = r;
    else liste.push({ id: nouvelIdentifiant(), ...(o && { o }), r });
  });
  rangerLesFois(j, jour, cle, liste);
}
/** Les personnes d'un récit, chacune dans sa rencontre. */
export function raconterDesPersonnes(j: Journal, jour: string, vues: { nom: string; comment: string }[]) {
  const cle = "soc|Interactions",
    liste = structuredClone(foisDu(journal(), jour, cle));
  for (const { nom, comment } of vues) {
    if (liste.some(f => f.avec?.includes(nom))) continue;
    const o = COMMENT[comment] ?? "Rencontre",
      libre = liste.find(f => f.o == o && estVide(f));
    if (libre) libre.avec = [nom];
    else liste.push({ id: nouvelIdentifiant(), o, avec: [nom], r: {} });
  }
  rangerLesFois(j, jour, cle, liste);
}
