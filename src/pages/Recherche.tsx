import { useMemo, useState } from "react";
import { Bouton, teinte } from "../composants/Base";
import { Saisie } from "../composants/Saisie";
import { themeDe } from "../donnees/themes";
import { couleurDeTheme } from "../outils/couleurs";
import { jourEcrit } from "../outils/dates";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { ouvrirJour } from "../outils/navigation";
import { chercher, enTexte } from "../outils/recherche";

const PAR_PAGE = 20;

/** Retrouver un jour par ce qu'on y a écrit. */
export function Recherche({ voulu, setVoulu }: { voulu: string; setVoulu: (texte: string) => void }) {
  const j = useJournal(),
    ouvert = !!voulu.trim(),
    [combien, setCombien] = useState(PAR_PAGE),
    // Relire tout le carnet à chaque lettre serait long : une seule fois, au début de la recherche.
    carnet = useMemo(() => (ouvert ? enTexte(j) : []), [j, ouvert]),
    trouves = useMemo(() => chercher(carnet, voulu), [carnet, voulu]);
  return (
    <div className="recherche-du-carnet">
      <Saisie
        valeur={voulu}
        saisir={setVoulu}
        placeholder={tr("Chercher dans ton carnet")}
        aria-label={tr("Chercher dans ton carnet")}
        enterKeyHint="search"
        onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
      />
      {ouvert && (
        <p role="status">
          {trouves.length
            ? frEn(
                `${trouves.length} jour${trouves.length > 1 ? "s" : ""}`,
                `${trouves.length} day${trouves.length > 1 ? "s" : ""}`,
              )
            : tr("Rien de tel dans ton carnet.")}
        </p>
      )}
      {trouves.slice(0, combien).map(({ jour, passages }) => (
        <Bouton
          key={jour}
          classe="g panel jour-trouve"
          style={teinte(couleurDeTheme(j, passages[0].theme))}
          onClick={() => ouvrirJour(jour)}
        >
          <b>{jourEcrit(jour) + " " + jour.slice(0, 4)}</b>
          {passages.map(({ theme, question, texte }, i) => (
            <span key={i}>
              <small>{question || tr(themeDe(theme).nom)}</small>
              {texte}
            </span>
          ))}
        </Bouton>
      ))}
      {trouves.length > combien && (
        <Bouton classe="btn wide" onClick={() => setCombien(combien + PAR_PAGE)}>
          {tr("Voir la suite")}
        </Bouton>
      )}
    </div>
  );
}
