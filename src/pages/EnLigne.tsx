import { useEffect, useState } from "react";
import { Bouton, teinte } from "../composants/Base";
import { Dessin } from "../composants/Picto";
import { activerLesAffiches, apprendre, useAffiches } from "../outils/affiches";
import { aujourdhui } from "../outils/dates";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Affiche } from "./Etagere";
import { aFaire, FAITE } from "./Fiches";

/** Le temps de finir son mot : une demande par lettre serait du gaspillage. */
const ATTENTE = 550,
  LETTRES = 2;

type Etat = "cherche" | "trouve" | "rate";

/** Sous la recherche : ce qui existe ailleurs que dans ma bibliothèque, à ranger dans vu ou à voir. */
export function EnLigne({ type, nom, voulu }: { type: string; nom: string; voulu: string }) {
  const { lib = [] } = useJournal(),
    { actives } = useAffiches(),
    [etat, setEtat] = useState<Etat>("cherche"),
    [trouvees, setTrouvees] = useState<Proposition[]>([]),
    assez = voulu.length >= LETTRES;
  useEffect(() => {
    if (!actives || !assez) return;
    let perime = false;
    setEtat("cherche");
    const minuterie = setTimeout(async () => {
      try {
        const liste = await proposer(type, voulu);
        // Une réponse lente ne remplace pas celle d'un mot tapé depuis.
        if (perime) return;
        setTrouvees(liste);
        setEtat("trouve");
      } catch {
        if (!perime) setEtat("rate");
      }
    }, ATTENTE);
    return () => {
      perime = true;
      clearTimeout(minuterie);
    };
  }, [type, voulu, actives, assez]);

  /** Déjà dans la bibliothèque, sous ce titre ou celui d'origine, à une année près. */
  const dejaLa = (p: Proposition) =>
    lib.find(
      o =>
        o.type == type &&
        ((!!p.ref && o.ref == p.ref) ||
          ([p.titre, p.origine].some(t => t && simplifier(t).trim() == simplifier(o.title).trim()) &&
            (!o.an || !p.an || Math.abs(+o.an - +p.an) < 2) &&
            (!o.par || !p.par[0] || simplifier(o.par) == simplifier(p.par[0])))),
    );
  const ajouter = (p: Proposition, status: string) => {
    const oeuvre: Oeuvre = {
      ...{ type, title: p.titre, status, log: {}, le: aujourdhui() },
      ...(p.an && { an: p.an }),
      ...(p.par[0] && { par: p.par[0] }),
      ...(p.ref && { ref: p.ref }),
    };
    apprendre(oeuvre, p);
    modifier(j => void (j.lib ??= []).unshift(oeuvre));
  };
  if (!assez) return null;
  return (
    <div className="g panel" style={teinte("#3fa9c9", { marginTop: 12 })}>
      <h3>
        {tr("À ajouter")} · {tr(nom)}
      </h3>
      {!actives ? (
        <>
          <p>{tr("Chercher dans de grandes bibliothèques en ligne ? Seul ce que tu tapes ici leur est envoyé.")}</p>
          <Bouton onClick={() => activerLesAffiches(true)}>{tr("Chercher en ligne")}</Bouton>
        </>
      ) : etat == "cherche" ? (
        <small role="status">{tr("Je cherche…")}</small>
      ) : etat == "rate" ? (
        <small role="status">{tr("La recherche en ligne ne répond pas. « Ajouter » marche toujours.")}</small>
      ) : (
        !trouvees.length && <small role="status">{tr("Rien trouvé en ligne. « Ajouter » marche toujours.")}</small>
      )}
      {actives &&
        etat != "rate" &&
        trouvees.map((p, i) => {
          const la = dejaLa(p);
          return (
            <div key={i} className={"vu proposition" + (etat == "cherche" ? " ancienne" : "")}>
              <Affiche image={p.img} titre={p.titre} carree={type == "Album"} />
              <span>
                {p.titre}
                <small>{[p.an, p.par[0]].filter(Boolean).join(" · ")}</small>
              </span>
              {la ? (
                <small>
                  {tr(la.status == A_VOIR ? aFaire(type) : la.status == "En cours" ? "En cours" : FAITE[type])}
                </small>
              ) : (
                <>
                  <Dessin nom={tr(FAITE[type]) + " : " + p.titre} picto="vu" onClick={() => ajouter(p, "Terminé")} />
                  <Dessin nom={tr(aFaire(type)) + " : " + p.titre} picto="envie" onClick={() => ajouter(p, A_VOIR)} />
                </>
              )}
            </div>
          );
        })}
    </div>
  );
}
