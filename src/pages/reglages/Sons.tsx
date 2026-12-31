import { useState } from "react";
import { Bouton, Choix, LienExterne } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { modifier, useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { DANS_L_APP } from "../../outils/telephone";
import { MORCEAUX } from "../../sons/morceaux";
import { adresseDePlaylist, choisirAmbiance, jouerAmbiance, morceauChoisi, useMusique } from "../../sons/musique";
import { sonner, type Jeu } from "../../sons/toucher";
import { useOuverture } from "../../animations/reglage";
import { Bascule, Famille, Rangee, Segment } from "./Menu";

/** La musique du bouton lecture, et les petits sons sous le doigt. */
export function Sons() {
  const { mus, playlist, clic, intro } = useJournal(),
    { rejouer } = useOuverture(),
    choix = mus || (adresseDePlaylist(playlist) ? "pl" : "amb");
  return (
    <>
      <Famille nom="Musique">
        <Rangee nom="Bouton musique">
          <Segment
            options={[
              ["amb", "Nisshin"],
              ["pl", "Ma playlist"],
            ]}
            valeur={choix}
            choisir={voulu =>
              modifier(j => {
                j.mus = voulu;
              })
            }
          />
        </Rangee>
        {choix == "amb" ? <MusiqueNisshin /> : <Playlist />}
      </Famille>
      <Famille nom="À l'ouverture">
        <Bascule
          nom="Un son avec le logo"
          aide="Il suit le dessin choisi dans Style : le chapeau, le daruma, le pinceau…"
          actif={intro != "non"}
          basculer={oui => modifier(j => void (j.intro = oui ? "" : "non"))}
        />
        <Bouton classe="chip" onClick={rejouer}>
          {tr("Écouter")}
        </Bouton>
      </Famille>
      <Famille nom="Au toucher">
        <Segment<Jeu>
          options={[
            ["non", "Aucun"],
            ["", "Discret"],
            ["kalimba", "Kalimba"],
            ...("vibrate" in navigator ? [["vibre", "Vibration"] as [Jeu, string]] : []),
          ]}
          valeur={(clic ?? "") as Jeu}
          choisir={jeu => {
            modifier(j => {
              j.clic = jeu;
            });
            sonner(false);
          }}
        />
        <p>
          <small>{tr("Ils se taisent aussi quand ton téléphone est en silencieux.")}</small>
        </p>
      </Famille>
    </>
  );
}

function MusiqueNisshin() {
  const { ambiance } = useMusique(),
    { air } = useJournal();
  return (
    <div className="musique">
      <Rangee nom="Ambiance">
        <Choix
          options={MORCEAUX.map(({ nom }) => [nom, tr(nom)] as const)}
          valeur={morceauChoisi(air).nom}
          choisir={choisirAmbiance}
        />
      </Rangee>
      <p>
        {tr("Jouée en direct par ton téléphone : les notes changent à chaque fois, elle ne tourne jamais en boucle.")}
      </p>
      <Bouton onClick={() => jouerAmbiance(!ambiance)}>{tr(ambiance ? "Arrêter" : "Écouter")}</Bouton>
    </div>
  );
}

function Playlist() {
  const { playlist } = useJournal(),
    [oubli, setOubli] = useState(false),
    adresse = adresseDePlaylist(playlist);
  return (
    <div className="lien-de-playlist">
      <Saisie
        type="url"
        valeur={playlist}
        placeholder={tr("Lien Spotify, Deezer ou Tidal")}
        aria-label={tr("Ma playlist")}
        saisir={texte => {
          setOubli(false);
          modifier(j => {
            j.playlist = texte;
          });
        }}
      />
      {adresse ? (
        <LienExterne className="btn" vers={adresse}>
          {tr("Ouvrir la playlist")}
        </LienExterne>
      ) : (
        <Bouton onClick={() => setOubli(true)}>{tr("Ouvrir la playlist")}</Bouton>
      )}
      <p>
        {adresse
          ? frEn("✓ Enregistrée : ", "✓ Saved: ") + adresse.replace(/^https?:\/\/(www\.|open\.)?/, "").split("/")[0]
          : oubli && tr("Colle d'abord un lien de playlist.")}
      </p>
      <p>
        {tr(
          DANS_L_APP
            ? "Le bouton musique relance la dernière écoute de ton appli, sans l'ouvrir. Pour ta playlist au hasard : ouvre-la une fois ici, puis lance-la en aléatoire."
            : "Le bouton musique ouvre ta playlist dans ton appli de musique.",
        )}
      </p>
    </div>
  );
}
