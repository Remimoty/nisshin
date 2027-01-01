import { useMemo } from "react";
import { tr } from "../../outils/langue";
import { simplifier } from "../../outils/recit";
import { useReserve, type TitreRange } from "../../outils/reserve";
import { TitreDeReserve } from "./TitreDeReserve";

const COMBIEN = 8;
/** Ce qu'on tape se trouve d'abord dans mes playlists : tout de suite, et sans réseau. */
export function DansMaReserve({ mot }: { mot: string }) {
  const r = useReserve(),
    tous = useMemo(
      () =>
        Object.entries(r?.titres ?? {}).map(([id, [t, par, alb]]): [string, TitreRange] => [
          simplifier([t, par, alb].join(" ")),
          { id, t, par, alb },
        ]),
      [r],
    ),
    trouves = tous
      .filter(([texte]) => texte.includes(mot))
      // Un titre qui commence ainsi passe avant un album qui le contient.
      .sort(([a], [b]) => +!a.startsWith(mot) - +!b.startsWith(mot))
      .slice(0, COMBIEN);
  if (!trouves.length) return null;
  return (
    <div className="g panel">
      <h3>{tr("Dans mes playlists")}</h3>
      {trouves.map(([, x]) => (
        <TitreDeReserve key={x.id} titre={x} />
      ))}
    </div>
  );
}
