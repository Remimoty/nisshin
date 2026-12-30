import { useState } from "react";
import { Bouton, Choix, teinte } from "../composants/Base";
import { Loupe } from "../composants/Loupe";
import { jourEcrit } from "../outils/dates";
import { NOMBRE_D_OEUVRES, tableauDe } from "../outils/duJour";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { BoutonsDAvis, Tableau } from "./Accueil";
import { Appui } from "./Etagere";
import { ART, ChoixDuRang, tableauxVus } from "./Podium";

/** Les œuvres du jour déjà rencontrées, accrochées au mur de la bibliothèque. */
export function Galerie({
  voulu,
  ouvrir,
  tenir,
}: {
  voulu: string;
  ouvrir: (fichier: string) => void;
  tenir: (fichier: string) => void;
}) {
  const j = useJournal(),
    [aimees, setAimees] = useState(false),
    [style, setStyle] = useState(""),
    vues = tableauxVus(j),
    styles = [...new Set(vues.map(v => v.oeuvre.style!))].sort(),
    mots = simplifier(voulu).trim().split(/\s+/),
    montrees = vues.filter(
      ({ oeuvre: o }) =>
        (!aimees || j.like?.[o.fichier] == 1) &&
        (!style || o.style == style) &&
        mots.every(mot => simplifier([o.titre, o.peintre, o.style, o.annee].join(" ")).includes(mot)),
    );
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
      {styles.length > 1 && (
        <div className="courants">
          <Choix
            options={[["", tr("Tous les styles")] as const, ...styles.map(s => [s, s] as const)]}
            valeur={style}
            choisir={setStyle}
          />
        </div>
      )}
      {!montrees.length && (
        <p>
          {tr(
            voulu.trim() || style
              ? "Aucun tableau déjà vu ne correspond."
              : "Touche « J'aime » sous une œuvre, elle viendra ici.",
          )}
        </p>
      )}
      <div className="mur">
        {montrees.map(({ oeuvre }) => (
          <Appui key={oeuvre.fichier} toucher={() => ouvrir(oeuvre.fichier)} tenir={() => tenir(oeuvre.fichier)}>
            <Tableau oeuvre={oeuvre} />
            <b>{oeuvre.titre}</b>
            <small>{oeuvre.peintre}</small>
          </Appui>
        ))}
      </div>
    </div>
  );
}

/** L'appui long sur un tableau : sa place dans mon top 5, et mon avis. */
export function ActionsDuTableau({ fichier, fermer }: { fichier: string; fermer: () => void }) {
  const oeuvre = tableauDe(fichier);
  if (!oeuvre) return null;
  return (
    <>
      <h3>{oeuvre.titre}</h3>
      <small>{oeuvre.peintre}</small>
      <ChoixDuRang type={ART} id={fichier} />
      <div className="chips">
        <BoutonsDAvis fichier={fichier} />
      </div>
      <div className="chips fin">
        <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
      </div>
    </>
  );
}

/** Un tableau décroché du mur, à regarder de près. */
export function TableauOuvert({ fichier, fermer }: { fichier: string; fermer: () => void }) {
  const oeuvre = tableauDe(fichier),
    vu = tableauxVus(useJournal()).find(v => v.oeuvre.fichier == fichier);
  if (!oeuvre) return null;
  return (
    <>
      <div className="accrochee">
        <Loupe key={fichier}>
          <Tableau oeuvre={oeuvre} />
        </Loupe>
      </div>
      <small>{tr("Pince le tableau, ou touche-le deux fois, pour le voir de près.")}</small>
      <h3>{oeuvre.titre}</h3>
      <small>
        {oeuvre.peintre}, {oeuvre.annee} · {oeuvre.style}
      </small>
      <p>{oeuvre.anecdote}</p>
      {vu && <small>{frEn("Vue le ", "Seen on ") + jourEcrit(vu.jour).toLowerCase()}</small>}
      <ChoixDuRang type={ART} id={fichier} />
      <div className="chips fin">
        <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
        <BoutonsDAvis fichier={fichier} />
      </div>
    </>
  );
}
