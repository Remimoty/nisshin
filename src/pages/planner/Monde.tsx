import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useZoom } from "../../animations/zoom";
import { Bouton, Message, teinte } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { aujourdhui } from "../../outils/dates";
import { useJournal } from "../../outils/journal";
import { anglais, frEn, tr } from "../../outils/langue";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

/** Numéro, nom français, nom anglais, tracé ; et le centre d'un pays trop petit pour être touché. */
type Pays = [string, string, string, string, [number, number]?];
let carte: Pays[] | null = null;

const LARGEUR = 360,
  HAUTEUR = 190,
  PLUS_PRES = 14,
  /** Le premier appui sur « + » amène l'Europe au milieu : le point du dessin qui, lui, ne bouge pas. */
  EUROPE = { x: 14, y: -117 },
  REVE = "#3fa9c9",
  VISITE = "#ee5a3f",
  nomDe = (p: Pays) => p[anglais() ? 2 : 1],
  sansAccents = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Les pays rêvés et visités. Toucher un pays : j'en rêve, puis visité, puis rien. */
export function Monde() {
  const j = useJournal(),
    marques = j.plan?.pays ?? {},
    [pays, setPays] = useState(carte),
    [echec, setEchec] = useState(false),
    [cherche, setCherche] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (!carte)
      void fetch("monde/pays.json")
        .then(r => r.json())
        .then(lue => setPays((carte = lue)))
        .catch(() => setEchec(true));
  }, []);
  const basculer = (cle: string) => {
    const suivant = { "": "r", r: "v", v: "" }[marques[cle] ?? ""],
      p = pays!.find(p => p[0] == cle)!;
    planifier(p => {
      const siens = (p.pays ??= {});
      if (suivant) siens[cle] = suivant;
      else delete siens[cle];
    });
    setMessage(`${nomDe(p)} : ${tr(suivant == "r" ? "j'en rêve" : suivant ? "visité" : "enlevé")}`);
  };
  const parMarque = (marque: string) =>
      (pays ?? []).filter(p => marques[p[0]] == marque).sort((a, b) => nomDe(a).localeCompare(nomDe(b))),
    mot = sansAccents(cherche.trim()),
    trouves = mot.length > 1 ? (pays ?? []).filter(p => sansAccents(nomDe(p)).includes(mot)).slice(0, 8) : [],
    prochain = (j.voyages ?? []).filter(v => v.du > aujourdhui()).sort((a, b) => (a.du < b.du ? -1 : 1))[0];
  const puces = (liste: Pays[]) => (
    <div className="chips">
      {liste.map(p => (
        <Bouton
          key={p[0]}
          classe="chip"
          actif={!!marques[p[0]]}
          style={teinte(marques[p[0]] == "v" ? VISITE : REVE)}
          onClick={() => basculer(p[0])}
        >
          {nomDe(p)}
        </Bouton>
      ))}
    </div>
  );
  return (
    <>
      <EnTeteDePartie titre="Carte du monde" />
      <div className="g panel monde">
        <div className="chiffres">
          <div>
            <b>{parMarque("v").length}</b>
            <small>{tr("visités")}</small>
          </div>
          <div>
            <b>{parMarque("r").length}</b>
            <small>{tr("rêvés")}</small>
          </div>
          {prochain && (
            <div>
              <b>{prochain.nom}</b>
              <small>{dansCombien(prochain.du)}</small>
            </div>
          )}
        </div>
        {pays ? <Carte pays={pays} marques={marques} toucher={basculer} /> : <div className="cadre-du-monde" />}
        {echec ? (
          <p>{tr("La carte n'a pas pu s'ouvrir.")}</p>
        ) : (
          <Message>
            {/* Seulement une fois la carte là : l'essai Android s'y fie. */}
            {pays && <small>{message || tr("Touche un pays : j'en rêve, puis visité.")}</small>}
          </Message>
        )}
      </div>
      <div className="g panel">
        <Saisie
          valeur={cherche}
          saisir={setCherche}
          placeholder={tr("Chercher un pays")}
          aria-label={tr("Chercher un pays")}
        />
        {puces(trouves)}
        {(["r", "v"] as const).map(
          marque =>
            parMarque(marque).length > 0 && (
              <div key={marque}>
                <span className="lab">{tr(marque == "r" ? "J'en rêve" : "Visités")}</span>
                {puces(parMarque(marque))}
              </div>
            ),
        )}
      </div>
    </>
  );
}

function dansCombien(du: string) {
  const jours = Math.round((Date.parse(du) - Date.parse(aujourdhui())) / 86_400_000);
  if (jours < 60) return frEn(`dans ${jours} jour${jours > 1 ? "s" : ""}`, `in ${jours} day${jours > 1 ? "s" : ""}`);
  const mois = Math.round(jours / 30.44);
  return frEn(`dans ${mois} mois`, `in ${mois} months`);
}

function Carte({
  pays,
  marques,
  toucher,
}: {
  pays: Pays[];
  marques: Record<string, string>;
  toucher: (cle: string) => void;
}) {
  const dessin = useRef<SVGSVGElement>(null),
    { vue, zoomer, aBouge, gestes } = useZoom(dessin, LARGEUR / 2, HAUTEUR / 2, {
      cle: "vue du monde",
      plusPres: PLUS_PRES,
    }),
    { echelle, x, y } = vue,
    // Les petits pays gardent la même taille à l'écran, jusqu'à se fondre dans leur vrai contour.
    rayon = Math.max(0.35, 2.4 / echelle);
  return (
    <div className="cadre-du-monde">
      <svg
        ref={dessin}
        viewBox={`${-LARGEUR / 2} ${-HAUTEUR / 2} ${LARGEUR} ${HAUTEUR}`}
        role="img"
        aria-label={tr("Carte du monde")}
        // Entière, un doigt fait défiler la page ; agrandie, il déplace la carte.
        style={{ touchAction: echelle > 1 ? "none" : "pan-y" }}
        {...gestes}
        onClick={e => {
          const cle = (e.target as Element).getAttribute("data-pays");
          if (cle && !aBouge.current) toucher(cle);
        }}
      >
        <g transform={`translate(${x} ${y}) scale(${echelle}) translate(${-LARGEUR / 2} ${-HAUTEUR / 2})`}>
          <Contours pays={pays} marques={marques} />
          {pays.map(
            ([cle, , , , centre]) =>
              centre && (
                <circle key={cle} cx={centre[0]} cy={centre[1]} r={rayon} data-pays={cle} data-marque={marques[cle]} />
              ),
          )}
        </g>
      </svg>
      <div className="zoom-du-monde">
        <Bouton
          aria-label={tr("Agrandir")}
          disabled={echelle >= PLUS_PRES}
          onClick={() => zoomer(1.8, echelle > 1 ? undefined : EUROPE)}
        >
          +
        </Bouton>
        <Bouton aria-label={tr("Réduire")} disabled={echelle <= 1} onClick={() => zoomer(1 / 1.8)}>
          −
        </Bouton>
      </div>
    </div>
  );
}

/** Plus de deux cents tracés : ils ne se redessinent pas quand seule la vue bouge. */
const Contours = memo(function Contours({ pays, marques }: { pays: Pays[]; marques: Record<string, string> }) {
  return useMemo(
    () => pays.map(([cle, , , trace]) => <path key={cle} d={trace} data-pays={cle} data-marque={marques[cle]} />),
    [pays, marques],
  );
});
