import { useState } from "react";
import { Bouton, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { FICTIF } from "../outils/journal";
import { tr } from "../outils/langue";
import { retenir, seRappeler } from "../outils/memoire";
import { CERCLE, useNavigation } from "../outils/navigation";
import { protection, useTelephone } from "../outils/telephone";
import { Cercle } from "./Cercle";

/**
 * Le Cercle parle des autres : la première fois, dans l'app Android, il ne s'ouvre qu'une fois le verrou choisi. Ensuite,
 * tout se change dans les réglages.
 */
export function PorteDuCercle() {
  const telephone = useTelephone(),
    { messageDuVerrou } = useNavigation(),
    [choisi, setChoisi] = useState(!!seRappeler("verrouChoisi")),
    { possible, verrou } = protection();
  if (!telephone || FICTIF || verrou || choisi) return <Cercle />;
  return (
    <>
      <EnTete page={CERCLE} />
      <div className="g panel" style={teinte("#d0607e")}>
        <h3>{tr("Protège d'abord ton Cercle")}</h3>
        <p>
          {tr(
            possible
              ? "Ici, tu parles de tes proches. Avec le verrou, l'app et le Cercle s'ouvrent avec ton empreinte, ton visage ou le code du téléphone."
              : "Mets d'abord un code ou une empreinte sur ton téléphone, dans les réglages d'Android.",
          )}
        </p>
        {possible && (
          <Bouton classe="btn wide on" onClick={() => telephone.verrouiller(true)}>
            {tr("Activer le verrou")}
          </Bouton>
        )}
        <Bouton
          classe="btn wide"
          style={{ marginTop: 10 }}
          onClick={() => {
            retenir("verrouChoisi", 1);
            setChoisi(true);
          }}
        >
          {tr("Continuer sans verrou")}
        </Bouton>
        <Message>{tr(messageDuVerrou)}</Message>
        <small>{tr("Tu pourras changer d'avis dans Réglages, Données, Protection.")}</small>
      </div>
    </>
  );
}
