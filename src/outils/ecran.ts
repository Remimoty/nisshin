import { telephone } from "./telephone";

/** Un écran d'ordinateur, dans un navigateur : la page s'étale, le menu passe à gauche. Jamais dans l'app du téléphone. */
export const GRAND = "(min-width: 1000px) and (min-height: 480px)";
export const grandEcran = () => !telephone && matchMedia(GRAND).matches;
