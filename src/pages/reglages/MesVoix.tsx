import { useState, type ChangeEvent } from "react";
import { Bouton, Message } from "../../composants/Base";
import { frEn, tr } from "../../outils/langue";
import { emporterLesVoix, reprendreLesVoix, useSouvenirs } from "../../outils/souvenirs";

/** Les voix ne partent pas avec la copie : de quoi les emporter, et les reprendre. */
export function MesVoix() {
  const combien = Object.keys(useSouvenirs()).length,
    [message, setMessage] = useState("");
  const reprendre = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    try {
      const n = await reprendreLesVoix(fichier);
      setMessage(
        n
          ? frEn(`${n} voix reprise${n > 1 ? "s" : ""}.`, `${n} recording${n > 1 ? "s" : ""} restored.`)
          : tr("Rien de nouveau dans ce fichier."),
      );
    } catch {
      setMessage(tr("Ce fichier ne contient pas de voix."));
    }
    champ.value = "";
  };
  return (
    <>
      <p>
        {tr(
          "Trop lourdes pour ta copie, elles ne vivent que sur ce téléphone. Emporte-les avant d'en changer, ou de réinstaller l'app.",
        )}
      </p>
      <div className="chips">
        {combien > 0 && (
          <Bouton onClick={() => void emporterLesVoix().catch(() => {})}>{tr("Les mettre dans un fichier")}</Bouton>
        )}
        <label className="btn">
          <input
            type="file"
            accept=".json,application/json"
            hidden
            aria-label={tr("Reprendre mes voix")}
            onChange={reprendre}
          />
          {tr("Reprendre un fichier")}
        </label>
      </div>
      <Message>{message}</Message>
    </>
  );
}
