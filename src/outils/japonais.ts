import { anglais } from "./langue";
import { creerMagasin } from "./magasin";
import { brancher, telephone } from "./telephone";

/* Le japonais des phrases de la personne : le traducteur du téléphone (Traducteur.java), sans rien envoyer. Sur le web il n'y en
   a pas, et le japonais s'écrit à la main. */

const traducteur = creerMagasin({ pret: false });
export const useTraducteur = () => traducteur.utiliser().pret;
export const SAIT_TRADUIRE = !!telephone?.traduire;

const attentes = new Map<string, (texte: string | null) => void>();
brancher("traducteur", (type, valeur) => {
  const [quoi, numero] = type.split(":");
  if (quoi == "etat") return traducteur.changer({ pret: valeur == "prete" });
  if (quoi == "reponse") traducteur.changer({ pret: true });
  attentes.get(numero)?.(quoi == "reponse" ? valeur : null);
  attentes.delete(numero);
});

const depuis = () => (anglais() ? "en" : "fr");
export const verifierLeTraducteur = () => telephone?.traduireVerifier?.(depuis());

let numero = 0;
/** Le japonais, coupé en deux par « / », et ce qu'il redonne en français. null si le téléphone n'y arrive pas. */
export const traduire = (texte: string) =>
  new Promise<{ ja: string; retour: string } | null>(bien => {
    if (!telephone?.traduire) return bien(null);
    const n = String(++numero);
    attentes.set(n, reponse => {
      const [ja, retour = ""] = (reponse ?? "").split("\n");
      bien(ja ? { ja: couper(ja), retour } : null);
    });
    // La première fois, le téléphone va chercher ses langues.
    setTimeout(() => attentes.delete(n) && bien(null), 6 * 60_000);
    telephone.traduire(n, texte, depuis());
  });

/** Vrai s'il y a bien du japonais là-dedans. */
export const estJaponais = (x: string) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(x);

/** Deux morceaux qui s'écrivent l'un sous l'autre : on coupe où la phrase respire, le plus près possible du milieu. */
export function couper(ja: string) {
  const propre = ja.replace(/[\s/]+/g, "").replace(/[。．.!！?？]+$/, ""),
    signes = [...propre],
    milieu = signes.length / 2;
  if (signes.length < 5) return propre;
  const places = signes
    .map((s, i) => {
      // Après une virgule, sinon après une particule, sinon juste avant un kanji.
      const poids = /[、,]/.test(s)
        ? 0
        : /[はがをにでともて]/.test(s)
          ? 1.5
          : /[\u4e00-\u9fff]/.test(signes[i + 1] ?? "")
            ? 3
            : 6;
      return { apres: i + 1, cout: Math.abs(i + 1 - milieu) + poids };
    })
    .filter(p => p.apres > 1 && p.apres < signes.length - 1)
    .sort((a, b) => a.cout - b.cout);
  const ou = places[0]?.apres ?? Math.ceil(milieu);
  return (
    signes
      .slice(0, ou)
      .join("")
      .replace(/[、,]$/, "") +
    "/" +
    signes.slice(ou).join("")
  );
}
