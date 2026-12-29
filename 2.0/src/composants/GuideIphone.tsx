import { useState } from "react";
import { telephone } from "../outils/telephone";
import { Bouton } from "./Base";

const installee =
  (navigator as { standalone?: boolean }).standalone || matchMedia("(display-mode: standalone)").matches;
const AIDER = !telephone && /iPhone|iPad|iPod/.test(navigator.userAgent) && !installee;

/**
 * Dans Safari, le journal est séparé de celui de l'app installée et peut être effacé après quelques jours :
 * on guide d'abord vers l'installation.
 */
export function GuideIphone() {
  const [ouvert, setOuvert] = useState(AIDER);
  if (!ouvert) return null;
  return (
    <div className="guide">
      <div className="guide-card" role="dialog" aria-label="Installer Nisshin 2">
        <img src="icone-180.png" alt="" width="84" height="84" />
        <h1>Installer Nisshin 2</h1>
        <ol>
          <li>
            Ouvre cette page dans <b>Safari</b>.
          </li>
          <li>
            Touche <b>Partager</b> (le carré avec une flèche vers le haut). Si tu ne le vois pas, il est dans le menu{" "}
            <b>•••</b>.
          </li>
          <li>
            Choisis <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.
          </li>
          <li>Ouvre Nisshin 2 depuis sa nouvelle icône.</li>
        </ol>
        <p>Commence ton journal dans l'app installée : ce que tu écris ici, dans Safari, n'y sera pas.</p>
        <Bouton onClick={() => setOuvert(false)}>Juste essayer</Bouton>
      </div>
    </div>
  );
}
