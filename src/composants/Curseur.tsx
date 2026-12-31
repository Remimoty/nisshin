import { tr } from "../outils/langue";
import { Piece } from "../univers";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";

interface Proprietes {
  min: number;
  max: number;
  pas?: number;
  valeur: number | undefined;
  /** Place de la perle tant qu'aucune valeur n'est choisie. */
  depart?: number;
  nom: string;
  afficher?: (v: number) => string | number;
  couleur?: (v: number) => string;
  /** Appelé pendant le glissement. */
  bouger?: (v: number) => void;
  /** Appelé au relâchement. */
  valider?: (v: number) => void;
  children?: ReactNode;
}

/**
 * Ce que fait tout curseur. Un doigt qui descend la page passe souvent dessus : tant qu'il est posé, rien n'est enregistré, et si la
 * page se met à défiler, la valeur revient à ce qu'elle était. Sans ça, de fausses notes entraient dans le journal.
 */
export function useCurseur({
  valeur,
  bouger,
  valider,
}: Pick<Proprietes, "bouger" | "valider"> & { valeur: number | undefined }) {
  const [glisse, setGlisse] = useState<number | null>(null),
    champ = useRef<HTMLInputElement>(null),
    pose = useRef(false),
    avant = useRef(valeur);
  const terminer = useEffectEvent((garder: boolean) => {
    if (garder) valider?.(+champ.current!.value);
    else if (avant.current != null) bouger?.(avant.current);
    setGlisse(null);
  });
  // React n'a pas d'événement « réglage terminé » pour un curseur : on écoute celui du navigateur, qui sert
  // au clavier et aux lecteurs d'écran.
  useEffect(() => {
    const c = champ.current!,
      fin = () => pose.current || terminer(true);
    c.addEventListener("change", fin);
    return () => c.removeEventListener("change", fin);
  }, []);
  // Relâcher sans bouger compte aussi : c'est valider la valeur affichée.
  const onPointerDown = () => {
    pose.current = true;
    avant.current = valeur;
    const lever = (e: PointerEvent) => {
      removeEventListener("pointerup", lever, true);
      removeEventListener("pointercancel", lever, true);
      // Après « change », qui part au même moment et doit encore se taire.
      setTimeout(() => {
        pose.current = false;
        terminer(e.type == "pointerup");
      });
    };
    addEventListener("pointerup", lever, true);
    addEventListener("pointercancel", lever, true);
  };
  return {
    affichee: glisse ?? valeur,
    prise: {
      ref: champ,
      onPointerDown,
      onChange: (e: { target: { value: string } }) => {
        setGlisse(+e.target.value);
        bouger?.(+e.target.value);
      },
    },
  };
}

/** Curseur en verre. Sans valeur, il reste gris et affiche un tiret. */
export function Curseur(p: Proprietes) {
  const { min, max, pas = 1, afficher = v => v, couleur = () => "var(--c)" } = p,
    { affichee: valeur, prise } = useCurseur(p),
    place = valeur ?? p.depart ?? min;

  return (
    <div
      className={"slide" + (valeur == null ? " unset" : "")}
      style={
        {
          "--fill": (place - min) / (max - min),
          "--k": valeur == null ? "#7d8794" : couleur(valeur),
        } as CSSProperties
      }
    >
      {/* Un univers peut y poser un bouton à tourner ; le curseur, lui, reste pour le clavier et la précision. */}
      {max - min <= 10 && (
        <Piece
          nom="Potard"
          {...{ min, max, pas, valeur, titre: p.nom }}
          changer={v => {
            p.bouger?.(v);
            p.valider?.(v);
          }}
          sinon={null}
        />
      )}
      <input
        {...prise}
        type="range"
        min={min}
        max={max}
        step={pas}
        value={place}
        aria-label={p.nom}
        aria-valuetext={valeur == null ? tr("Pas encore réglé") : String(afficher(valeur))}
      />
      <span className="val" aria-hidden="true">
        {valeur == null ? "–" : afficher(valeur)}
      </span>
      {p.children}
    </div>
  );
}
