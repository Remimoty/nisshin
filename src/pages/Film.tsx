import { useEffect, useMemo, useRef, useState } from "react";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { peindre } from "../film/dessin";
import { rangerLeFichier } from "../outils/fichiers";
import { jouer, nomDeLaVideo, saitEnregistrer } from "../film/lecteur";
import {
  ASSEZ,
  ecrireLeFilm,
  filmPossible,
  joursFilmes,
  marquerLeFilmVu,
  TAILLES,
  type Choix as Voulu,
} from "../film/scenario";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { editions } from "../outils/livre";
import { useGarde } from "../outils/magasin";
import { FILM } from "../outils/navigation";
import { lireLaGrande, usePhotos } from "../outils/photos";
import { useSecondes } from "../outils/secondes";
import { ambianceEnCours, jouerAmbiance } from "../sons/musique";

const COULEUR = "#ee5a3f";
type Etat = "" | "joue" | "garde" | "range";

/** Une saison en images : trois choix, un aperçu, et on la garde ou on recommence. */
export function Film() {
  const j = useJournal(),
    photos = usePhotos(),
    possibles = useMemo(() => editions(j).filter(e => filmPossible(photos, e)), [j, photos]),
    [voulue, setVoulue] = useGarde("édition du film", ""),
    edition = possibles.find(e => e.cle == voulue) ?? possibles[0],
    [choix, setChoix] = useGarde<Voulu>("choix du film", { rythme: "lent", duree: 60, format: "vertical" }),
    [etat, setEtat] = useState<Etat>(""),
    [part, setPart] = useState(0),
    [message, setMessage] = useState(""),
    toile = useRef<HTMLCanvasElement>(null),
    arreter = useRef<() => void>(undefined),
    secondes = useSecondes(),
    filmes = useMemo(() => (edition ? joursFilmes(secondes, edition) : []), [secondes, edition]),
    parSeconde = filmes.length >= ASSEZ,
    // Cette saison-ci n'a pas assez de secondes : des photos, comme d'habitude.
    rythme = choix.rythme == "seconde" && !parSeconde ? "vif" : choix.rythme,
    film = useMemo(
      () => edition && ecrireLeFilm(j, photos, edition, { ...choix, rythme }),
      [j, photos, edition, choix, rythme],
    ),
    images = useImages(film?.scenes.flatMap(s => (s.sorte == "photos" ? s.jours : [])) ?? [], photos),
    [large, haut] = TAILLES[choix.format];
  useEffect(() => {
    if (edition) marquerLeFilmVu(edition.cle);
    // Quitter la page coupe le film et sa musique.
    return () => arreter.current?.();
  }, [edition?.cle]);
  // À l'arrêt, la toile montre un plan du film.
  useEffect(() => {
    const c = toile.current?.getContext("2d", { alpha: false });
    if (c && film && images && !etat) peindre(c, film, images, film.scenes[1].debut + 1.6);
  }, [film, images, etat, large, haut]);
  if (!edition || !film)
    return (
      <>
        <EnTete page={FILM} />
        <p>{tr("Il faut une saison finie, avec au moins six photos du jour. Le film se proposera tout seul.")}</p>
      </>
    );
  const lancer = (garder: boolean) => {
    if (ambianceEnCours()) jouerAmbiance(false);
    setMessage("");
    setEtat(garder ? "garde" : "joue");
    // L'écran ne s'éteint pas pendant le film.
    const veille = navigator.wakeLock?.request("screen").catch(() => undefined);
    arreter.current = jouer(toile.current!, film, images!, {
      ...{ air: j.air, garder, avancer: setPart, filmes: rythme == "seconde" ? filmes : [] },
      finir: async video => {
        void veille?.then(v => v?.release());
        arreter.current = undefined;
        setPart(0);
        if (!video) return setEtat("");
        setEtat("range");
        const range = await rangerLeFichier(video, nomDeLaVideo(video, "Nisshin " + edition.nom)).catch(() => false);
        setMessage(range ? "Ton film est rangé avec tes vidéos." : "Le film n'a pas pu être rangé.");
        setEtat("");
      },
    });
  };
  const regler = (partie: Partial<Voulu>) => setChoix({ ...choix, ...partie });
  return (
    <>
      <EnTete page={FILM} />
      <div className="g panel ecran-du-film" style={teinte(COULEUR)}>
        <canvas ref={toile} width={large} height={haut} role="img" aria-label={edition.nom} />
        <progress value={part} max={1} aria-label={tr("Avancée du film")} />
        {etat == "garde" ? (
          <>
            <p>
              <small>{tr("J'enregistre en le jouant. Laisse l'app ouverte jusqu'à la fin.")}</small>
            </p>
            {/* id="back" : Retour arrête l'enregistrement avant de quitter la page. */}
            <Bouton id="back" onClick={() => arreter.current?.()}>
              {tr("Arrêter")}
            </Bouton>
          </>
        ) : etat == "joue" ? (
          <Bouton id="back" onClick={() => arreter.current?.()}>
            {tr("Arrêter")}
          </Bouton>
        ) : (
          <div className="chips">
            <Bouton disabled={!images || etat == "range"} onClick={() => lancer(false)}>
              {tr("Regarder")}
            </Bouton>
            {saitEnregistrer() && (
              <Bouton disabled={!images || etat == "range"} onClick={() => lancer(true)}>
                {tr(etat == "range" ? "Je le range…" : "Garder la vidéo")}
              </Bouton>
            )}
          </div>
        )}
        <Message>{message && tr(message)}</Message>
      </div>
      {!etat && (
        <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
          {possibles.length > 1 && (
            <>
              <span className="lab">{tr("Saison")}</span>
              <Choix options={possibles.map(e => [e.cle, e.nom] as const)} valeur={edition.cle} choisir={setVoulue} />
            </>
          )}
          <span className="lab">{tr("Rythme")}</span>
          <Choix
            options={[
              ["lent", tr("Lent")],
              ["vif", tr("Vif")],
              ...(parSeconde ? ([["seconde", tr("Une seconde par jour")]] as const) : []),
            ]}
            valeur={rythme}
            choisir={rythme => regler({ rythme })}
          />
          <span className="lab">{tr("Durée")}</span>
          <Choix
            options={[
              [30, "30 s"],
              [60, "1 min"],
              [120, "2 min"],
            ]}
            valeur={choix.duree}
            choisir={duree => regler({ duree })}
          />
          <span className="lab">{tr("Format")}</span>
          <Choix
            options={[
              ["vertical", tr("Vertical")],
              ["carre", tr("Carré")],
              ["large", tr("Horizontal")],
            ]}
            valeur={choix.format}
            choisir={format => regler({ format })}
          />
          <p>
            <small>
              {frEn(
                `${Math.round(film.duree)} secondes, avec ta musique Nisshin. Tout se fait sur ton téléphone.`,
                `${Math.round(film.duree)} seconds, with your Nisshin music. Everything happens on your phone.`,
              )}
            </small>
          </p>
        </div>
      )}
    </>
  );
}

/** Les photos entières des jours voulus, ou leur vignette. null tant qu'elles se lisent. */
function useImages(jours: string[], photos: Record<string, string>) {
  const [images, setImages] = useState<Map<string, HTMLImageElement> | null>(null),
    cle = jours.join();
  useEffect(() => {
    let perime = false;
    setImages(null);
    void Promise.all(
      jours.map(async jour => {
        const image = new Image();
        image.src = (await lireLaGrande(jour)) ?? photos[jour];
        await image.decode().catch(() => {});
        return [jour, image] as const;
      }),
    ).then(lues => perime || setImages(new Map(lues.filter(([, i]) => i.width))));
    return () => void (perime = true);
  }, [cle]);
  return images;
}
