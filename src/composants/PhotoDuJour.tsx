import { useState, type ChangeEvent } from "react";
import { aujourdhui, jourEcrit } from "../outils/dates";
import { tr } from "../outils/langue";
import { lireLaGrande, oterLaPhoto, poserLaPhoto, usePhotos } from "../outils/photos";
import { lireLaSeconde, oterLaSeconde, saitFilmer, useSecondes } from "../outils/secondes";
import { Bouton, Message, teinte } from "./Base";
import { CaseDuJour } from "./CaseDuJour";
import { Picto } from "./Picto";
import { Seconde } from "./Seconde";
import { Volet } from "./Volet";

const COULEUR = "#ee5a3f";

/** Une photo ou une seconde par jour : une case à remplir, ou l'image, qu'un toucher ouvre pour la changer ou l'enlever. */
export function PhotoDuJour({ jour, grande }: { jour: string; grande?: boolean }) {
  const photo = usePhotos()[jour],
    filmee = useSecondes().includes(jour),
    /** Ce que montre le volet : rien, le choix entre photo et seconde, l'image, ou la caméra. */
    [volet, setVolet] = useState<"" | "choix" | "image" | "seconde">(""),
    [image, setImage] = useState(""),
    [video, setVideo] = useState(""),
    [rate, setRate] = useState(false);
  const fermer = () => {
    if (video) URL.revokeObjectURL(video);
    setVideo("");
    setVolet("");
  };
  /** La caméra tout de suite. Un jour passé ne se photographie plus : il reste les photos qu'on en a. */
  const prendre = () => setVolet(jour == aujourdhui() && saitFilmer() ? "seconde" : "choix");
  const ouvrir = async () => {
    setRate(false);
    if (!photo) return prendre();
    // Lues avant d'ouvrir : le volet a tout de suite sa bonne taille.
    const [belle, seconde] = await Promise.all([lireLaGrande(jour), filmee ? lireLaSeconde(jour) : undefined]);
    setImage(belle ?? photo);
    setVideo(seconde ? URL.createObjectURL(seconde) : "");
    setVolet("image");
  };
  const choisir = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    try {
      await poserLaPhoto(jour, fichier);
      await oterLaSeconde(jour);
      fermer();
    } catch {
      setRate(true);
    }
    // La même photo doit pouvoir être choisie deux fois de suite.
    champ.value = "";
  };
  return (
    <>
      {grande ? (
        <CaseDuJour
          {...{ couleur: COULEUR, nom: tr("Photo ou film"), image: photo, onClick: ouvrir }}
          dessin={<Picto nom="photo" />}
        />
      ) : (
        <button
          type="button"
          className="photo-du-jour"
          aria-label={tr(photo ? "Ma photo du jour" : "Photo ou film")}
          onClick={ouvrir}
        >
          {photo ? <img src={photo} alt="" /> : <Picto nom="photo" />}
        </button>
      )}
      {volet == "choix" && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <h3>{jour == aujourdhui() ? tr("Qu'est-ce qu'on garde d'aujourd'hui ?") : jourEcrit(jour)}</h3>
          <div className="photo-ou-film">
            <label className="btn">
              <input
                type="file"
                accept="image/*"
                hidden
                aria-label={tr("Choisir ma photo du jour")}
                onChange={choisir}
              />
              <Picto nom="photo" />
              <span>{tr("Une photo")}</span>
            </label>
            {saitFilmer() && (
              <Bouton onClick={() => setVolet("seconde")}>
                <Picto nom="film" />
                <span>{tr("Une seconde")}</span>
                <small>{tr("filmée, sans le son")}</small>
              </Bouton>
            )}
          </div>
          <Message>{rate && tr("Cette image ne s'ouvre pas.")}</Message>
          <div className="chips fin">
            {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
          </div>
        </Volet>
      )}
      {volet == "image" && photo && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <h3>{jourEcrit(jour)}</h3>
          {video ? (
            <video className="photo-ouverte" src={video} poster={image} muted playsInline autoPlay loop />
          ) : (
            <img className="photo-ouverte" src={image} alt={tr("Ma photo du jour")} />
          )}
          <div className="chips fin">
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
            <Bouton
              onClick={() => {
                fermer();
                prendre();
              }}
            >
              {tr("Changer")}
            </Bouton>
            <Bouton
              onClick={() => {
                fermer();
                void oterLaPhoto(jour);
                void oterLaSeconde(jour);
              }}
            >
              {tr("Enlever")}
            </Bouton>
          </div>
        </Volet>
      )}
      {volet == "seconde" && <Seconde jour={jour} fermer={fermer} lesDeux />}
    </>
  );
}
