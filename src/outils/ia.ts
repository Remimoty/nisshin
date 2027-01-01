import { THEMES } from "../donnees/themes";
import { journal } from "./journal";
import { anglais, tr } from "./langue";
import { creerMagasin } from "./magasin";
import { montre } from "./panneaux";
import { simplifier, trierLeRecit, type Recit } from "./recit";
import { brancher, telephone } from "./telephone";

/* L'IA du téléphone, quand il en a une. Elle découpe un récit et le range, et propose une catégorie aux commerçants inconnus d'un
   relevé. Elle recopie, elle n'écrit pas ; si elle ajoute, oublie ou se tait, le tri par mots-clés reprend la main. */

export type EtatDeLIa = "absente" | "a-telecharger" | "telecharge" | "prete";
const ia = creerMagasin({ etat: "absente" as EtatDeLIa, recu: 0 });
export const useIa = ia.utiliser;
export const etatDeLIa = () => ia.lire().etat;

const attentes = new Map<string, (texte: string | null) => void>();
brancher("ia", (type, valeur) => {
  const [quoi, numero] = type.split(":");
  if (quoi == "etat") ia.changer({ etat: valeur as EtatDeLIa });
  else if (quoi == "recu") ia.changer({ etat: "telecharge", recu: +valeur });
  else {
    attentes.get(numero)?.(quoi == "reponse" ? valeur : null);
    attentes.delete(numero);
  }
});

export const verifierLIa = () => telephone?.iaVerifier?.();
export const telechargerLIa = () => {
  ia.changer({ etat: "telecharge", recu: 0 });
  telephone!.iaTelecharger!();
};
export const servir = () => ia.lire().etat == "prete" && montre(journal(), "ia");

/** Au-delà, on n'attend plus : le tri par mots-clés est immédiat. */
const PATIENCE = 15_000;
let numero = 0;
const demander = (demande: string) =>
  new Promise<string | null>(bien => {
    const n = String(++numero);
    attentes.set(n, bien);
    setTimeout(() => attentes.delete(n) && bien(null), PATIENCE);
    telephone!.iaDemander!(n, demande);
  });

/** Ce que chaque thème contient, pour ceux dont le nom ne suffit pas. */
const PRECISIONS: Record<string, [string, string]> = {
  san: ["corps, douleur, maladie, médicament", "body, pain, illness, medicine"],
  men: ["émotions, stress, moral", "emotions, stress, mood"],
  ali: ["ce qui est mangé ou bu", "food and drink"],
  soc: ["les gens vus ou appelés", "people seen or called"],
  loi: ["musique, films, lecture, jeux, création", "music, films, reading, games, creating"],
  dev: ["choses apprises", "things learned"],
  tec: ["écrans, téléphone", "screens, phone"],
  fin: ["argent dépensé ou gagné", "money spent or earned"],
  mai: ["ménage, courses", "housework, groceries"],
  sor: ["lieux, balades", "places, walks"],
  exp: ["le reste", "anything else"],
};
/** « Bilan » attire tout : il se remplit à la main. */
const RAYONS = THEMES.filter(({ id }) => id != "bil");

function consigne(texte: string) {
  const en = anglais(),
    rayons = RAYONS.map(({ id, nom }) => tr(nom) + (PRECISIONS[id] ? ` (${PRECISIONS[id][+en]})` : "")).join(", "),
    propre = texte.replace(/\s+/g, " ").trim();
  return en
    ? `Cut this story into separate pieces of information, and put each one in a single category among: ${rayons}.\nOne line per piece, written as "Category: words". Copy the exact words of the story. Forget nothing, add nothing.\nStory: "${propre}"`
    : `Découpe ce récit en informations séparées, et range chacune dans une seule catégorie parmi : ${rayons}.\nUne ligne par information, au format « Catégorie : mots ». Recopie les mots exacts du récit. N'oublie rien, n'ajoute rien.\nRécit : « ${propre} »`;
}

/** Les mots qui comptent : les petits (« le », « et », « euh ») peuvent se perdre. */
const mots = (texte: string) =>
  simplifier(texte)
    .split(/[^a-z0-9]+/)
    .filter(m => m.length > 3 || /\d/.test(m));
