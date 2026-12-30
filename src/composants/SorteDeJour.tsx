import { useState } from "react";
import { useAgenda } from "../outils/agenda";
import { basculerLeJour, sorteDeJour } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { retenir, seRappeler } from "../outils/memoire";
import { montre } from "../outils/panneaux";
import { telephone } from "../outils/telephone";
import { Bouton, BoutonIcone, teinte } from "./Base";
import { Volet } from "./Volet";

/** La mallette ou la montagne : un toucher passe du jour de travail au jour libre. Expliqué une seule fois. */
export function SorteDeJour({ jour }: { jour: string }) {
  const j = useJournal(),
    [explique, setExplique] = useState(false),
    travaille = sorteDeJour(j, jour) != "l";
  useAgenda();
  if (!montre(j, "jours")) return null;
  const fermer = () => setExplique(false);
  return (
    <>
      <BoutonIcone
        icone={travaille ? "Mallette" : "Montagne"}
        nom={tr(travaille ? "Jour de travail" : "Jour libre")}
        onClick={() => {
          basculerLeJour(j, jour);
          if (seRappeler("joursExpliques")) return;
          retenir("joursExpliques", 1);
          setExplique(true);
        }}
      />
      {explique && (
        <Volet fermer={fermer} style={teinte("#3d8fb5")}>
          <h3>{tr(travaille ? "Jour de travail" : "Jour libre")}</h3>
          <p>{tr("Avec la mallette, trois questions suffisent. Avec la montagne, tu retrouves toutes tes tuiles.")}</p>
          {telephone && <p>{tr("L'app retient l'événement de ton agenda, et choisira seule les prochaines fois.")}</p>}
          <div className="chips fin">
            {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}
