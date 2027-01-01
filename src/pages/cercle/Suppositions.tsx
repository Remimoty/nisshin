import { Bouton } from "../../composants/Base";
import { MOI, repondre, suppositions, type Famille } from "../../outils/famille";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { nomDe } from "./Choisir";

/** Ce que l'app suppose sans en être sûre, posé comme une question. Ce qui est sûr ne se demande jamais. */
export function Suppositions({ f, id }: { f: Famille; id: string }) {
  return suppositions(f, useJournal(), id).map(({ enfant, parent }) => (
    <div key={enfant + "|" + parent} className="supposition">
      <span>
        {enfant == MOI
          ? frEn(`Tu es aussi l'enfant de ${nomDe(parent)} ?`, `Are you also ${nomDe(parent)}'s child?`)
          : frEn(
              `${enfant} est aussi ${parent == MOI ? "ton enfant" : "l'enfant de " + parent} ?`,
              `Is ${enfant} also ${parent == MOI ? "your" : parent + "'s"} child?`,
            )}
      </span>
      <Bouton classe="chip" onClick={() => repondre(enfant, parent, true)}>
        {tr("Oui")}
      </Bouton>
      <Bouton classe="chip" onClick={() => repondre(enfant, parent, false)}>
        {tr("Non")}
      </Bouton>
    </div>
  ));
}
