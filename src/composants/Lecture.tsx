import { useEffect, useEffectEvent, useState, type CSSProperties } from "react";
import { frEn, tr } from "../outils/langue";
import {
  arreter,
  arreterLeTelechargement,
  choisirLaVoix,
  effacerLaVoix,
  passer,
  pauser,
  TELEPHONE,
  useLecteur,
  useVoix,
  voixATelecharger,
  voixChoisie,
  VOIX,
  voixPossibles,
} from "../outils/lecture";
import { Bouton, Message, teinte } from "./Base";
import { Volet } from "./Volet";

/** Le haut-parleur : ses ondes battent pendant qu'il parle, et son tour se remplit. */
export function HautParleur({
  nom,
  actif,
  onClick,
  rond,
}: {
  nom: string;
  actif: boolean;
  onClick: () => void;
  rond?: boolean;
}) {
  const { rang, part, phrases, pause } = useLecteur(),
    avance = actif ? (rang + part) / phrases.length : 0;
  return (
    <button
      type="button"
      className={"btn haut-parleur" + (rond ? " rond" : "") + (actif ? " parle" : "") + (pause ? " attend" : "")}
      aria-label={actif ? tr("Arrêter") : nom}
      onClick={onClick}
      style={{ "--avance": avance } as CSSProperties}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11 5 6.500 9H3v6h3.500L11 19z" />
        <path className="onde-1" d="M15 9.200a4 4 0 0 1 0 5.600" />
        <path className="onde-2" d="M17.800 6.400a8 8 0 0 1 0 11.200" />
      </svg>
      <svg className="tour" viewBox="0 0 44 44" aria-hidden="true">
        <rect x="1.500" y="1.500" width="41" height="41" rx={rond ? 20.5 : 13} pathLength="1" />
      </svg>
    </button>
  );
}

/** La phrase en cours : ses mots s'éclairent à mesure qu'ils se disent. */
export function PhraseDite() {
  const { phrases, rang, part } = useLecteur(),
    texte = phrases[rang]?.texte ?? "",
    mots = texte.split(" ");
  let lu = 0;
  return (
    <p className="phrase-dite">
      {mots.map((m, i) => {
        const dit = lu / texte.length <= part * 1.04;
        lu += m.length + 1;
        return (
          <span key={rang + ":" + i} className={dit ? "dit" : undefined}>
            {m + " "}
          </span>
        );
      })}
    </p>
  );
}

export function CommandesDeLecture() {
  const { pause } = useLecteur();
  return (
    <div className="commandes-de-lecture">
      <Bouton onClick={pauser}>{tr(pause ? "Continuer" : "Pause")}</Bouton>
      <Bouton onClick={passer}>{tr("Passer")}</Bouton>
      {/* id="back" : Retour arrête la voix avant de quitter la page. */}
      <Bouton id="back" onClick={arreter}>
        {tr("Arrêter")}
      </Bouton>
    </div>
  );
}

/** Quitter la page la fait taire. */
export function useSeTaire(id: string) {
  const partir = useEffectEvent(() => arreter());
  useEffect(() => () => partir(), [id]);
}

/** La première fois, on choisit sa voix ; ensuite, on écoute. */
export function useEcouter(lancer: () => void) {
  const [choix, setChoix] = useState(false),
    fermer = () => setChoix(false);
  return {
    ecouter: () => (voixATelecharger && !voixChoisie() ? setChoix(true) : lancer()),
    volet: choix && (
      <Volet fermer={fermer} style={teinte("#f2a541")}>
        <h3>{tr("Quelle voix ?")}</h3>
        <ChoixDeLaVoix />
        <div className="chips fin">
          <EcouterMaintenant
            lancer={() => {
              fermer();
              lancer();
            }}
          />
          {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
          <Bouton id="back" onClick={fermer}>
            {tr("Fermer")}
          </Bouton>
        </div>
      </Volet>
    ),
  };
}
function EcouterMaintenant({ lancer }: { lancer: () => void }) {
  useVoix();
  return (
    <Bouton disabled={!voixChoisie()} onClick={lancer}>
      {tr("Écouter")}
    </Bouton>
  );
}

/** Les voix, ce qu'elles pèsent, et celle qui arrive. Sert à la première écoute et dans les réglages. */
export function ChoixDeLaVoix() {
  const { installees, enRoute, part, echec } = useVoix(),
    choisie = voixChoisie(),
    siennes = voixPossibles(),
    enAttente = VOIX.filter(v => v.fichier == enRoute);
  return (
    <div className="choix-de-la-voix">
      {siennes.map(v => {
        const la = installees.includes(v.fichier),
          // Jessica et Pierre arrivent ensemble : le poids ne se paie qu'une fois.
          double = siennes.filter(x => x.fichier == v.fichier).length > 1;
        return (
          <Bouton
            key={v.cle}
            classe={"voix-a-choisir" + (choisie == v.cle ? " choisie" : "")}
            aria-pressed={choisie == v.cle}
            disabled={!!enRoute && !la}
            onClick={() => choisirLaVoix(v.cle)}
          >
            <b>{v.nom}</b>
            <small>
              {la
                ? tr("sur ton téléphone")
                : frEn(`${v.poids} Mo à télécharger`, `${v.poids} MB to download`) +
                  (double ? tr(", pour les deux") : "")}
            </small>
          </Bouton>
        );
      })}
      <Bouton
        classe={"voix-a-choisir" + (choisie == TELEPHONE ? " choisie" : "")}
        aria-pressed={choisie == TELEPHONE}
        onClick={() => choisirLaVoix(TELEPHONE)}
      >
        <b>{tr("Celle du téléphone")}</b>
        <small>{tr("rien à télécharger, mais plus robotique")}</small>
      </Bouton>
      {enRoute && (
        <div className="voix-en-route">
          <span>
            {frEn(
              `${enAttente.map(v => v.nom).join(" et ")} : ${Math.round(part * 100)} %`,
              `${enAttente.map(v => v.nom).join(" and ")}: ${Math.round(part * 100)}%`,
            )}
          </span>
          <progress value={part} max={1} aria-label={tr("Téléchargement de la voix")} />
          <Bouton classe="chip" onClick={arreterLeTelechargement}>
            {tr("Annuler")}
          </Bouton>
        </div>
      )}
      <Message>{echec && tr("Le téléchargement s'est arrêté. Vérifie ta connexion, puis recommence.")}</Message>
    </div>
  );
}

/** Ce qui est téléchargé, et de quoi faire de la place. */
export function VoixTelechargees() {
  const { installees } = useVoix();
  return installees.map(f => {
    const siennes = VOIX.filter(v => v.fichier == f);
    return (
      <div key={f} className="ma-pastille">
        <span>
          {siennes.map(v => v.nom).join(" · ")}
          <small>{frEn(`${siennes[0].poids} Mo`, `${siennes[0].poids} MB`)}</small>
        </span>
        <Bouton classe="chip" onClick={() => effacerLaVoix(f)}>
          {tr("Effacer")}
        </Bouton>
      </div>
    );
  });
}
