import { useState, type CSSProperties } from "react";
import { detailsDe, useAffiches } from "../outils/affiches";
import { ARTISTE, cleDeLArtiste, noterLArtiste, useArtistes, useImageDArtiste, type Artiste } from "../outils/artistes";
import type { Oeuvre } from "../outils/journal";
import { initiales } from "../outils/liens";
import { frEn, langue, tr } from "../outils/langue";
import { Affiche, Etagere } from "../pages/Etagere";
import { AutresOeuvres } from "../pages/AutresOeuvres";
import { useGrille } from "../pages/musique/grille";
import { DesTitres } from "../pages/musique/TitreDeReserve";
import { ChoixDuRang } from "../pages/Podium";
import { combienDe } from "../pages/Remplir";
import { Bouton } from "./Base";
import { Curseur } from "./Curseur";
import { Dessin } from "./Picto";

/** Sa photo, sinon ses initiales. */
export const RondDArtiste = ({ artiste: { cle, nom }, image }: { artiste: Artiste; image?: string }) => (
  <span className="rond-d-artiste" style={{ "--n": cle.length % 7 } as CSSProperties}>
    {image ? <Affiche image={image} titre={nom} carree /> : <i aria-hidden="true">{initiales(nom)}</i>}
  </span>
);

const etoiles = (note: number) => "★\u00a0" + note.toLocaleString(langue());

const Avis = ({ artiste: { cle, nom, note } }: { artiste: Artiste }) => (
  <>
    <span className="lab">{frEn("Ma note pour ", "My rating for ") + nom}</span>
    <Curseur
      {...{ min: 0.5, max: 5, pas: 0.5, depart: 2.5, valeur: note, nom: frEn("Ma note pour ", "My rating for ") + nom }}
      afficher={etoiles}
      valider={n => noterLArtiste(cle, nom, n)}
    />
    <ChoixDuRang type={ARTISTE} id={cle} titre={tr("Dans mes 5 artistes")} />
  </>
);

/** Dans la fiche d'un album, repliée pour ne pas confondre sa note avec celle de l'album. */
export function MonArtiste({ oeuvre }: { oeuvre: Oeuvre }) {
  const { details } = useAffiches(),
    nom = detailsDe(details, oeuvre)?.par[0],
    artiste = useArtistes().find(a => a.cle == cleDeLArtiste(nom ?? "")),
    image = useImageDArtiste(),
    [ouvert, setOuvert] = useState(false);
  if (!nom || !artiste) return null;
  return (
    <div className="ses-autres">
      <Bouton classe="deplier" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <RondDArtiste artiste={artiste} image={image(artiste)} />
        <span>
          {frEn("Mon avis sur ", "My take on ") + nom}
          <small>
            {[
              artiste.note && etoiles(artiste.note),
              artiste.rang && frEn(`n° ${artiste.rang} de mes artistes`, `no. ${artiste.rang} of my artists`),
            ]
              .filter(Boolean)
              .join(" · ") || tr("Une note à part de celle de ses albums")}
          </small>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={ouvert ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
        </svg>
      </Bouton>
      {ouvert && <Avis artiste={artiste} />}
    </div>
  );
}

/** Un artiste, ouvert depuis le Hall of Fame : ma note, son rang, ses albums. */
export function FicheDArtiste({ cle, ouvrir }: { cle: string; ouvrir: (place: number) => void }) {
  const artiste = useArtistes().find(a => a.cle == cle),
    image = useImageDArtiste(),
    [tous, setTous] = useState(false),
    [grille, basculer] = useGrille();
  if (!artiste) return null;
  const { nom, albums, prefs } = artiste,
    notes = albums.flatMap(a => a.oeuvre.note ?? []),
    moyenne = notes.length && Math.round((notes.reduce((a, b) => a + b) / notes.length) * 10) / 10;
  return (
    <>
      <div className="tete-d-artiste">
        <RondDArtiste artiste={artiste} image={image(artiste)} />
        <div>
          <h3>{nom}</h3>
          <small>
            {[
              prefs.length > 0 && combienDe("Morceau", prefs.length),
              albums.length > 0 && combienDe("Album", albums.length),
              moyenne > 0 && etoiles(moyenne) + frEn(" en moyenne", " on average"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
      </div>
      <Avis artiste={artiste} />
      {prefs.length > 0 && (
        <>
          <div className="entete-de-liste">
            <h3>{frEn(`Mes préférés · ${prefs.length}`, `My favourites · ${prefs.length}`)}</h3>
            <Dessin
              nom={tr(grille ? "Voir en liste" : "Voir en grille")}
              picto={grille ? "grille" : "rangs"}
              onClick={basculer}
            />
          </div>
          <DesTitres titres={tous ? prefs : prefs.slice(0, 6)} sansArtiste />
          {prefs.length > 6 && !tous && (
            <div className="chips">
              <Bouton classe="chip" onClick={() => setTous(true)}>
                {frEn(`Voir les ${prefs.length}`, `Show all ${prefs.length}`)}
              </Bouton>
            </div>
          )}
        </>
      )}
      {albums.length > 0 && (
        <>
          <span className="lab">{tr("Ses albums")}</span>
          <Etagere rangees={albums} colonnes={4} sansNom ouvrir={ouvrir} tenir={ouvrir} />
        </>
      )}
      {/* Aucun album d'où l'on vient : ils y sont tous. */}
      <AutresOeuvres
        oeuvre={{ type: "Album", title: "", par: nom, status: "", log: {} }}
        place={-1}
        deplacer={() => {}}
      />
    </>
  );
}
