import { useState } from "react";
import { Bouton, BoutonIcone, LienExterne, Message, teinte } from "../../composants/Base";
import { Dessin, DessinNeuf, Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { useBalayage } from "../../outils/balayage";
import { couleurDeRang } from "../../outils/couleurs";
import { useJournal } from "../../outils/journal";
import { anglais, frEn, tr } from "../../outils/langue";
import { wikipedia } from "../../outils/liens";
import {
  aSuivre,
  AVEC_CURIOSITES,
  cadrer,
  chercherUnPays,
  curiositesDe,
  nomDuPays,
  suivisDe,
  useMonde,
  type Pays,
} from "../../outils/pays";
import { planifier } from "../../outils/planner";
import { Patience } from "../../outils/sources";
import { surprendre, type Surprise } from "../../outils/surprise";
import { EnTeteDePartie } from "./Planner";

/** Au-delà, les points ne tiendraient plus entre les deux flèches. */
const POINTS = 10;

/** Un pays par carte, à faire glisser : son contour, et quatre choses qu'on ne sait pas toujours. */
export function MesPays({ allerALaCarte }: { allerALaCarte: () => void }) {
  const j = useJournal(),
    { pays, echec } = useMonde(),
    [regle, setRegle] = useState(false),
    [ici, setIci] = useState(0),
    suivis = suivisDe(j.plan),
    connus = pays ? aSuivre(pays) : [],
    liste = suivis.map(cle => connus.find(p => p[0] == cle)).filter(p => !!p),
    rang = Math.min(ici, Math.max(0, liste.length - 1)),
    choisi: Pays | undefined = liste[rang],
    avancer = (pas: 1 | -1) => liste.length > 1 && setIci((rang + pas + liste.length) % liste.length),
    balayage = useBalayage(avancer);
  return (
    <>
      <EnTeteDePartie titre="Mes pays">
        <DessinNeuf cle="voyages" nom={tr("Mes voyages et la carte")} picto="avion" onClick={allerALaCarte} />
        <Dessin nom={tr("Choisir mes pays")} picto="ecrire" actif={regle} onClick={() => setRegle(!regle)} />
      </EnTeteDePartie>
      {echec && <p>{tr("La carte n'a pas pu s'ouvrir.")}</p>}
      {regle && <Choisir connus={connus} suivis={suivis} montrer={setIci} />}
      {choisi ? (
        <>
          <div className="g panel pays" style={teinte(couleurDeRang(j, rang))} {...balayage}>
            <UnPays
              key={choisi[0]}
              pays={choisi}
              place={frEn(`${rang + 1} sur ${liste.length}`, `${rang + 1} of ${liste.length}`)}
            />
          </div>
          <div className="entre defiler">
            <BoutonIcone
              icone="Retour"
              nom={tr("Pays précédent")}
              disabled={liste.length < 2}
              onClick={() => avancer(-1)}
            />
            <span className="points" aria-hidden="true">
              {liste.length <= POINTS && liste.map(p => <i key={p[0]} className={p == choisi ? "on" : ""} />)}
            </span>
            <BoutonIcone
              icone="Avancer"
              nom={tr("Pays suivant")}
              disabled={liste.length < 2}
              onClick={() => avancer(1)}
            />
          </div>
          <Surprendre key={"s" + choisi[0]} pays={choisi} />
          <LienExterne
            className="btn wide centre avec-dessin"
            vers={
              (anglais() ? "https://www.goodnewsnetwork.org/?s=" : "https://positivr.fr/?s=") +
              encodeURIComponent(nomDuPays(choisi))
            }
          >
            {tr("Bonnes nouvelles : ") + nomDuPays(choisi)} <Picto nom="ouvrir" />
          </LienExterne>
        </>
      ) : (
        pays && <p>{tr("Aucun pays suivi. Touche le crayon, en haut, pour en choisir.")}</p>
      )}
    </>
  );
}

function UnPays({ pays, place }: { pays: Pays; place: string }) {
  const curiosites = curiositesDe(pays[0]);
  return (
    <>
      <div>
        <div>
          <small>{place}</small>
          <h2>{nomDuPays(pays)}</h2>
        </div>
        <svg viewBox={cadrer(pays[3])} aria-hidden="true">
          <path d={pays[3]} />
        </svg>
      </div>
      {curiosites.map(({ picto, titre, texte, page }, i) => (
        <div key={titre} className="curiosite">
          <Picto nom={picto} />
          <div>
            {!i && <small>{tr("Aujourd'hui")}</small>}
            <b>{titre}</b>
            <p>{texte}</p>
          </div>
          <LienExterne vers={wikipedia(page)} aria-label={tr("En savoir plus : ") + titre}>
            <Picto nom="ouvrir" />
          </LienExterne>
        </div>
      ))}
      {!curiosites.length && (
        <div className="curiosite">
          <Picto nom="idee" />
          <div>
            <b>{tr("Rien d'écrit sur ce pays pour l'instant")}</b>
            <p>{tr("Touche « Surprends-moi », ou ouvre sa page de Wikipédia.")}</p>
          </div>
          <LienExterne vers={wikipedia(nomDuPays(pays))} aria-label={tr("En savoir plus : ") + nomDuPays(pays)}>
            <Picto nom="ouvrir" />
          </LienExterne>
        </div>
      )}
    </>
  );
}

/** Sous le bouton, l'article serait caché par la barre du bas. */
const montrer = (e: HTMLElement | null) => e?.scrollIntoView({ block: "nearest", behavior: "smooth" });

/** Un article de Wikipédia au hasard sur ce pays, à lire ici ; un autre à chaque toucher. */
function Surprendre({ pays }: { pays: Pays }) {
  const [trouve, setTrouve] = useState<Surprise | null>(null),
    [message, setMessage] = useState(""),
    [cherche, setCherche] = useState(false);
  const tirer = async () => {
    setCherche(true);
    setMessage("");
    try {
      const nouveau = await surprendre(pays);
      if (nouveau) setTrouve(nouveau);
      else setMessage("Rien de surprenant cette fois. Réessaie.");
    } catch (e) {
      setMessage(
        e instanceof Patience
          ? "Wikipédia demande une petite pause. Réessaie dans une minute."
          : "Pas de connexion. Réessaie plus tard.",
      );
    }
    setCherche(false);
  };
  return (
    <>
      <Bouton classe="btn wide" disabled={cherche} onClick={tirer}>
        {tr(cherche ? "Je cherche…" : trouve ? "Surprends-moi encore" : "Surprends-moi")}
      </Bouton>
      <Message>{message && tr(message)}</Message>
      {trouve && (
        <article className="g panel surprise" key={trouve.lien} ref={montrer}>
          {trouve.img && <img src={trouve.img} alt="" onError={e => e.currentTarget.remove()} />}
          <small>{tr(trouve.sorte)}</small>
          <h3>{trouve.titre}</h3>
          <p>{trouve.texte}</p>
          <LienExterne vers={trouve.lien}>{tr("Lire la suite sur Wikipédia")}</LienExterne>
        </article>
      )}
    </>
  );
}

/** Chercher un pays par son nom ; ceux que je suis restent en bulles dessous. */
function Choisir({ connus, suivis, montrer }: { connus: Pays[]; suivis: string[]; montrer: (rang: number) => void }) {
  const [cherche, setCherche] = useState(""),
    trouves = chercherUnPays(connus, cherche),
    avecTextes = connus
      .filter(p => AVEC_CURIOSITES.includes(p[0]) && !suivis.includes(p[0]))
      .sort((a, b) => nomDuPays(a).localeCompare(nomDuPays(b)));
  const basculer = (p: Pays) => {
    const oui = !suivis.includes(p[0]);
    planifier(plan => void (plan.suivis = oui ? [...suivis, p[0]] : suivis.filter(cle => cle != p[0])));
    // Le dernier choisi se montre tout de suite.
    if (oui) montrer(suivis.length);
    setCherche("");
  };
  const bulles = (liste: Pays[]) => (
    <div className="chips">
      {liste.map(p => (
        <Bouton key={p[0]} classe="chip" actif={suivis.includes(p[0])} onClick={() => basculer(p)}>
          {nomDuPays(p)}
        </Bouton>
      ))}
    </div>
  );
  return (
    <div className="g panel choisir-mes-pays">
      <Saisie
        valeur={cherche}
        saisir={setCherche}
        placeholder={tr("Chercher un pays")}
        aria-label={tr("Chercher un pays")}
      />
      {bulles(trouves)}
      {cherche.trim().length > 1 && !trouves.length && <p>{tr("Aucun pays à ce nom.")}</p>}
      <span className="lab">{tr("Je les suis. Toucher pour enlever")}</span>
      {bulles(suivis.map(cle => connus.find(p => p[0] == cle)).filter(p => !!p))}
      {avecTextes.length > 0 && (
        <>
          <span className="lab">{tr("Aussi avec des curiosités")}</span>
          {bulles(avecTextes)}
        </>
      )}
    </div>
  );
}
