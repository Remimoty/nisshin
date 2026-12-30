import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { tr } from "../outils/langue";
import { Picto } from "./Picto";

/** La découverte, face cachée. Un jour ordinaire on la retourne ; une grande occasion, on la gratte. */
export function CarteADecouvrir({
  occasion,
  montrer,
  children,
}: {
  occasion: string | null;
  /** Appelé une fois la carte découverte. */
  montrer: () => void;
  children: ReactNode;
}) {
  const [retournee, setRetournee] = useState(false);
  if (occasion)
    return (
      <>
        <small>{tr(occasion)}</small>
        <div className="carte-du-jour retournee">
          <div className="face">{children}</div>
          <AGratter finir={montrer} />
        </div>
      </>
    );
  return (
    <button
      type="button"
      className={"carte-du-jour" + (retournee ? " retournee" : "")}
      aria-label={retournee ? undefined : tr("Retourner la carte")}
      onClick={() => {
        setRetournee(true);
        montrer();
      }}
    >
      <span className="dos" aria-hidden={retournee}>
        <Picto nom="idee" />
        <span>{tr("Touche pour la retourner")}</span>
      </span>
      <span className="face" aria-hidden={!retournee}>
        {children}
      </span>
    </button>
  );
}

/** Une feuille dorée à gratter du doigt. À moitié enlevée, le reste s'efface. */
function AGratter({ finir }: { finir: () => void }) {
  const feuille = useRef<HTMLCanvasElement>(null),
    doigt = useRef<[number, number] | null>(null),
    [finie, setFinie] = useState(false);
  useEffect(() => {
    const c = feuille.current!,
      k = devicePixelRatio || 1,
      largeur = (c.width = c.clientWidth * k),
      hauteur = (c.height = c.clientHeight * k),
      x = c.getContext("2d", { willReadFrequently: true })!,
      or = x.createLinearGradient(0, 0, largeur, hauteur);
    or.addColorStop(0, "#b9852f");
    or.addColorStop(0.5, "#f2c46d");
    or.addColorStop(1, "#a8641f");
    x.fillStyle = or;
    x.fillRect(0, 0, largeur, hauteur);
    x.fillStyle = "#ffffff1c";
    for (let i = 0; i < 900; i++) x.fillRect((i * 7919) % largeur, (i * 104729) % hauteur, 2 * k, 2 * k);
    x.fillStyle = "#3b2410";
    x.font = `400 ${17 * k}px ${getComputedStyle(c).fontFamily}`;
    x.textAlign = "center";
    x.fillText(tr("Gratte pour découvrir"), largeur / 2, hauteur / 2 + 6 * k);
    x.globalCompositeOperation = "destination-out";
    x.lineWidth = 46 * k;
    x.lineCap = x.lineJoin = "round";
  }, []);
  const place = (e: PointerEvent): [number, number] => {
    const c = feuille.current!,
      cadre = c.getBoundingClientRect(),
      k = c.width / cadre.width;
    return [(e.clientX - cadre.x) * k, (e.clientY - cadre.y) * k];
  };
  const gratter = (e: PointerEvent) => {
    if (!doigt.current) return;
    const x = feuille.current!.getContext("2d")!,
      ici = place(e);
    x.beginPath();
    x.moveTo(...doigt.current);
    x.lineTo(...ici);
    x.stroke();
    doigt.current = ici;
  };
  const lever = () => {
    if (!doigt.current) return;
    doigt.current = null;
    const c = feuille.current!,
      points = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let enleves = 0,
      vus = 0;
    for (let i = 3; i < points.length; i += 160) {
      vus++;
      if (points[i] < 40) enleves++;
    }
    if (enleves / vus < 0.45) return;
    setFinie(true);
    finir();
  };
  return (
    <canvas
      ref={feuille}
      className={finie ? "grattee" : ""}
      role="button"
      tabIndex={finie ? -1 : 0}
      aria-label={tr("Gratte pour découvrir")}
      // Au clavier ou avec un lecteur d'écran, un appui suffit.
      onKeyDown={e => {
        if (e.key != "Enter" && e.key != " ") return;
        setFinie(true);
        finir();
      }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        doigt.current = place(e);
        gratter(e);
      }}
      onPointerMove={gratter}
      onPointerUp={lever}
      onPointerCancel={lever}
    />
  );
}
