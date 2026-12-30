import { useState, type ChangeEvent } from "react";
import { jourEcrit } from "../outils/dates";
import { tr } from "../outils/langue";
import { lireLaGrande, oterLaPhoto, poserLaPhoto, usePhotos } from "../outils/photos";
import { Bouton, Message, teinte } from "./Base";
import { Picto } from "./Picto";
import { Volet } from "./Volet";

/** Une photo par jour : un petit cadre à remplir, ou la photo, qu'un toucher ouvre pour la changer ou l'enlever. */
export function PhotoDuJour({ jour }: { jour: string }) {
  const photo = usePhotos()[jour],
    /** L'image montrée en grand, ou rien si le volet est fermé. */
    [ouverte, setOuverte] = useState(""),
    [rate, setRate] = useState(false),
    fermer = () => setOuverte("");
  const choisir = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    try {
      await poserLaPhoto(jour, fichier);
      setRate(false);
      fermer();
    } catch {
      setRate(true);
    }
    // La même photo doit pouvoir être choisie deux fois de suite.
    champ.value = "";
  };
  const champ = (
    <input type="file" accept="image/*" hidden aria-label={tr("Choisir ma photo du jour")} onChange={choisir} />
  );
  if (!photo)
    return (
      <>
        <label className="photo-du-jour" title={tr("Ma photo du jour")}>
          {champ}
          <Picto nom="photo" />
        </label>
        {rate && <Message>{tr("Cette image ne s'ouvre pas.")}</Message>}
      </>
    );
  return (
    <>
      <button
        type="button"
        className="photo-du-jour"
        aria-label={tr("Ma photo du jour")}
        // Lue avant d'ouvrir : le volet a tout de suite sa bonne taille.
        onClick={async () => setOuverte((await lireLaGrande(jour)) ?? photo)}
      >
        <img src={photo} alt="" />
      </button>
      {ouverte && (
        <Volet fermer={fermer} style={teinte("#ee5a3f")}>
          <h3>{jourEcrit(jour)}</h3>
          <img className="photo-ouverte" src={ouverte} alt={tr("Ma photo du jour")} />
          <Message>{rate && tr("Cette image ne s'ouvre pas.")}</Message>
          <div className="chips fin">
            {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
            <label className="btn">
              {champ}
              {tr("Changer")}
            </label>
            <Bouton
              onClick={() => {
                fermer();
                void oterLaPhoto(jour);
              }}
            >
              {tr("Enlever")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}
