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

/** Curseur en verre. Sans valeur, il reste gris et affiche un tiret. */
export function Curseur(p: Proprietes) {
  const { min, max, pas = 1, afficher = v => v, couleur = () => "var(--c)" } = p,
    [glisse, setGlisse] = useState<number | null>(null),
    champ = useRef<HTMLInputElement>(null),
    valeur = glisse ?? p.valeur,
    place = valeur ?? p.depart ?? min;

  const terminer = useEffectEvent(() => {
    if (p.valider) p.valider(+champ.current!.value);
    setGlisse(null);
  });
  // React n'a pas d'événement « réglage terminé » pour un curseur : on écoute celui du navigateur, qui sert
  // au clavier et aux lecteurs d'écran.
  useEffect(() => {
    const c = champ.current!,
      fin = () => terminer();
    c.addEventListener("change", fin);
    return () => c.removeEventListener("change", fin);
  }, []);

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
      <input
        ref={champ}
        type="range"
        min={min}
        max={max}
        step={pas}
        value={place}
        aria-label={p.nom}
        onChange={e => {
          setGlisse(+e.target.value);
          p.bouger?.(+e.target.value);
        }}
        // Relâcher sans bouger compte aussi : c'est valider la valeur affichée.
        onPointerUp={terminer}
      />
      <span className="val">{valeur == null ? "–" : afficher(valeur)}</span>
      {p.children}
    </div>
  );
}
