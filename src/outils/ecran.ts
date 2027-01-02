import type { ComponentType } from "react";
import { creerMagasin } from "./magasin";
import { telephone } from "./telephone";

/** Un écran d'ordinateur, dans un navigateur : l'app y a sa propre mise en page. Jamais dans l'app du téléphone. */
export const GRAND = "(min-width: 1000px) and (min-height: 480px)";
export const grandEcran = () => !telephone && matchMedia(GRAND).matches;

/** Ce que l'ordinateur met à la place du menu et de l'accueil (src/ordinateur). Rien tant que l'écran est petit, ou dans un univers. */
export interface PiecesDuPC {
  Lateral: ComponentType;
  TableauDeBord: ComponentType;
}
const magasin = creerMagasin({ pc: null as PiecesDuPC | null });
export const usePC = () => magasin.utiliser().pc;
export const changerDEcran = (pc: PiecesDuPC | null) => magasin.changer({ pc });
