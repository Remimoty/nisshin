import { useEffect, useEffectEvent, useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Volet } from "../../composants/Volet";
import { aujourdhui } from "../../outils/dates";
import { habitudesDe } from "../../outils/habitudes";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import {
  avecHabitude,
  EFFETS,
  garderLaPastille,
  oublierLaPastille,
  type Effet,
  type Pastille,
} from "../../outils/pastilles";
import { nouvelIdentifiant } from "../../outils/planner";
import { brancher, telephone } from "../../outils/telephone";

const ETAPES = [
  "Achète des pastilles NFC « NTAG213 », autocollantes, vendues par dix ou vingt. Sur du métal, il en faut des spéciales.",
  "Choisis ci-dessous ce que fait la pastille, puis pose le dos du téléphone dessus pour l'écrire.",
  "Colle-la où tu en as besoin : sur l'étui de la guitare, près du lit. Ensuite, un contact suffit, téléphone déverrouillé.",
];

/** Mes pastilles NFC : ce que chacune fait, et de quoi en écrire une nouvelle. */
export function Pastilles() {
  const j = useJournal(),
    miennes = j.nfc ?? [],
    habitudes = habitudesDe(j, aujourdhui()),
    [effet, setEffet] = useState<Effet>(habitudes.length ? "habitude" : "coucher"),
    [habitude, setHabitude] = useState(""),
    /** Celle qu'on est en train d'écrire. */
    [aEcrire, setAEcrire] = useState<Pastille | null>(null),
    visee = habitudes.find(h => h.id == habitude) ?? habitudes[0];
  if (telephone?.nfcEtat?.() == "coupe")
    return (
      <>
        <p>{tr("Le NFC de ton téléphone est coupé.")}</p>
        <Bouton onClick={() => telephone!.nfcReglages!()}>{tr("L'allumer")}</Bouton>
      </>
    );
  const effets = (Object.keys(EFFETS) as Effet[]).filter(e => habitudes.length || !avecHabitude(e));
  return (
    <>
      <ol className="etapes-des-pastilles">
        {ETAPES.map(e => (
          <li key={e}>{tr(e)}</li>
        ))}
      </ol>
      {miennes.map(p => (
        <div key={p.id} className="ma-pastille">
          <span>
            {p.nom}
            <small>{tr(EFFETS[p.s as Effet] ?? "")}</small>
          </span>
          <Bouton classe="chip" onClick={() => setAEcrire(p)}>
            {tr("Réécrire")}
          </Bouton>
          <Bouton classe="chip" onClick={() => oublierLaPastille(p.id)}>
            {tr("Oublier")}
          </Bouton>
        </div>
      ))}
      <span className="lab">{tr("Une nouvelle pastille")}</span>
      <Choix options={effets.map(e => [e, tr(EFFETS[e])] as const)} valeur={effet} choisir={setEffet} />
      {avecHabitude(effet) && (
        <>
          <span className="lab">{tr("Quelle habitude")}</span>
          <Choix options={habitudes.map(h => [h.id, h.nom] as const)} valeur={visee?.id} choisir={setHabitude} />
        </>
      )}
      <Bouton
        onClick={() =>
          setAEcrire({
            ...{ id: nouvelIdentifiant(), s: effet },
            ...(avecHabitude(effet) ? { nom: visee!.nom, h: visee!.id } : { nom: tr(EFFETS[effet]) }),
          })
        }
      >
        {tr("Écrire la pastille")}
      </Bouton>
      {aEcrire && <Ecrire key={aEcrire.id} pastille={aEcrire} fermer={() => setAEcrire(null)} />}
    </>
  );
}

const DITS: Record<string, string> = {
  attente: "Pose le dos du téléphone sur la pastille, et ne bouge plus.",
  ecrite: "C'est écrit. Colle-la, et touche-la quand tu veux.",
  petite: "Cette pastille est trop petite, ou ce n'est pas une NTAG213.",
  protegee: "Cette pastille est verrouillée : elle ne peut plus changer.",
  erreur: "Le contact a été trop court. Repose le téléphone dessus.",
};
/** Android attend une pastille ; il dit ce qui s'est passé, et recommence tant que ce n'est pas écrit. */
function Ecrire({ pastille, fermer }: { pastille: Pastille; fermer: () => void }) {
  const [etat, setEtat] = useState("attente");
  const repondre = useEffectEvent((type: string) => {
    setEtat(type);
    if (type == "ecrite") garderLaPastille(pastille);
  });
  useEffect(() => {
    brancher("pastille", type => repondre(type));
    telephone!.nfcEcrire!(pastille.id);
    return () => telephone!.nfcAnnuler!();
  }, [pastille.id]);
  return (
    <Volet fermer={fermer} style={teinte("#3fa9c9")}>
      <h3>{pastille.nom}</h3>
      <p role="status">{tr(DITS[etat] ?? DITS.erreur)}</p>
      <div className="chips fin">
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr(etat == "ecrite" ? "C'est bon" : "Annuler")}
        </Bouton>
      </div>
    </Volet>
  );
}
