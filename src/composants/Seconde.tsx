import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { aujourdhui } from "../outils/dates";
import { tr } from "../outils/langue";
import {
  DUREE,
  extraireUneSeconde,
  filmerUneSeconde,
  garderLaSeconde,
  ouvrirLaCamera,
  photographierLaVideo,
  saitFilmer,
} from "../outils/secondes";
import { Bouton, Message, teinte } from "./Base";
import { Volet } from "./Volet";

interface Prise {
  video: Blob;
  photo?: File;
}

/** Une seconde à filmer : on vise, on touche, ça s'arrête tout seul. Ou bien une seconde prise dans une vidéo déjà faite. */
export function Seconde({ jour, fermer, gardee }: { jour: string; fermer: () => void; gardee?: () => void }) {
  const ecran = useRef<HTMLVideoElement>(null),
    flux = useRef<MediaStream>(undefined),
    /** Un jour passé ne se filme plus : il reste les vidéos qu'on en a. */
    filmable = jour == aujourdhui() && saitFilmer(),
    [arriere, setArriere] = useState(true),
    [fichier, setFichier] = useState(""),
    [debut, setDebut] = useState(0),
    [duree, setDuree] = useState(0),
    [prise, setPrise] = useState<Prise | null>(null),
    [lien, setLien] = useState(""),
    [part, setPart] = useState<number | null>(null),
    [message, setMessage] = useState("");
  const lacher = () => {
    flux.current?.getTracks().forEach(p => p.stop());
    flux.current = undefined;
  };
  // La caméra s'ouvre avec le volet, et se ferme avec lui, ou dès qu'une seconde est prise.
  useEffect(() => {
    if (!filmable || fichier || prise) return;
    let parti = false;
    ouvrirLaCamera(arriere)
      .then(f => {
        if (parti) return f.getTracks().forEach(p => p.stop());
        flux.current = f;
        if (ecran.current) ecran.current.srcObject = f;
      })
      .catch(() => parti || setMessage("La caméra ne s'ouvre pas. Vérifie que Nisshin a le droit de s'en servir."));
    return () => {
      parti = true;
      lacher();
    };
  }, [filmable, arriere, fichier, prise]);
  // Une vidéo lue depuis la mémoire garde sa place tant qu'on ne la rend pas.
  useEffect(() => () => void (fichier && URL.revokeObjectURL(fichier)), [fichier]);
  useEffect(() => {
    if (!prise) return setLien("");
    const l = URL.createObjectURL(prise.video);
    setLien(l);
    return () => URL.revokeObjectURL(l);
  }, [prise]);

  const prendre = async () => {
    setMessage("");
    setPart(0);
    try {
      if (fichier) setPrise(await extraireUneSeconde(ecran.current!, debut, setPart));
      else setPrise({ video: await filmerUneSeconde(flux.current!, setPart) });
    } catch {
      setMessage("Rien ne s'est enregistré. Recommence ?");
    }
    setPart(null);
  };
  const garder = async () => {
    setPart(1);
    try {
      await garderLaSeconde(jour, prise!.video, prise!.photo ?? (await photographierLaVideo(ecran.current!)));
      gardee?.();
      fermer();
    } catch {
      setPart(null);
      setMessage("Elle n'a pas pu être gardée.");
    }
  };
  const choisir = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMessage("");
    setDebut(0);
    setDuree(0);
    setPrise(null);
    setFichier(URL.createObjectURL(f));
  };
  const depuis = (
    <label className="btn">
      <input type="file" accept="video/*" hidden aria-label={tr("Choisir une vidéo")} onChange={choisir} />
      {tr(fichier ? "Une autre vidéo" : "Prendre dans une vidéo")}
    </label>
  );
  return (
    <Volet fermer={fermer} style={teinte("#ee5a3f")}>
      <h3>{tr("Une seconde")}</h3>
      {(filmable || fichier) && (
        <div className="viseur">
          {prise && lien ? (
            <video key={lien} ref={ecran} src={lien} muted playsInline autoPlay loop />
          ) : fichier ? (
            <video
              key={fichier}
              ref={ecran}
              src={fichier}
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={e => setDuree(e.currentTarget.duration)}
              onError={() => setMessage("Cette vidéo ne s'ouvre pas.")}
            />
          ) : (
            <video key="camera" ref={ecran} className={arriere ? undefined : "miroir"} muted playsInline autoPlay />
          )}
          {!prise && (
            <button
              type="button"
              className="declencheur"
              aria-label={tr(fichier ? "Prendre cette seconde" : "Filmer une seconde")}
              disabled={part != null || (!!fichier && !duree)}
              onClick={prendre}
            >
              <svg viewBox="0 0 72 72" aria-hidden="true">
                <circle cx="36" cy="36" r="33" />
                <circle
                  cx="36"
                  cy="36"
                  r="33"
                  pathLength={1}
                  className="plein"
                  style={{ strokeDashoffset: 1 - (part ?? 0) }}
                />
              </svg>
              <i />
            </button>
          )}
        </div>
      )}
      {fichier && !prise && duree > DUREE / 1000 && (
        <input
          type="range"
          className="ou-commencer"
          min={0}
          max={duree - DUREE / 1000}
          step={0.05}
          value={debut}
          disabled={part != null}
          aria-label={tr("Où commence la seconde")}
          onChange={e => {
            setDebut(+e.target.value);
            ecran.current!.currentTime = +e.target.value;
          }}
        />
      )}
      <p className="indice">
        {tr(
          prise
            ? "Sans le son, et seulement sur ce téléphone."
            : fichier
              ? "Glisse jusqu'à la seconde qui compte, puis touche le rond."
              : filmable
                ? "Vise, touche le rond. Ça s'arrête tout seul."
                : "Choisis une vidéo de ce jour-là : tu en garderas une seconde.",
        )}
      </p>
      <Message>{message && tr(message)}</Message>
      <div className="chips fin">
        {prise && (
          <>
            <Bouton classe="btn plein" disabled={part != null} onClick={garder}>
              {tr("Garder")}
            </Bouton>
            <Bouton disabled={part != null} onClick={() => setPrise(null)}>
              {tr("Refaire")}
            </Bouton>
          </>
        )}
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
        {!prise && filmable && !fichier && <Bouton onClick={() => setArriere(!arriere)}>{tr("Retourner")}</Bouton>}
        {!prise && depuis}
      </div>
    </Volet>
  );
}
