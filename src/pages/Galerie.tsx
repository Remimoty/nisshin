import { useState } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Loupe } from "../composants/Loupe";
import { Volet } from "../composants/Volet";
import { aujourdhui, jourEcrit } from "../outils/dates";
import { galerie, NOMBRE_D_OEUVRES } from "../outils/duJour";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { BoutonsDAvis, Tableau } from "./Accueil";

/** Les œuvres du jour déjà rencontrées, accrochées au mur de la bibliothèque. */
export function Galerie({ fermee }: { fermee: (fermer: (() => void) | null) => void }) {
  const j = useJournal(),
    [aimees, setAimees] = useState(false),
    [choisie, setChoisie] = useState<string | null>(null),
    debut = Object.keys(j.d).sort()[0] ?? aujourdhui(),
    vues = galerie(debut < aujourdhui() ? debut : aujourdhui(), aujourdhui()),
    montrees = aimees ? vues.filter(v => j.like?.[v.oeuvre.fichier] == 1) : vues,
    ouverte = vues.find(v => v.oeuvre.fichier == choisie);
  const ouvrir = (fichier: string | null) => {
    setChoisie(fichier);
    // Le bouton Retour de la page referme d'abord le tableau.
    fermee(fichier ? () => ouvrir(null) : null);
  };
  return (
    <div className="g panel" style={teinte("#ee5a3f", { marginTop: 12 })}>
      <h3>{tr("Ma galerie")}</h3>
      <p>
        <small>
          {frEn(
            `${vues.length} œuvre${vues.length > 1 ? "s" : ""} sur ${NOMBRE_D_OEUVRES}. Une nouvelle s'accroche chaque jour.`,
            `${vues.length} of ${NOMBRE_D_OEUVRES} artworks. A new one is hung every day.`,
          )}
        </small>
      </p>
      <Choix
        options={[
          [false, tr("Toutes")],
          [true, tr("♥︎ Mes préférées")],
        ]}
        valeur={aimees}
        choisir={setAimees}
      />
      {!montrees.length && <p>{tr("Touche « J'aime » sous une œuvre, elle viendra ici.")}</p>}
      <div className="mur">
        {montrees.map(({ oeuvre }) => (
          <button key={oeuvre.fichier} type="button" onClick={() => ouvrir(oeuvre.fichier)}>
            <Tableau oeuvre={oeuvre} />
            <b>{oeuvre.titre}</b>
            <small>{oeuvre.peintre}</small>
          </button>
        ))}
      </div>
      {ouverte && (
        <Volet fermer={() => ouvrir(null)} style={teinte("#ee5a3f")}>
          <div className="accrochee">
            <Loupe key={ouverte.oeuvre.fichier}>
              <Tableau oeuvre={ouverte.oeuvre} />
            </Loupe>
          </div>
          <small>{tr("Pince le tableau, ou touche-le deux fois, pour le voir de près.")}</small>
          <h3>{ouverte.oeuvre.titre}</h3>
          <small>
            {ouverte.oeuvre.peintre}, {ouverte.oeuvre.annee}
          </small>
          <p>{ouverte.oeuvre.anecdote}</p>
          <small>{frEn("Vue le ", "Seen on ") + jourEcrit(ouverte.jour).toLowerCase()}</small>
          <div className="chips fin">
            <Bouton onClick={() => ouvrir(null)}>{tr("Fermer")}</Bouton>
            <BoutonsDAvis fichier={ouverte.oeuvre.fichier} />
          </div>
        </Volet>
      )}
    </div>
  );
}
