import { useEffect, useEffectEvent, useRef, useState } from "react";
import { tr } from "../outils/langue";
import { ambianceEnCours, jouerAmbiance } from "../sons/musique";
import { Bouton } from "./Base";

export const enMinutes = (s: number) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

/** Le bouton, la forme de la voix qui se colore en avançant, et le temps. charger : le son, lu seulement quand on le demande. */
export function LecteurDeVoix({
  charger,
  s,
  onde,
  grand,
  aussitot,
}: {
  charger: () => Promise<Blob | undefined>;
  s: number;
  onde: string;
  grand?: boolean;
  /** Commence tout seul. */
  aussitot?: boolean;
}) {
  const son = useRef<HTMLAudioElement | null>(null),
    [joue, setJoue] = useState(false),
    [ou, setOu] = useState(0),
    [rate, setRate] = useState(false),
    ici = useRef(true);
  const jouer = async () => {
    if (joue) return son.current?.pause();
    try {
      if (!son.current) {
        const contenu = await charger();
        if (!contenu || !ici.current) return setRate(!contenu);
        const lecteur = new Audio(URL.createObjectURL(contenu));
        son.current = lecteur;
        lecteur.onplay = () => setJoue(true);
        lecteur.onpause = () => setJoue(false);
        lecteur.onended = () => setOu(0);
        lecteur.ontimeupdate = () => setOu(lecteur.ended ? 0 : lecteur.currentTime);
      }
      // Une voix ne s'écoute pas par-dessus la musique.
      if (ambianceEnCours()) jouerAmbiance(false);
      await son.current.play();
    } catch {
      setRate(true);
    }
  };
  const commencer = useEffectEvent(() => aussitot && void jouer());
  useEffect(() => {
    ici.current = true;
    commencer();
    return () => {
      ici.current = false;
      son.current?.pause();
      if (son.current) URL.revokeObjectURL(son.current.src);
      son.current = null;
    };
  }, []);
  const part = Math.min(1, ou / s);
  return (
    <div className={"lecteur-de-voix" + (grand ? " grand" : "")}>
      <Bouton classe="ecouter" aria-label={tr(joue ? "Pause" : "Écouter")} onClick={() => void jouer()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={joue ? "M8.5 5.5v13M15.5 5.5v13" : "M8.5 5.5l10 6.5-10 6.5z"} />
        </svg>
      </Bouton>
      <Onde onde={onde} part={part} />
      <small>{rate ? tr("Illisible") : enMinutes(ou || s)}</small>
    </div>
  );
}

/** Un trait par morceau de voix ; ceux déjà entendus se colorent. */
export const Onde = ({ onde, part = 0 }: { onde: string; part?: number }) => (
  <div className="onde" aria-hidden="true">
    {[...onde].map((n, i) => (
      <i key={i} className={part > i / onde.length ? "lu" : ""} style={{ height: 12 + +n * 9.7 + "%" }} />
    ))}
  </div>
);
