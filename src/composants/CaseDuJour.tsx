import type { ReactNode } from "react";
import { Bouton, Icone, teinte } from "./Base";

/** Une grande case sous les habitudes : une chose à faire aujourd'hui. Faite, elle le dit, et se range au prochain passage. */
export const CaseDuJour = ({
  couleur,
  nom,
  dessin,
  image,
  neuf,
  faite,
  laissee,
  onClick,
}: {
  couleur: string;
  nom: string;
  dessin: ReactNode;
  /** La photo du jour, qui remplit sa case. */
  image?: string;
  neuf?: boolean;
  faite?: boolean;
  laissee?: boolean;
  onClick: () => void;
}) => (
  <Bouton
    classe={"case-du-jour" + (faite ? " on" : "") + (laissee ? " laissee" : "")}
    style={teinte(couleur)}
    aria-label={nom}
    onClick={onClick}
  >
    {image ? (
      <img src={image} alt="" />
    ) : (
      <>
        {faite ? <Icone nom="Terminer" /> : dessin}
        <span>{nom}</span>
      </>
    )}
    {neuf && <i className="pastille" />}
  </Bouton>
);
