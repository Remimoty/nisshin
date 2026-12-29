import { useState } from "react";
import { themeDe } from "../donnees/themes";
import { modifier, useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";

/** Ce qui a été raconté ce jour-là, pour un thème ou pour tous. */
export function Extraits({ jour, theme }: { jour: string; theme?: string }) {
  const j = useJournal(),
    [aConfirmer, setAConfirmer] = useState<number | null>(null);
  const supprimer = (i: number) => {
    if (aConfirmer != i) return setAConfirmer(i);
    setAConfirmer(null);
    modifier(j => void j.told![jour].splice(i, 1));
  };
  return (j.told?.[jour] ?? []).map(
    (extrait, i) =>
      (!theme || extrait.t == theme) && (
        <div key={i} className="told">
          <div>
            {!theme && <small>{tr(themeDe(extrait.t)?.nom ?? "")}</small>}
            <div>{extrait.x}</div>
          </div>
          <Bouton classe="chip" aria-label={aConfirmer == i ? undefined : tr("Supprimer")} onClick={() => supprimer(i)}>
            {aConfirmer == i ? tr("Confirmer la suppression") : "×"}
          </Bouton>
        </div>
      ),
  );
}
