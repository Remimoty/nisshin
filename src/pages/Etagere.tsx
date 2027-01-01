import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Coche } from "../composants/BarreDeChoix";
import { afficheDe, detailsDe, useAffiches } from "../outils/affiches";
import { dateEnBref } from "../outils/bibliotheque";
import type { Oeuvre } from "../outils/journal";
import { langue, tr } from "../outils/langue";

/* Des œuvres côte à côte, en liste ou en grille d'affiches. Un appui ouvre la fiche, un appui long les actions rapides. */

export interface Rangee {
  oeuvre: Oeuvre;
  /** Sa place dans la bibliothèque. */
  place: number;
}
export interface Gestes {
  ouvrir: (place: number) => void;
  tenir: (place: number) => void;
}

export function Etagere({
  rangees,
  colonnes,
  ouvrir,
  tenir,
  legende = () => [],
  nue,
  sansNom,
  sansAn,
  choisis,
}: Gestes & {
  rangees: Rangee[];
  /** Nombre d'affiches par ligne ; sans lui, une liste. */
  colonnes?: number;
  /** Ce qu'il faut dire en plus de l'année et de la note. */
  legende?: (oeuvre: Oeuvre) => (string | undefined)[];
  /** Les affiches seules : la grille est autour. */
  nue?: boolean;
  /** Sous le nom de l'artiste, inutile de le redire. */
  sansNom?: boolean;
  /** Sous une année, non plus. */
  sansAn?: boolean;
  /** On en choisit plusieurs : les places déjà prises. */
  choisis?: Set<number>;
}) {
  const { actives, trouvees, details } = useAffiches(),
    image = (oeuvre: Oeuvre) => oeuvre.img ?? (actives ? afficheDe(trouvees, oeuvre) : undefined),
    decrire = (oeuvre: Oeuvre) =>
      [
        oeuvre.top && "Top " + oeuvre.top,
        ...legende(oeuvre),
        oeuvre.type == "Album" && !sansNom && detailsDe(details, oeuvre)?.par[0],
        !sansAn && (oeuvre.an ?? detailsDe(details, oeuvre)?.an),
        oeuvre.note && "★ " + oeuvre.note.toLocaleString(langue()),
        oeuvre.status == "Arrêté" && tr("Arrêté"),
      ]
        .filter(Boolean)
        .join(" · ");
  const carte = ({ place }: Rangee, classe: string | undefined, contenu: ReactNode) => (
    <Appui
      key={place}
      classe={[classe, choisis && "a-choisir"].filter(Boolean).join(" ") || undefined}
      toucher={() => ouvrir(place)}
      tenir={() => tenir(place)}
      aria-pressed={choisis?.has(place)}
    >
      {choisis && <Coche oui={choisis.has(place)} />}
      {contenu}
    </Appui>
  );
  if (!colonnes)
    return rangees.map(r =>
      carte(
        r,
        "vu",
        <>
          {image(r.oeuvre) && (
            <Affiche image={image(r.oeuvre)} titre={r.oeuvre.title} carree={r.oeuvre.type == "Album"} />
          )}
          <span>{r.oeuvre.title}</span>
          <small>
            {decrire(r.oeuvre)}
            {dateEnBref(r.oeuvre) && <i className="date-en-bref">{dateEnBref(r.oeuvre)}</i>}
          </small>
        </>,
      ),
    );
  const affiches = rangees.map(r =>
    carte(
      r,
      undefined,
      <>
        <Affiche image={image(r.oeuvre)} titre={r.oeuvre.title} carree={r.oeuvre.type == "Album"} />
        <b>{r.oeuvre.title}</b>
        <small>
          {decrire(r.oeuvre)}
          {dateEnBref(r.oeuvre) && <i className="date-en-bref">{dateEnBref(r.oeuvre)}</i>}
        </small>
      </>,
    ),
  );
  if (nue) return affiches;
  return (
    <div className="grille" style={{ "--colonnes": colonnes } as CSSProperties}>
      {affiches}
    </div>
  );
}

/** Durée d'un appui long, et ce que le doigt peut trembler sans l'annuler. */
const APPUI_LONG = 480,
  TREMBLEMENT = 10;

/** Un bouton qui distingue le toucher de l'appui long. */
export function Appui({
  classe,
  toucher,
  tenir,
  children,
  ...reste
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  classe?: string;
  toucher: () => void;
  tenir: () => void;
}) {
  const doigt = useRef<{ x: number; y: number; minuterie: ReturnType<typeof setTimeout> } | null>(null);
  const lacher = () => {
    clearTimeout(doigt.current?.minuterie);
    doigt.current = null;
  };
  const tenu = () => {
    lacher();
    avalerLeClic();
    tenir();
  };
  return (
    <button
      type="button"
      {...reste}
      className={classe}
      onClick={toucher}
      onPointerDown={(e: PointerEvent) => {
        lacher();
        if (e.button == 0) doigt.current = { x: e.clientX, y: e.clientY, minuterie: setTimeout(tenu, APPUI_LONG) };
      }}
      onPointerMove={e => {
        const d = doigt.current;
        if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > TREMBLEMENT) lacher();
      }}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onPointerLeave={lacher}
      onContextMenu={e => {
        // Le clic droit, et l'appui long d'Android quand il devance le nôtre.
        e.preventDefault();
        if (doigt.current) tenu();
        else if (e.button == 2) tenir();
      }}
    >
      {children}
    </button>
  );
}

/** Le doigt qui se relève après un appui long ne doit pas toucher ce qui vient de s'ouvrir dessous. */
function avalerLeClic() {
  const avaler = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const fini = () => setTimeout(() => removeEventListener("click", avaler, true), 60);
  addEventListener("click", avaler, true);
  for (const nom of ["pointerup", "pointercancel"]) addEventListener(nom, fini, { once: true, capture: true });
}

/** L'affiche, ou le titre à sa place quand il n'y en a pas ou qu'on est hors ligne. */
export function Affiche({ image, titre, carree }: { image?: string; titre: string; carree?: boolean }) {
  const [ratee, setRatee] = useState<string>();
  return image && image != ratee ? (
    <img
      className={"affiche" + (carree ? " carre" : "")}
      src={image}
      alt=""
      loading="lazy"
      onError={() => setRatee(image)}
    />
  ) : (
    <span className={"affiche" + (carree ? " carre" : "")} aria-hidden="true">
      {titre}
    </span>
  );
}
