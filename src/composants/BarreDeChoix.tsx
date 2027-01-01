import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";

/** En bas, à la place du menu, tant qu'on choisit plusieurs choses à la fois. */
export const BarreDeChoix = ({ children }: { children: ReactNode }) =>
  createPortal(<div className="barre-de-choix">{children}</div>, document.body);

/** Ce qui vient de partir, et de quoi le reprendre. Quelques secondes, puis il s'en va. */
export const Repris = ({ dit, annuler }: { dit: string; annuler: () => void }) =>
  createPortal(
    <div className="repris" role="status">
      <span>{dit}</span>
      <Bouton onClick={annuler}>{tr("Annuler")}</Bouton>
    </div>,
    document.body,
  );
/** Le temps de changer d'avis. */
export const LE_TEMPS_DE_REPRENDRE = 8000;

export const Coche = ({ oui }: { oui: boolean }) => (
  <i className={"coche-de-choix" + (oui ? " oui" : "")} aria-hidden="true">
    {oui ? "✓" : ""}
  </i>
);