/** Part de ces mots qui se retrouvent dans les autres. */
function part(ceux: string[], dans: Set<string>) {
  return ceux.length ? ceux.filter(m => dans.has(m)).length / ceux.length : 1;
}

/** Lit la réponse. Rien si elle a inventé, ou oublié plus d'un mot important sur cinq. */
export function lireLaReponse(reponse: string, recit: string) {
  const source = new Set(mots(recit)),
    themes = new Map(RAYONS.map(({ id, nom }) => [simplifier(tr(nom)), id])),
    phrases = reponse.split("\n").flatMap(ligne => {
      const vue = ligne.match(/^[\s\-*•\d.]*([^:(]+?)\s*(?:\([^)]*\))?\s*\**\s*:\s*\**\s*(.+)$/);
      if (!vue) return [];
      const texte = vue[2].replace(/^[«"\s]+|[»"\s]+$/g, ""),
        theme = themes.get(simplifier(vue[1]).trim());
      if (!texte || part(mots(texte), source) < 0.8) return [];
      return [
        { texte: texte[0].toUpperCase() + texte.slice(1), theme: theme ?? trierLeRecit(texte, []).phrases[0].theme },
      ];
    }),
    gardes = new Set(phrases.flatMap(p => mots(p.texte)));
  return phrases.length && part([...source], gardes) >= 0.8 ? phrases : null;
}

/** Range un récit : l'IA découpe et choisit les thèmes ; les heures, les sommes et les prénoms restent lus par nos règles. */
export async function rangerLeRecit(texte: string, connus: string[]): Promise<Recit> {
  const sansElle = trierLeRecit(texte, connus);
  if (!servir()) return sansElle;
  const reponse = await demander(consigne(texte)),
    phrases = reponse && lireLaReponse(reponse, texte);
  if (!phrases) return sansElle;
  // Découpé, le récit se lit mieux : une information par phrase, au lieu d'une seule longue phrase dictée.
  const { trouvailles, personnes } = trierLeRecit(phrases.map(p => p.texte.replace(/[.!?…]*$/, ".")).join(" "), connus);
  return { phrases, trouvailles, personnes, ia: true };
}

/** Par petits paquets : une longue liste lui fait sauter des lignes. */
const PAQUET = 10;
/** Une catégorie pour chacun de ces commerçants, quand elle en voit une. Elle ne lit que les noms, jamais les montants. */
export async function proposerDesCategories(noms: string[], categories: string[]) {
  const trouvees = new Map<string, string>(),
    justes = new Map(categories.map(c => [simplifier(c).trim(), c]));
  for (let i = 0; servir() && i < noms.length; i += PAQUET) {
    const ceux = noms.slice(i, i + PAQUET),
      liste = ceux.map((nom, k) => `${k + 1}. ${nom}`).join("\n"),
      reponse = await demander(
        anglais()
          ? `These are shop names from a bank statement. Give each one a single category among: ${categories.join("; ")}. If you are not sure, answer "?".\nOne line per shop, written as "number: category". Nothing else.\n${liste}`
          : `Voici des commerçants français lus sur un relevé de banque. Donne à chacun une seule catégorie parmi : ${categories.join(" ; ")}. Si tu n'es pas sûr, réponds « ? ».\nUne ligne par commerçant, au format « numéro : catégorie ». Rien d'autre.\n${liste}`,
      );
    // Muette une fois, elle le restera : on ne fait pas attendre pour les suivants.
    if (reponse == null) break;
    for (const ligne of reponse.split("\n")) {
      const vue = /^\D{0,4}(\d+)\s*[.:)-]+\s*(.+)$/.exec(ligne),
        nom = vue && ceux[+vue[1] - 1],
        // Le nom recopié devant la catégorie, des étoiles autour : seule la catégorie exacte compte.
        dite =
          vue &&
          simplifier(vue[2].split(":").at(-1)!)
            .replace(/[*«»".]/g, "")
            .trim();
      if (nom && dite && justes.has(dite)) trouvees.set(nom, justes.get(dite)!);
    }
  }
  return trouvees;
}
