import type { CSSProperties } from "react";
import { couleurDHabitude } from "../outils/couleurs";
import { faite, faitesCetteSemaine, habitudesDe, noter, quantite } from "../outils/habitudes";
import { useJournal, type Habitude, type Journal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { HABITUDES, ouvrir, useNavigation } from "../outils/navigation";
import { Bouton, Icone, teinte } from "./Base";
import { Picto } from "./Picto";

/** Part de l'objectif du jour, de 0 à 1. */
const part = (h: Habitude, q: number) => Math.min(1, q / (h.but ?? 1));
/** Un appui de plus ; une fois l'objectif atteint, un appui efface. */
const suivant = (h: Habitude, q: number) => (part(h, q) >= 1 ? 0 : h.but ? q + (h.pas ?? 1) : 1);

const dire = (n: number) => n.toLocaleString(langue());

/** « 1,5 / 2 L » ou « 3 sur 5 cette semaine ». On ne dit jamais ce qui manque. */
export function ouEnEst(j: Journal, h: Habitude, jour: string) {
  const n = faitesCetteSemaine(j, h, jour),
    semaine =
      n >= h.fois ? tr("Semaine tenue") : frEn(`${n} sur ${h.fois} cette semaine`, `${n} of ${h.fois} this week`);
  return h.but ? `${dire(quantite(j, h, jour))} / ${dire(h.but)} ${tr(h.unite ?? "")} · ${semaine}` : semaine;
}

/** Le rond d'une habitude : son contour se remplit avec ce qui est fait. */
export function Rond({ habitude: h, jour }: { habitude: Habitude; jour: string }) {
  const j = useJournal(),
    q = quantite(j, h, jour),
    fait = faite(j, h, jour);
  return (
    <button
      type="button"
      className={"rond-habitude" + (fait ? " on" : "")}
      aria-pressed={fait}
      aria-label={h.nom + (h.but ? ` : ${dire(q)} / ${dire(h.but)} ${tr(h.unite ?? "")}` : "")}
      style={{ "--part": part(h, q) } as CSSProperties}
      onClick={() => noter(h, jour, suivant(h, q))}
    >
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" />
        <circle cx="30" cy="30" r="27" className="plein" pathLength={1} />
      </svg>
      <Picto nom={h.ico} />
    </button>
  );
}

const Titre = () => (
  <button type="button" className="titre-lien" onClick={() => ouvrir(HABITUDES)}>
    <h3>{tr("Habitudes")}</h3>
    <Icone nom="Avancer" />
  </button>
);

/** Une ligne de ronds, au-dessus des tuiles : un appui suffit. */
export function BandeDHabitudes() {
  const j = useJournal(),
    { jour } = useNavigation();
  return (
    <div className="g panel bande" style={teinte("#2a9d8f")}>
      <Titre />
      <div>
        {habitudesDe(j, jour).map(h => (
          <div key={h.id} style={teinte(couleurDHabitude(j, h))}>
            <Rond habitude={h} jour={jour} />
            <small>{h.nom}</small>
          </div>
        ))}
        <div>
          <Bouton classe="rond-habitude" aria-label={tr("Nouvelle habitude")} onClick={() => ouvrir(HABITUDES)}>
            +
          </Bouton>
          <small>{tr("Ajouter")}</small>
        </div>
      </div>
    </div>
  );
}

/** Les mêmes en lignes, avec la semaine. */
export function ListeDHabitudes({ jour, regler }: { jour: string; regler?: (h: Habitude) => void }) {
  const j = useJournal();
  return habitudesDe(j, jour).map(h => (
    <div key={h.id} className={"habitude" + (faite(j, h, jour) ? " on" : "")} style={teinte(couleurDHabitude(j, h))}>
      <Rond habitude={h} jour={jour} />
      <button type="button" disabled={!regler} onClick={() => regler?.(h)}>
        {h.nom}
        <small>{ouEnEst(j, h, jour)}</small>
      </button>
      {!!h.but && quantite(j, h, jour) > 0 && (
        <Bouton
          classe="chip"
          aria-label={tr("Enlever un peu")}
          onClick={() => noter(h, jour, quantite(j, h, jour) - (h.pas ?? 1))}
        >
          −
        </Bouton>
      )}
    </div>
  ));
}

export function HabitudesDuJour() {
  const j = useJournal(),
    { jour } = useNavigation();
  return (
    <div className="g panel" style={teinte("#2a9d8f")}>
      <Titre />
      {habitudesDe(j, jour).length ? (
        <ListeDHabitudes jour={jour} />
      ) : (
        <Bouton classe="chip" onClick={() => ouvrir(HABITUDES)}>
          {tr("Choisir ma première habitude")}
        </Bouton>
      )}
    </div>
  );
}
