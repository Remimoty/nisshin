import { useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Coche } from "../../composants/BarreDeChoix";
import { journal, modifier, useJournal, type Morceau } from "../../outils/journal";
import { tr } from "../../outils/langue";
import {
  ajouterLeMorceau,
  changerLeMorceau,
  instrumentHabituel,
  memeMorceau,
  niveauDe,
  NIVEAUX,
} from "../../outils/morceaux";
import type { TitreRange } from "../../outils/reserve";
import { sansEdition } from "../../outils/tidal";
import { Appui } from "../Etagere";
import { Niveaux } from "../morceaux/FicheDeMorceau";

/** Le morceau, s'il est déjà dans mes morceaux. */
export const leMorceau = (morceaux: Morceau[] | undefined, x: { t: string; par: string }) =>
  morceaux?.find(m => memeMorceau(m, x));
/** Plus rien à perdre : ni note, ni souvenir, ni séance. */
const estNu = (m: Morceau) => !m.note && !m.top && !m.x && !m.log && !m.tab && !m.coince;

const voulu = ({ t, par, alb }: TitreRange) => ({
  t,
  ...(par && { par }),
  ...(alb && { alb: sansEdition(alb) }),
});
export const adorer = (x: TitreRange) => ajouterLeMorceau(voulu(x), "ecoute");
/** Le joue, à ce niveau ; à défaut, sur l'instrument qui sert le plus. */
export const jouer = (x: TitreRange, n: number) => {
  const id = ajouterLeMorceau(voulu(x), "joue", { i: instrumentHabituel(journal()), n });
  changerLeMorceau(id, m => void (m.j![0].n = n));
};

/** Un titre de ma réserve : un toucher l'ouvre, pour dire si je l'adore ou si je le joue. */
export function TitreDeReserve({
  titre: x,
  sansArtiste,
  choisi,
  choisir,
}: {
  titre: TitreRange;
  sansArtiste?: boolean;
  /** On en choisit plusieurs. */
  choisi?: boolean;
  choisir?: () => void;
}) {
  const { morceaux } = useJournal(),
    m = leMorceau(morceaux, x),
    [ouvert, setOuvert] = useState(false),
    [message, setMessage] = useState(""),
    etats = [m?.j && tr(NIVEAUX[niveauDe(m)]), m?.e && tr("J'adore")].filter(Boolean).join(" · ");
  const basculerJAdore = () => {
      setMessage("");
      if (!m?.e) return void adorer(x);
      if (!estNu(m)) return setMessage("Tu l'as déjà noté ou joué : change-le depuis sa fiche.");
      changerLeMorceau(m.id, m => void delete m.e);
      nettoyer();
    },
    niveau = (n: number) => {
      setMessage("");
      if (m?.j && niveauDe(m) == n) {
        if (!estNu(m)) return setMessage("Tu l'as déjà noté ou joué : change-le depuis sa fiche.");
        changerLeMorceau(m.id, m => void delete m.j);
        return nettoyer();
      }
      jouer(x, n);
    },
    /** Ni écouté ni joué : il n'a plus à être dans mes morceaux. */
    nettoyer = () => modifier(j => void (j.morceaux = j.morceaux?.filter(m => m.e || m.j)));
  return (
    <div className={"titre-de-reserve" + (ouvert ? " ouvert" : "")}>
      <Appui
        classe="une-piste"
        aria-pressed={choisi}
        aria-expanded={choisi == null ? ouvert : undefined}
        toucher={() => (choisi == null ? setOuvert(!ouvert) : choisir?.())}
        tenir={() => choisir?.()}
      >
        <span>
          {x.t}
          <small>{[!sansArtiste && x.par, (sansArtiste || x.alb != x.t) && x.alb].filter(Boolean).join(" · ")}</small>
        </span>
        {choisi == null ? etats && <em>{etats}</em> : <Coche oui={choisi} />}
      </Appui>
      {ouvert && choisi == null && (
        <div className="ce-que-j-en-fais">
          <Bouton classe="chip" actif={!!m?.e} onClick={basculerJAdore}>
            {tr("J'adore")}
          </Bouton>
          <Niveaux valeur={m?.j ? niveauDe(m) : -1} choisir={niveau} />
          <Message>{tr(message)}</Message>
        </div>
      )}
    </div>
  );
}
