import { useRef, useState } from "react";
import { Bouton } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { familleDe, generations, MOI, type Famille } from "../../outils/famille";
import { modifier } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { memeNom, simplifier } from "../../outils/recit";

export const nomDe = (id: string) => (id == MOI ? frEn("Moi", "Me") : id);

/** Quelqu'un du Cercle, ou quelqu'un de nouveau. Reste ouvert pour le suivant, jusqu'à « Terminé ». */
export function ChoisirQuelquun({
  f,
  sauf,
  incomplets,
  rel = "Famille éloignée",
  choisir,
  fermer,
  unSeul,
}: {
  f: Famille;
  sauf: string[];
  /** Écarte ceux qui ont déjà leurs deux parents. */
  incomplets?: boolean;
  /** Le lien avec moi de quelqu'un de nouveau : l'enfant d'un ami n'est pas de ma famille. */
  rel?: string;
  choisir: (id: string) => void;
  fermer: () => void;
  /** Se ferme dès le premier choix. */
  unSeul?: boolean;
}) {
  const [voulu, setVoulu] = useState(""),
    [combien, setCombien] = useState(0),
    cadre = useRef<HTMLDivElement>(null),
    mot = simplifier(voulu).trim(),
    gens = [...f.gens.entries()]
      .filter(([id]) => !sauf.includes(id) && (!incomplets || f.parents(id).length < 2))
      .filter(([id]) => !mot || simplifier(nomDe(id)).includes(mot))
      // La famille d'abord : c'est elle qu'on relie.
      .sort(
        ([, a], [, b]) => +!(a?.rel ?? "Famille").startsWith("Famille") - +!(b?.rel ?? "Famille").startsWith("Famille"),
      )
      .slice(0, 10),
    pris = [...f.gens.keys()].some(id => memeNom(id, voulu.trim()));
  const suivant = () => {
    if (unSeul) return fermer();
    setVoulu("");
    setCombien(combien + 1);
    // Le clavier reste ouvert : on tape le suivant sans rien retoucher.
    cadre.current?.querySelector("input")?.focus();
  };
  const ajouter = (g: "f" | "h") => {
    const name = voulu.trim();
    modifier(j => void (j.people ??= []).push({ name, rel, g }));
    choisir(name);
    // Un arrière-grand-parent est dans l'arbre, pas sur la carte des gens de ma vie.
    modifier(j => {
      if ((generations(familleDe(j)).get(name) ?? 0) < -2) j.people!.find(p => p.name == name)!.cache = true;
    });
    suivant();
  };
  return (
    <div className="choisir-quelquun" ref={cadre}>
      <Saisie
        autoFocus
        valeur={voulu}
        saisir={setVoulu}
        placeholder={tr(combien ? "Le suivant ?" : "Un prénom, connu ou nouveau")}
        aria-label={tr("Un prénom, connu ou nouveau")}
      />
      <div className="chips">
        {gens.map(([id]) => (
          <Bouton
            key={id}
            classe="chip"
            onClick={() => {
              choisir(id);
              suivant();
            }}
          >
            {nomDe(id)}
          </Bouton>
        ))}
        {!unSeul && (
          <Bouton classe="chip termine" onClick={fermer}>
            {tr("Terminé")}
          </Bouton>
        )}
      </div>
      {mot && !pris && (
        <div className="chips">
          <Bouton onClick={() => ajouter("f")}>
            {frEn(`Ajouter ${voulu.trim()} (elle)`, `Add ${voulu.trim()} (she)`)}
          </Bouton>
          <Bouton onClick={() => ajouter("h")}>
            {frEn(`Ajouter ${voulu.trim()} (lui)`, `Add ${voulu.trim()} (he)`)}
          </Bouton>
        </div>
      )}
      {mot && pris && (
        <small>{tr("Quelqu'un porte déjà ce prénom. Si c'est une autre personne, ajoute son nom : Marie Roux.")}</small>
      )}
    </div>
  );
}
