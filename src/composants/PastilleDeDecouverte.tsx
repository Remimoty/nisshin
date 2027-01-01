import { useState } from "react";
import { aujourdhui } from "../outils/dates";
import { decouverte } from "../outils/habitudes";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { garder, useGarde } from "../outils/magasin";
import { retenir, seRappeler } from "../outils/memoire";
import { useNavigation } from "../outils/navigation";
import { phraseDuJour, revoirLaPhrase, type Phrase } from "../outils/phrases";
import { grandeOccasion } from "../outils/planner";
import { Bouton, teinte } from "./Base";
import { CaseDuJour } from "./CaseDuJour";
import { CarteADecouvrir } from "./CarteADecouvrir";
import { Picto } from "./Picto";
import { Volet } from "./Volet";

const noterLaDecouverteVue = (jour: string) => {
  if ((seRappeler("decouverteVue") ?? "") >= jour) return;
  retenir("decouverteVue", jour);
  garder("découverte vue", jour);
};
/** Lue une seule fois, en arrivant sur la page. */
export const dejaVue = (jour: string) => (seRappeler("decouverteVue") ?? "") >= jour;
const useDejaVue = (jour: string) => (useGarde("découverte vue", seRappeler("decouverteVue"))[0] ?? "") >= jour;

/** La découverte du jour : une carte à retourner ou à gratter la première fois, le texte ensuite. */
export function DecouverteDuJour({ jour }: { jour: string }) {
  const j = useJournal(),
    // Retenu à l'ouverture : une fois retournée, la carte reste une carte jusqu'à ce qu'on parte.
    [connue] = useState(useDejaVue(jour)),
    [occasion] = useState(() => grandeOccasion(j, jour)),
    gagnee = decouverte(j.dec?.[jour] ?? "");
  if (!gagnee) return null;
  const texte = (
    <>
      <small>{tr(gagnee.theme)}</small>
      <span>{gagnee.texte}</span>
    </>
  );
  return (
    <>
      <h3>{tr("Ta découverte du jour")}</h3>
      {connue ? (
        <div className="decouverte-connue">{texte}</div>
      ) : (
        <CarteADecouvrir occasion={occasion} montrer={() => noterLaDecouverteVue(jour)}>
          {texte}
        </CarteADecouvrir>
      )}
    </>
  );
}

/** L'ampoule, à côté des habitudes : la phrase du matin, et la découverte dès que la moitié est faite. Un point rouge dit
 *  que la découverte n'a pas été lue. */
export function PastilleDeDecouverte({ grande }: { grande?: boolean }) {
  const { dec } = useJournal(),
    { jour } = useNavigation(),
    [ouverte, setOuverte] = useState(false),
    vue = useDejaVue(jour),
    gagnee = decouverte(dec?.[jour] ?? ""),
    phrase = jour == aujourdhui() ? phraseDuJour() : null,
    nom = tr(gagnee ? "Ta découverte du jour" : "Ta phrase de ce matin"),
    fermer = () => setOuverte(false);
  if (!gagnee && !phrase && !grande) return null;
  return (
    <>
      {grande ? (
        <CaseDuJour
          {...{ couleur: "#f2a541", nom: tr("Idée du jour"), neuf: !!gagnee && !vue, faite: !!gagnee && vue }}
          dessin={<Picto nom="idee" />}
          onClick={() => setOuverte(true)}
        />
      ) : (
        <button type="button" className="pastille-de-decouverte" aria-label={nom} onClick={() => setOuverte(true)}>
          <Picto nom="idee" />
          {gagnee && !vue && <i className="pastille" />}
        </button>
      )}
      {ouverte && (
        <Volet fermer={fermer} style={teinte("#f2a541")}>
          {phrase && <PhraseRelue phrase={phrase} fermer={fermer} />}
          <DecouverteDuJour jour={jour} />
          {!gagnee && grande && (
            <p className="indice">{tr("La moitié de tes habitudes faites, une découverte s'ouvre ici.")}</p>
          )}
          <div className="chips fin">
            {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
            <Bouton id="back" onClick={fermer}>
              {tr("Fermer")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}

function PhraseRelue({ phrase, fermer }: { phrase: Phrase; fermer: () => void }) {
  return (
    <div className="phrase-relue">
      <h3>{tr("Ta phrase de ce matin")}</h3>
      <p>{phrase.texte}</p>
      {phrase.haut && (
        <>
          <small>
            <i>{phrase.haut + phrase.bas}</i> {phrase.lu}
          </small>
          <button
            type="button"
            className="lien-discret"
            onClick={() => {
              fermer();
              revoirLaPhrase();
            }}
          >
            {tr("La revoir s'écrire")}
          </button>
        </>
      )}
    </div>
  );
}
