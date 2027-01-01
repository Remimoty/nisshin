import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Orbe } from "../animations/Orbe";
import { jourEcrit } from "../outils/dates";
import { AU_PLUS, enregistrer, PriseVide, type Prise } from "../outils/enregistreur";
import { tr } from "../outils/langue";
import { garderLaVoix, lireLaVoix, oterLaVoix, useSouvenirs } from "../outils/souvenirs";
import { ambianceEnCours, jouerAmbiance } from "../sons/musique";
import { Bouton, Message, teinte } from "./Base";
import { enMinutes, LecteurDeVoix } from "./LecteurDeVoix";

/** Garder sa voix telle quelle : on parle, on réécoute, on garde. Rien n'est écrit, ni compris, ni envoyé. */
export function GarderMaVoix({
  jour,
  fermer,
  titre = "Garde ta voix",
  garder: ailleurs,
}: {
  jour: string;
  fermer: () => void;
  titre?: string;
  /** Où ranger la prise, si ce n'est pas la voix du jour. */
  garder?: (prise: Prise) => Promise<void>;
}) {
  const [temps, setTemps] = useState(0),
    [ecoute, setEcoute] = useState(false),
    [prise, setPrise] = useState<Prise | null>(null),
    [message, setMessage] = useState(""),
    machine = useRef<{ arreter: () => void } | null>(null),
    ici = useRef(true),
    occupe = useRef(false);
  const parler = async () => {
    if (ecoute) return machine.current?.arreter();
    if (occupe.current) return;
    occupe.current = true;
    setMessage("");
    setPrise(null);
    setTemps(0);
    if (ambianceEnCours()) jouerAmbiance(false);
    try {
      const m = await enregistrer(setTemps);
      machine.current = m;
      if (!ici.current) m.arreter();
      setEcoute(true);
      setPrise(await m.fin);
    } catch (e) {
      setMessage(
        e instanceof PriseVide
          ? "Rien n'a été enregistré : le micro s'est coupé. Touche l'orbe pour recommencer."
          : "Le micro est refusé. Touche l'orbe pour l'autoriser.",
      );
    } finally {
      occupe.current = false;
      setEcoute(false);
    }
  };
  const garder = async () => {
    try {
      if (ailleurs) await ailleurs(prise!);
      else await garderLaVoix(jour, prise!.son, { s: prise!.s, onde: prise!.onde });
      fermer();
    } catch {
      setMessage("Plus assez de place sur ce téléphone.");
    }
  };
  // On quitte la page, ou l'app passe derrière : le micro se ferme aussitôt.
  const lacher = useEffectEvent(() => machine.current?.arreter());
  useEffect(() => {
    ici.current = true;
    const cachee = () => document.hidden && lacher();
    document.addEventListener("visibilitychange", cachee);
    return () => {
      ici.current = false;
      document.removeEventListener("visibilitychange", cachee);
      lacher();
    };
  }, []);
  return (
    <div className="talk" style={teinte("#3fa9c9")}>
      <h3>{tr(ecoute ? "Je t’écoute…" : prise ? "C'est dans la boîte" : titre)}</h3>
      <small>{tr(ecoute ? "Touche l’orbe quand tu as fini." : "Deux minutes au plus, gardées telles quelles.")}</small>
      <Orbe ecoute={ecoute} toucher={() => void parler()} />
      <div className="temps-de-voix" role="timer">
        {enMinutes(prise?.s ?? Math.min(AU_PLUS, temps))}
      </div>
      {prise && (
        <LecteurDeVoix key={prise.onde + prise.s} charger={async () => prise.son} s={prise.s} onde={prise.onde} />
      )}
      <Message>{tr(message)}</Message>
      <div className="actions">
        {/* Une prise ratée se refait en touchant l'orbe. */}
        <Bouton id={ailleurs && "back"} onClick={fermer}>
          {tr("Annuler")}
        </Bouton>
        <Bouton classe="btn plein" disabled={!prise} onClick={() => void garder()}>
          {tr("Garder")}
        </Bouton>
      </div>
      {!ailleurs && (
        <small>
          {tr("Elle reste sur ce téléphone, sans passer par Google. Réglages, Données : de quoi l'emporter ailleurs.")}
        </small>
      )}
    </div>
  );
}

/** La voix d'un jour, avec de quoi l'effacer. Rien s'il n'y en a pas. */
export function VoixDuJour({ jour }: { jour: string }) {
  const souvenir = useSouvenirs()[jour],
    [sur, setSur] = useState(false);
  if (!souvenir) return null;
  return (
    <div className="voix-du-jour" role="group" aria-label={tr("Ma voix") + ", " + jourEcrit(jour)}>
      <LecteurDeVoix key={jour + souvenir.onde} charger={() => lireLaVoix(jour)} {...souvenir} />
      <Bouton classe="lien-discret" onClick={() => (sur ? void oterLaVoix(jour) : setSur(true))}>
        {tr(sur ? "Confirmer la suppression" : "Effacer cette voix")}
      </Bouton>
    </div>
  );
}
