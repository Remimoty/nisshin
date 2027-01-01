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
import { sansEdition, type TitreRange } from "../../outils/reserve";
import { activerLesAffiches, useAffiches } from "../../outils/affiches";
import { usePochette } from "../../outils/pochettes";
import { Affiche, Appui } from "../Etagere";
import { useGrille, useLeursPochettes } from "./grille";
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
function TitreDeReserve({
  titre: x,
  sansArtiste,
  grille,
  ouvert,
  ouvrir,
  choisi,
  choisir,
}: {
  titre: TitreRange;
  sansArtiste?: boolean;
  grille?: boolean;
  /** Un seul ouvert à la fois : en grille, ses réglages prennent toute la largeur. */
  ouvert: boolean;
  ouvrir: () => void;
  /** On en choisit plusieurs. */
  choisi?: boolean;
  choisir?: () => void;
}) {
  const { morceaux } = useJournal(),
    m = leMorceau(morceaux, x),
    pochette = usePochette(),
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
  const dessous = [!sansArtiste && x.par, (sansArtiste || (!grille && x.alb != x.t)) && x.alb]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <div className={"titre-de-reserve" + (ouvert ? " ouvert" : "") + (choisi == false ? " pas" : "")}>
        <Appui
          classe={grille ? "case-de-titre" : "une-piste"}
          aria-pressed={choisi}
          aria-expanded={choisi == null ? ouvert : undefined}
          toucher={() => (choisi == null ? ouvrir() : choisir?.())}
          tenir={() => choisir?.()}
        >
          <Affiche image={pochette(x.par, x.alb)} titre={x.alb || x.t} carree />
          <span>
            {x.t}
            <small>{dessous}</small>
            {grille && etats && <em>{etats}</em>}
          </span>
          {choisi == null ? !grille && etats && <em>{etats}</em> : <Coche oui={choisi} />}
        </Appui>
      </div>
      {ouvert && choisi == null && (
        <div className="ce-que-j-en-fais">
          {grille && <b>{x.t}</b>}
          <Bouton classe="chip" actif={!!m?.e} onClick={basculerJAdore}>
            {tr("J'adore")}
          </Bouton>
          <Niveaux valeur={m?.j ? niveauDe(m) : -1} choisir={niveau} />
          <Message>{tr(message)}</Message>
        </div>
      )}
    </>
  );
}

/** Plusieurs titres, en liste ou en grille, un seul ouvert à la fois. */
export function DesTitres({
  titres,
  sansArtiste,
  enListe,
  choisis,
  choisir,
}: {
  titres: TitreRange[];
  sansArtiste?: boolean;
  enListe?: boolean;
  choisis?: Set<string>;
  choisir?: (id: string) => void;
}) {
  const [grille] = useGrille(),
    [ouvert, setOuvert] = useState(""),
    enGrille = grille && !enListe;
  useLeursPochettes(titres.map(x => x.id));
  return (
    <div className={enGrille ? "titres-en-grille" : "titres-en-liste"}>
      {titres.map(x => (
        <TitreDeReserve
          key={x.id}
          titre={x}
          sansArtiste={sansArtiste}
          grille={enGrille}
          ouvert={!choisis && ouvert == x.id}
          ouvrir={() => setOuvert(ouvert == x.id ? "" : x.id)}
          choisi={choisis && choisis.has(x.id)}
          choisir={choisir && (() => choisir(x.id))}
        />
      ))}
    </div>
  );
}

/** Tant que la recherche en ligne n'est pas permise : ce qu'elle apporterait, et ce qui partirait. */
export function DemanderLesPochettes() {
  const { actives } = useAffiches();
  if (actives) return null;
  return (
    <div className="a-chercher">
      <small>
        {tr("Les pochettes se cherchent en ligne. Seuls les codes des titres et les noms des albums sont envoyés.")}
      </small>
      <Bouton onClick={() => activerLesAffiches(true)}>{tr("Chercher en ligne")}</Bouton>
    </div>
  );
}
