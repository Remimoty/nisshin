import { useState } from "react";
import { decouverte } from "../outils/habitudes";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { garder, useGarde } from "../outils/magasin";
import { retenir, seRappeler } from "../outils/memoire";
import { useNavigation } from "../outils/navigation";
import { Bouton, teinte } from "./Base";
import { Picto } from "./Picto";
import { Volet } from "./Volet";

export const noterLaDecouverteVue = (jour: string) => {
  if (seRappeler("decouverteVue") == jour) return;
  retenir("decouverteVue", jour);
  garder("découverte vue", jour);
};

/** La découverte du jour, à côté des habitudes, dès que la moitié est faite. Un point rouge dit qu'elle n'a pas été lue. */
export function PastilleDeDecouverte() {
  const { dec } = useJournal(),
    { jour } = useNavigation(),
    [ouverte, setOuverte] = useState(false),
    [vue] = useGarde("découverte vue", seRappeler("decouverteVue")),
    gagnee = decouverte(dec?.[jour] ?? ""),
    fermer = () => setOuverte(false);
  if (!gagnee) return null;
  return (
    <>
      <button
        type="button"
        className="pastille-de-decouverte"
        aria-label={tr("Ta découverte du jour")}
        title={tr("Ta découverte du jour")}
        onClick={() => {
          setOuverte(true);
          noterLaDecouverteVue(jour);
        }}
      >
        <Picto nom="idee" />
        {(vue ?? "") < jour && <i className="pastille" />}
      </button>
      {ouverte && (
        <Volet fermer={fermer} style={teinte("#f2a541")}>
          <h3>{tr("Ta découverte du jour")}</h3>
          <small>{tr(gagnee.theme)}</small>
          <p>{gagnee.texte}</p>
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
