import type { CSSProperties, ReactNode } from "react";
import { teinte } from "../../composants/Base";
import { useCurseur } from "../../composants/Curseur";
import { Picto } from "../../composants/Picto";
import { tr } from "../../outils/langue";
import { enEuros } from "./Budget";

interface Proprietes {
  nom: string;
  valeur: number;
  max: number;
  pas?: number;
  /** En dessous, le rond ne descend pas : c'est noté ligne par ligne. */
  plancher?: number;
  /** null : le doigt est parti. */
  bouger: (n: number | null) => void;
  valider: (n: number) => void;
  children?: ReactNode;
}

/** Un curseur d'argent : seul le rond se saisit, pour qu'un doigt qui descend la page ne change aucun montant. */
export function CurseurRond({ nom, valeur, max, pas = 5, plancher = 0, bouger, valider, children }: Proprietes) {
  const depart = Math.min(max, Math.round(valeur / pas) * pas),
    auMoins = (n: number) => Math.max(plancher, n),
    { affichee, prise } = useCurseur({
      valeur: depart,
      // Revenu où il était : on montre à nouveau le montant exact.
      bouger: n => bouger(n == depart ? null : auMoins(n)),
      valider: n => {
        bouger(null);
        // Toucher sans bouger n'arrondit pas 32,50 à 35.
        if (n != depart) valider(auMoins(n));
      },
    }),
    place = Math.max(Math.min(plancher, max), affichee!);
  return (
    <div className="curseur-rond" style={{ "--fill": place / max } as CSSProperties}>
      <div>{children ?? <i style={{ width: "calc(var(--fill) * 100%)" }} />}</div>
      <input {...prise} type="range" min={0} max={max} step={pas} value={place} aria-label={nom} />
    </div>
  );
}

/** Une enveloppe : ce qu'on y a pris, ou ce qu'on y met. L'échelle ne bouge pas tant que le doigt est posé. */
export function CurseurDEnveloppe(x: {
  nom: string;
  titre: string;
  ico: string;
  couleur: string;
  max: number;
  pris: number;
  precis: number;
  mode: "rep" | "dep";
  vivre: number;
  /** Ce qu'il faut montrer : la valeur gardée, ou celle sous le doigt. */
  valeur: number;
  bouger: (n: number | null) => void;
  valider: (n: number) => void;
}) {
  const depense = x.mode == "dep",
    dizaine = (n: number) => Math.ceil(n / 10) * 10,
    echelle = dizaine(depense ? Math.max(60, x.max * 1.4, x.pris * 1.25) : Math.max(400, x.vivre * 0.6, x.max * 1.25)),
    sur = (n: number) => Math.min(100, (n / echelle) * 100) + "%",
    trop = depense && x.max > 0 && x.valeur > x.max,
    entier = depense ? x.max : x.vivre;
  return (
    <div className={trop ? "trop" : ""} style={teinte(x.couleur)}>
      <span>
        <Picto nom={x.ico} />
        <span>{x.titre}</span>
        <b>{enEuros(x.valeur)}</b>
        <em>{entier > 0 && Math.round((x.valeur / entier) * 100) + " %"}</em>
      </span>
      <CurseurRond
        nom={tr(depense ? "Dépensé" : "Objectif") + " : " + x.titre}
        valeur={depense ? x.pris : x.max}
        max={echelle}
        plancher={depense ? x.precis : 0}
        bouger={x.bouger}
        valider={x.valider}
      >
        <i style={{ width: sur(trop ? x.max : x.valeur) }} />
        {trop && <u style={{ left: sur(x.max), right: `calc(100% - ${sur(x.valeur)})` }} />}
        {depense && x.max > 0 && <s style={{ left: sur(x.max) }} />}
      </CurseurRond>
      {depense && x.max > 0 && (
        <small className="bouts">
          <span className={trop ? "de-trop" : ""}>
            {trop
              ? enEuros(x.valeur - x.max) + " " + tr("de trop")
              : tr("reste ") + enEuros(Math.round((x.max - x.valeur) * 100) / 100)}
          </span>
          <span>{tr("objectif ") + enEuros(x.max)}</span>
        </small>
      )}
    </div>
  );
}
