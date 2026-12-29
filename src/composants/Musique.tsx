import { useEffect } from "react";
import { tr } from "../outils/langue";
import { useJournal } from "../outils/journal";
import { adresseDePlaylist, ambianceSuivante, commander, jouerAmbiance, useMusique } from "../sons/musique";
import { BoutonIcone } from "./Base";

/** Boutons de musique : la playlist de la personne si elle en a une, sinon l'ambiance de l'app. */
export function Musique() {
  const { mus, playlist } = useJournal(),
    { ambiance, lecteur } = useMusique(),
    playlistChoisie = !!adresseDePlaylist(playlist) && mus != "amb";
  useEffect(() => {
    if (playlistChoisie && ambiance) jouerAmbiance(false);
  }, [playlistChoisie, ambiance]);

  if (playlistChoisie)
    return (
      <span className="musique" style={{ display: "contents" }}>
        <BoutonIcone
          icone={lecteur ? "Pause" : "Lire"}
          nom={tr(lecteur ? "Mettre en pause" : "Lancer ma playlist")}
          onClick={() => commander(lecteur ? "pause" : "play")}
        />
        {lecteur && <BoutonIcone icone="Changer" nom={tr("Morceau suivant")} onClick={() => commander("next")} />}
      </span>
    );
  return (
    <span className="musique" style={{ display: "contents" }}>
      <BoutonIcone
        icone={ambiance ? "Pause" : "Son"}
        nom={tr(ambiance ? "Pause" : "Musique")}
        onClick={() => jouerAmbiance(!ambiance)}
      />
      {ambiance && <BoutonIcone icone="Changer" nom={tr("Changer d'ambiance")} onClick={ambianceSuivante} />}
    </span>
  );
}
