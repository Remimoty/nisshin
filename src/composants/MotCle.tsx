import { useState } from "react";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";
import { Saisie } from "./Saisie";

const MOT = "nisshin";

/** Pour ce qui ne se rattrape pas : écrire le nom de l'app, puis toucher. Le même mot partout. */
export function MotCle({ nom, faire, annuler }: { nom: string; faire: () => void; annuler: () => void }) {
  const [frappe, setFrappe] = useState(""),
    bon = frappe.trim().toLowerCase() == MOT;
  return (
    <>
      <span className="lab">{tr("Écris « nisshin » pour confirmer")}</span>
      <Saisie
        valeur={frappe}
        saisir={setFrappe}
        aria-label={tr("Écris « nisshin » pour confirmer")}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className="chips fin">
        <Bouton classe="btn danger" disabled={!bon} onClick={faire}>
          {tr(nom)}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={annuler}>
          {tr("Annuler")}
        </Bouton>
      </div>
    </>
  );
}
