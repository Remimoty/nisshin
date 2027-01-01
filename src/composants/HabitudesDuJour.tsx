import type { CSSProperties } from "react";
import { couleurDHabitude } from "../outils/couleurs";
import { faite, faitesCetteSemaine, habitudesDe, noter, quantite } from "../outils/habitudes";
import { useJournal, type Habitude, type Journal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { allerVoir, HABITUDES, useNavigation } from "../outils/navigation";
import { Bouton, Icone, teinte } from "./Base";
import { PastilleDeDecouverte } from "./PastilleDeDecouverte";
import { PhotoDuJour } from "./PhotoDuJour";
import { Picto } from "./Picto";
import { usePlaces } from "./places";
import { QueteDuJour } from "./QueteDuJour";

/** Part de l'objectif du jour, de 0 à 1. */
const part = (h: Habitude, q: number) => Math.min(1, q / (h.but ?? 1));
/** Un appui de plus ; une fois l'objectif atteint, un appui efface. */
const suivant = (h: Habitude, q: number) => (part(h, q) >= 1 ? 0 : h.but ? q + (h.pas ?? 1) : 1);

const dire = (n: number) => n.toLocaleString(langue());

/** « 1,5 / 2 L » ou « 3 sur 5 cette semaine ». On ne dit jamais ce qui manque. */
function ouEnEst(j: Journal, h: Habitude, jour: string) {
  const n = faitesCetteSemaine(j, h, jour),
    semaine =
      n >= h.fois ? tr("Semaine tenue") : frEn(`${n} sur ${h.fois} cette semaine`, `${n} of ${h.fois} this week`);
  return h.but ? `${dire(quantite(j, h, jour))} / ${dire(h.but)} ${tr(h.unite ?? "")} · ${semaine}` : semaine;
}

/** Le rond d'une habitude : son contour se remplit avec ce qui est fait. */
function Rond({ habitude: h, jour }: { habitude: Habitude; jour: string }) {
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
  <button type="button" className="titre-lien" onClick={() => allerVoir(HABITUDES)}>
    <h3>{tr("Habitudes")}</h3>
    <Icone nom="Avancer" />
  </button>
);

/** Tout est fait : le panneau tient en une ligne, et se rouvre d'un toucher pour corriger. */
function useReplie(jour: string, court = false) {
  const j = useJournal(),
    [rouvert, setRouvert] = useGarde("habitudes rouvertes", ""),
    miennes = habitudesDe(j, jour),
    finies = miennes.length > 0 && miennes.every(h => faite(j, h, jour));
  return {
    replie: (finies || court) && rouvert != jour,
    finies,
    /** Combien sont faites, sur combien. */
    compte: [miennes.filter(h => faite(j, h, jour)).length, miennes.length],
    basculer: () => setRouvert(rouvert == jour ? "" : jour),
  };
}
/** Ce qui est fait se range ici, en petit : l'ampoule, la quête et la photo. Le reste attend en grand, dans CasesDuJour. */
function Ranges() {
  const { jour } = useNavigation(),
    { photo, quete, idee } = usePlaces();
  return (
    <>
      {idee == "coin" && <PastilleDeDecouverte />}
      {quete == "coin" && <QueteDuJour />}
      {photo == "coin" && <PhotoDuJour key={jour} jour={jour} />}
    </>
  );
}
/** Sans habitudes à montrer, il ne reste qu'eux. */
export function SansHabitudes() {
  const { photo, quete, idee } = usePlaces();
  if (![photo, quete, idee].includes("coin")) return null;
  return (
    <div className="tete-du-jour">
      <span />
      <Ranges />
    </div>
  );
}
const ToutFait = ({ rouvrir, reste }: { rouvrir: () => void; reste?: string }) => (
  <div className="tete-du-jour">
    <Bouton classe="g panel tout-fait" style={teinte("#2a9d8f")} aria-expanded={false} onClick={rouvrir}>
      <span>{tr("Habitudes")}</span>
      <small>{reste ?? tr("tout est fait")}</small>
      <Icone nom={reste ? "Avancer" : "Terminer"} />
    </Bouton>
    <Ranges />
  </div>
);
/** En haut à droite du panneau ouvert : ce qui est rangé, et de quoi replier. */
const Coin = ({ replier }: { replier?: () => void }) => (
  <span className="coin">
    {replier && (
      <Bouton classe="chip" onClick={replier}>
        {tr("Replier")}
      </Bouton>
    )}
    <Ranges />
  </span>
);

const amener = (e: HTMLElement | null) => e?.scrollIntoView({ block: "nearest", inline: "center" });
/** L'habitude dont parle la question « on garde ? » : elle s'éclaire. */
const useVisee = () => usePlaces().question?.vise?.habitude;

/** Une ligne de ronds, au-dessus des tuiles : un appui suffit. « court » : repliée d'avance, les jours de travail. */
export function BandeDHabitudes({ court }: { court?: boolean }) {
  const j = useJournal(),
    { jour } = useNavigation(),
    { replie, finies, compte, basculer } = useReplie(jour, court),
    vise = useVisee();
  if (court && !compte[1]) return <SansHabitudes />;
  if (replie)
    return <ToutFait rouvrir={basculer} reste={finies ? undefined : frEn(compte.join(" sur "), compte.join(" of "))} />;
  return (
    <div className="g panel mes-habitudes bande" style={teinte("#2a9d8f")}>
      <Titre />
      <Coin replier={finies || court ? basculer : undefined} />
      <div>
        {habitudesDe(j, jour).map(h => (
          <div
            key={h.id}
            className={vise == h.id ? "vise" : undefined}
            // Au bout du rang, elle s'éclairerait hors de l'écran.
            ref={vise == h.id ? amener : undefined}
            style={teinte(couleurDHabitude(j, h))}
          >
            <Rond habitude={h} jour={jour} />
            <small>{h.nom}</small>
          </div>
        ))}
        <div>
          <Bouton classe="rond-habitude" aria-label={tr("Nouvelle habitude")} onClick={() => allerVoir(HABITUDES)}>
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
  const j = useJournal(),
    vise = useVisee();
  return habitudesDe(j, jour).map(h => (
    <div
      key={h.id}
      className={"habitude" + (faite(j, h, jour) ? " on" : "") + (vise == h.id ? " vise" : "")}
      style={teinte(couleurDHabitude(j, h))}
    >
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
    { jour } = useNavigation(),
    { replie, finies, basculer } = useReplie(jour);
  if (replie) return <ToutFait rouvrir={basculer} />;
  return (
    <div className="g panel mes-habitudes" style={teinte("#2a9d8f")}>
      <Titre />
      <Coin replier={finies ? basculer : undefined} />
      {habitudesDe(j, jour).length ? (
        <ListeDHabitudes jour={jour} />
      ) : (
        <Bouton classe="chip" onClick={() => allerVoir(HABITUDES)}>
          {tr("Choisir ma première habitude")}
        </Bouton>
      )}
    </div>
  );
}
