import { useEffect, useRef, useState } from "react";
import { useZoom } from "../../animations/zoom";
import { Bouton, Choix, Message, teinte } from "../../composants/Base";
import { useJournal } from "../../outils/journal";
import { anglais, tr } from "../../outils/langue";
import { nomDuPays, suivisDe, type Pays } from "../../outils/pays";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

/** Code, nom français, nom anglais, tracé ; "" pour un morceau trop loin de la carte. */
type Region = [string, string, string, string];
/** Nom français, nom anglais, place ; 1 pour la capitale. */
type Ville = [string, string, number, number, 1?];
interface Detail {
  r: Region[];
  v: Ville[];
}
const LARGEUR = 360,
  HAUTEUR = 320,
  PLUS_PRES = 8,
  REVE = "#3fa9c9",
  VISITE = "#ee5a3f";

/** Un pays en grand : ses régions à cocher, et ses villes. */
export function UnPays({ pays, retour }: { pays: Pays; retour: () => void }) {
  const [cle] = pays,
    { pays: marques = {}, regions = {} } = useJournal().plan ?? {},
    [detail, setDetail] = useState<Detail | null>(null),
    [echec, setEchec] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    let parti = false;
    void fetch(`monde/regions/${cle}.json`)
      .then(r => r.json())
      .then(lu => parti || setDetail(lu))
      // Les tout petits pays n'ont pas de régions.
      .catch(() => parti || setEchec(true));
    scrollTo(0, 0);
    return () => void (parti = true);
  }, [cle]);
  const marquer = (marque: string) =>
    planifier(p => {
      const siens = (p.pays ??= {});
      if (marque) siens[cle] = marque;
      else delete siens[cle];
      // Un pays dont on rêve se lit aussi dans « Mes pays ».
      if (marque == "r" && !suivisDe(p).includes(cle)) p.suivis = [...suivisDe(p), cle];
    });
  const nomDe = (r: Region) => r[anglais() ? 2 : 1],
    marqueDe = (r: Region) => regions[cle + "-" + r[0]];
  /** Toucher une région : j'en rêve, puis visitée, puis rien. */
  const basculer = (r: Region) => {
    const suivante = { "": "r", r: "v", v: "" }[marqueDe(r) ?? ""]!;
    planifier(p => {
      const siennes = (p.regions ??= {});
      if (suivante) siennes[cle + "-" + r[0]] = suivante;
      else delete siennes[cle + "-" + r[0]];
      // Avoir vu une région, c'est être allé dans le pays.
      if (suivante == "v") (p.pays ??= {})[cle] = "v";
    });
    setMessage(`${nomDe(r)} : ${tr(suivante == "r" ? "j'en rêve" : suivante ? "visitée" : "enlevée")}`);
  };
  const liste = (detail?.r ?? []).toSorted((a, b) => nomDe(a).localeCompare(nomDe(b)));
  return (
    <>
      <EnTeteDePartie titre="Mes voyages" retour={retour} />
      <div className="g panel monde un-pays">
        <h3>{nomDuPays(pays)}</h3>
        <Choix
          options={[
            ["r", tr("J'en rêve")],
            ["v", tr("Visité")],
          ]}
          valeur={marques[cle]}
          choisir={m => marquer(marques[cle] == m ? "" : m)}
          couleur={marques[cle] == "v" ? VISITE : REVE}
        />
        {detail ? (
          <Dessin key={cle} detail={detail} marqueDe={marqueDe} toucher={basculer} />
        ) : (
          !echec && <div className="cadre-du-pays" />
        )}
        {echec ? (
          <p>{tr("Pas de régions détaillées pour ce pays.")}</p>
        ) : (
          <Message>
            <small>{message || tr("Touche une région : j'en rêve, puis visitée.")}</small>
          </Message>
        )}
      </div>
      {liste.length > 0 && (
        <div className="g panel">
          <span className="lab">{tr("Régions")}</span>
          <div className="chips">
            {liste.map(r => (
              <Bouton
                key={r[0]}
                classe="chip"
                actif={!!marqueDe(r)}
                style={teinte(marqueDe(r) == "v" ? VISITE : REVE)}
                onClick={() => basculer(r)}
              >
                {nomDe(r)}
              </Bouton>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Dessin({
  detail,
  marqueDe,
  toucher,
}: {
  detail: Detail;
  marqueDe: (r: Region) => string | undefined;
  toucher: (r: Region) => void;
}) {
  const dessin = useRef<SVGSVGElement>(null),
    { vue, zoomer, aBouge, gestes } = useZoom(dessin, LARGEUR / 2, HAUTEUR / 2, {
      cle: "vue du pays",
      plusPres: PLUS_PRES,
    }),
    { echelle, x, y } = vue;
  // Chaque pays s'ouvre en entier.
  useEffect(() => zoomer(0.01), []);
  return (
    <div className="cadre-du-monde cadre-du-pays">
      <svg
        ref={dessin}
        viewBox={`${-LARGEUR / 2} ${-HAUTEUR / 2} ${LARGEUR} ${HAUTEUR}`}
        role="img"
        aria-label={tr("Régions")}
        style={{ touchAction: echelle > 1 ? "none" : "pan-y" }}
        {...gestes}
        onClick={e => {
          const code = (e.target as Element).getAttribute("data-region"),
            r = detail.r.find(r => r[0] == code);
          if (r && !aBouge.current) toucher(r);
        }}
      >
        <g transform={`translate(${x} ${y}) scale(${echelle}) translate(${-LARGEUR / 2} ${-HAUTEUR / 2})`}>
          {detail.r.map(r => r[3] && <path key={r[0]} d={r[3]} data-region={r[0]} data-marque={marqueDe(r)} />)}
          {/* Les villes gardent leur taille à l'écran, et laissent passer le doigt. */}
          {detail.v.map(([fr, en, vx, vy, capitale]) => (
            <g key={fr + vx} className="ville" transform={`translate(${vx} ${vy}) scale(${1 / echelle})`}>
              <circle r={capitale ? 3.2 : 2} />
              <text x={vx > LARGEUR - 70 ? -5 : 5} y="3.5" textAnchor={vx > LARGEUR - 70 ? "end" : "start"}>
                {anglais() ? en : fr}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <div className="zoom-du-monde">
        <Bouton aria-label={tr("Agrandir")} disabled={echelle >= PLUS_PRES} onClick={() => zoomer(1.8)}>
          +
        </Bouton>
        <Bouton aria-label={tr("Réduire")} disabled={echelle <= 1} onClick={() => zoomer(1 / 1.8)}>
          −
        </Bouton>
      </div>
    </div>
  );
}
