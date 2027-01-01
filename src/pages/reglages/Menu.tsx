import { useRef, type ReactNode } from "react";
import { Bouton, teinte } from "../../composants/Base";
import { tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";

/* Les morceaux dont les réglages sont faits. Un réglage simple reste visible ; un long se déplie. */

export const Famille = ({ nom, children }: { nom?: string; children: ReactNode }) => (
  <div className="g panel" style={teinte("#8a9bb0", { marginBottom: 12 })} data-nom={nom}>
    {nom && <h3>{tr(nom)}</h3>}
    {children}
  </div>
);

/** Un menu dépliant. En ouvrir un referme l'autre. valeur : le choix en cours, lisible sans ouvrir. */
export function Menu({ nom, valeur, children }: { nom: string; valeur?: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useGarde("menu ouvert", ""),
    titre = useRef<HTMLElement>(null),
    deplie = ouvert == nom;
  const basculer = () => {
    setOuvert(deplie ? "" : nom);
    // Celui d'au-dessus vient peut-être de se refermer : garder le titre touché à l'écran.
    if (!deplie) setTimeout(() => titre.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 320);
  };
  return (
    <details open={deplie} data-nom={nom}>
      <summary
        ref={titre}
        onClick={e => {
          e.preventDefault();
          basculer();
        }}
      >
        <span>{tr(nom)}</span>
        {valeur && <small>{valeur}</small>}
      </summary>
      {children}
    </details>
  );
}

/** Un réglage toujours visible, avec son nom au-dessus. */
export const Rangee = ({ nom, children }: { nom: string; children: ReactNode }) => (
  <div className="rangee" data-nom={nom}>
    <span className="lab">{tr(nom)}</span>
    {children}
  </div>
);

/** Oui ou non, d'un seul toucher. */
export const Bascule = ({
  nom,
  aide,
  actif,
  basculer,
}: {
  nom: string;
  aide?: string;
  actif: boolean;
  basculer: (oui: boolean) => void;
}) => (
  <Bouton classe="bascule" data-nom={nom} role="switch" aria-checked={actif} onClick={() => basculer(!actif)}>
    <span>
      {tr(nom)}
      {aide && <small>{tr(aide)}</small>}
    </span>
    <i />
  </Bouton>
);

/** Quelques choix côte à côte, dont un seul est actif. */
export function Segment<T extends string>({
  options,
  valeur,
  choisir,
}: {
  options: (readonly [T, string])[];
  valeur: T;
  choisir: (valeur: T) => void;
}) {
  return (
    <div className="segment">
      {options.map(([cle, nom]) => (
        <Bouton key={cle} classe="" actif={valeur == cle} onClick={() => choisir(cle)}>
          {tr(nom)}
        </Bouton>
      ))}
    </div>
  );
}
