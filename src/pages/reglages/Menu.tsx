import { type ReactNode } from "react";
import { teinte } from "../../composants/Base";
import { tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";

export const Famille = ({ nom, children }: { nom: string; children: ReactNode }) => (
  <div className="g panel" style={teinte("#8a9bb0", { marginBottom: 12 })}>
    <h3>{tr(nom)}</h3>
    {children}
  </div>
);

/** Un menu dépliant, qui reste ouvert ou fermé quand on change de page. */
export function Menu({ nom, children }: { nom: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useGarde("menu " + nom, false);
  return (
    <details open={ouvert} data-nom={nom} onToggle={e => setOuvert(e.currentTarget.open)}>
      <summary>{tr(nom)}</summary>
      {children}
    </details>
  );
}
