import { useState } from "react";
import { Bouton, LienExterne, Message } from "../composants/Base";
import { useAffiches } from "../outils/affiches";
import { dejaEnvoye, destinationsDe, preparer, type Envoi } from "../outils/envoyer";
import { donnerUnFichier } from "../outils/fichiers";
import { useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bascule, Segment } from "./reglages/Menu";

/** Un fichier prêt pour une autre appli : on choisit laquelle, ce qu'on donne, et la page où l'importer. */
export function Envoyer({ type }: { type: string }) {
  const { lib = [] } = useJournal(),
    { details } = useAffiches(),
    possibles = destinationsDe(type),
    [nom, setNom] = useState(possibles[0]?.cle),
    [avis, setAvis] = useState(false),
    [portee, setPortee] = useState<"neufs" | "tout">("neufs"),
    [fait, setFait] = useState(false),
    d = possibles.find(x => x.cle == nom) ?? possibles[0],
    connue = dejaEnvoye(d),
    { faits, envies, sansNumero } = preparer(d, lib, details, { avis, neufs: connue && portee == "neufs" });
  const donner = async (envoi: Envoi) => {
    try {
      await donnerUnFichier(envoi.fichier, envoi.contenu, "text/csv");
      envoi.retenu();
      setFait(true);
    } catch {
      // Feuille de partage refermée sans choisir : rien n'est parti.
    }
  };
  return (
    <>
      <h3>{tr("Envoyer vers une autre appli")}</h3>
      <div className="chips">
        {possibles.map(x => (
          <Bouton
            key={x.cle}
            classe="chip"
            actif={x == d}
            onClick={() => {
              setNom(x.cle);
              setFait(false);
            }}
          >
            {tr(x.nom)}
          </Bouton>
        ))}
      </div>
      <p>{tr(d.aide)}</p>
      {d.cle != "trakt" && d.cle != "recordclub" && (
        <Bascule
          nom="Avec mes commentaires"
          aide={d.public ? "Là-bas, ils peuvent être lus par tout le monde." : "Ceux de « Ce qui m'a marqué »."}
          actif={avis}
          basculer={setAvis}
        />
      )}
      {connue && !!d.entete && (
        <Segment
          options={[
            ["neufs", "Ce qui a changé"],
            ["tout", "Tout"],
          ]}
          valeur={portee}
          choisir={setPortee}
        />
      )}
      <div className="chips a-envoyer">
        <Bouton disabled={!faits.n} onClick={() => void donner(faits)}>
          {tr(envies ? "Déjà faits" : "Le fichier")} · {faits.n}
        </Bouton>
        {envies && (
          <Bouton disabled={!envies.n} onClick={() => void donner(envies)}>
            {tr("Ceux qui attendent")} · {envies.n}
          </Bouton>
        )}
        {d.page && (
          <LienExterne className="btn" vers={d.page}>
            {tr("Page d'import")}
          </LienExterne>
        )}
      </div>
      {sansNumero > 0 && (
        <p>
          <small>
            {frEn(
              `${sansNumero} sans numéro reste${sansNumero > 1 ? "nt" : ""} ici.`,
              `${sansNumero} without a number stay${sansNumero > 1 ? "" : "s"} here.`,
            )}
          </small>
        </p>
      )}
      <Message>{fait && tr("C'est noté : la prochaine fois, seul ce qui a changé te sera proposé.")}</Message>
    </>
  );
}
