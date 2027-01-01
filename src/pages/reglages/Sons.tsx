import { Fragment, useState } from "react";
import { ChoixDeLaVoix, VoixTelechargees } from "../../composants/Lecture";
import { saitParler, voixATelecharger } from "../../outils/lecture";
import { DU_MATIN, DU_SOIR, seDit } from "../../outils/raconter";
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
      {saitParler() && <LaVoix />}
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

/** La voix qui raconte : laquelle, et de quoi elle parle. */
function LaVoix() {
  const j = useJournal(),
    regler = (cle: string, oui: boolean) => modifier(j => void ((j.pan ??= {})[cle] = oui ? "1" : "0")),
    listes = [
      [
        "lireMatin",
        "Raconter l'accueil",
        "Le haut-parleur, en haut de l'accueil : météo, agenda, œuvre et mot du jour, sans rien lire.",
        DU_MATIN,
      ],
      [
        "lireSoir",
        "Raconter ma journée, le soir",
        "À partir de 18 h, le même haut-parleur résume la journée en une demi-minute.",
        DU_SOIR,
      ],
    ] as const;
  return (
    <Famille nom="La voix qui raconte">
      {listes.map(([cle, nom, aide, liste]) => (
        <Fragment key={cle}>
          <Bascule nom={nom} aide={aide} actif={seDit(j, cle)} basculer={oui => regler(cle, oui)} />
          {seDit(j, cle) && (
            <Rangee nom="Elle parle de">
              <div className="chips">
                {liste.map(([partie, mot]) => (
                  <Bouton
                    key={partie}
                    classe="chip"
                    actif={seDit(j, partie)}
                    onClick={() => regler(partie, !seDit(j, partie))}
                  >
                    {tr(mot)}
                  </Bouton>
                ))}
              </div>
            </Rangee>
          )}
        </Fragment>
      ))}
      {voixATelecharger && (seDit(j, "lireMatin") || seDit(j, "lireSoir")) && (
        <>
          <Rangee nom="Sa voix">
            <ChoixDeLaVoix />
          </Rangee>
          <VoixTelechargees />
          <p>
            <small>{tr("Tout se dit sur ton téléphone : rien de ton journal n'en sort.")}</small>
          </p>
        </>
      )}
    </Famille>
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
