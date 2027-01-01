import type { Membre } from "../outils/ensembles";
import { nomDOrigine } from "../outils/envoyer";
import type { Oeuvre } from "../outils/journal";
import { simplifier } from "../outils/recit";
import { A_COCHER } from "./Remplir";

/* Reconnaître une œuvre sous un autre de ses noms. */

/** Tous les noms d'une œuvre : le français, celui d'origine, et le début de « Lost : Les Disparus ». */
function nomsDe({ type, title }: { type: string; title: string }) {
  const net = simplifier(title).trim(),
    connu = A_COCHER[type]?.find(c => [c.titre, c.autre].some(t => t && simplifier(t).trim() == net)),
    tous = [title, nomDOrigine({ type, title } as Oeuvre), connu?.titre, connu?.autre];
  if (type == "Série" || type == "Animé") tous.push(...tous.map(t => t?.split(" : ")[0]));
  return new Set(tous.filter(t => t).map(t => simplifier(t!).trim()));
}
/** Celui de la bibliothèque qui est le même, à une année près. */
export function chercherDans(lib: Oeuvre[]) {
  const parNom = new Map<string, Oeuvre[]>();
  for (const o of lib)
    for (const nom of nomsDe(o)) {
      const cle = o.type + "|" + nom;
      parNom.set(cle, [...(parNom.get(cle) ?? []), o]);
    }
  return ({ type, titre, an }: { type: string; titre: string; an?: string }) => {
    for (const nom of nomsDe({ type, title: titre }))
      for (const o of parNom.get(type + "|" + nom) ?? []) if (!o.an || !an || Math.abs(+o.an - +an) < 2) return o;
  };
}
/** La même, à partir de ce qu'une bibliothèque en ligne en dit : son numéro, son titre, ou celui d'origine. */
export function chercherLeMembre(type: string, lib: Oeuvre[]) {
  const trouver = chercherDans(lib.filter(o => o.type == type));
  return (m: Membre) => {
    const parNumero = m.ref && lib.find(o => o.type == type && o.ref == m.ref);
    if (parNumero) return parNumero;
    const la =
      trouver({ type, titre: m.titre, an: m.an }) ?? (m.origine && trouver({ type, titre: m.origine, an: m.an }));
    // Deux groupes ont parfois un album du même nom la même année.
    return la && !(type == "Album" && la.par && m.par[0] && simplifier(la.par) != simplifier(m.par[0]))
      ? la
      : undefined;
  };
}
