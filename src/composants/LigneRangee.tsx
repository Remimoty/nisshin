import { flushSync } from "react-dom";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { Bouton } from "./Base";

/** Ce qui est ouvert, dans toute la page : une question, sa réponse, et l'œuvre ou la fois qu'on remplit. Jamais deux à la fois. */
export interface Ouverte {
  /** « thème|question » */
  cle: string;
  reponse?: string;
  oeuvre?: string;
  fois?: string;
}
export const useOuverte = () => useGarde<Ouverte | null>("fiche ouverte", null);

/** Une fiche refermée plus haut ferait fuir la bulle sous le doigt : la page défile d'autant. */
export function sansBouger(bouton: HTMLElement, agir: () => void) {
  const avant = bouton.getBoundingClientRect().top;
  flushSync(agir);
  const bouge = bouton.getBoundingClientRect().top - avant;
  if (Math.abs(bouge) > 1) scrollBy({ top: bouge, behavior: "instant" });
}

/** Ce qui est validé : une ligne, qui se rouvre d'un toucher. */
export function Ligne({
  nom,
  detail = [],
  ouvrir,
}: {
  nom: string;
  detail?: (string | number | false | undefined)[];
  ouvrir: () => void;
}) {
  const suite = detail.filter(Boolean).join(" · ");
  return (
    <Bouton
      classe="ligne-rangee"
      aria-label={frEn("Modifier ", "Edit ") + nom + (suite && ", " + suite)}
      onClick={ouvrir}
    >
      <span>
        {nom}
        {suite && <small>{suite}</small>}
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </Bouton>
  );
}

/** Le bas d'une fiche. */
export const Actions = ({ supprimer, valider }: { supprimer?: () => void; valider: () => void }) => (
  <div className="actions">
    {supprimer && <Bouton onClick={supprimer}>{tr("Supprimer")}</Bouton>}
    <Bouton classe="btn plein" onClick={valider}>
      {frEn("Valider", "Done")}
    </Bouton>
  </div>
);
