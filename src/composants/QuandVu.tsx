import { useState } from "react";
import { composerLaDate, dateDe, dater, direLaDate, FAITE } from "../outils/bibliotheque";
import type { Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";
import { finirAvecEntree } from "./Saisie";

const APRES_L_APPUI = 300;

/** « Vu le 28 décembre 2026 », en petit. Touchée, la date s'écrit : l'année suffit, le mois puis le jour si l'on s'en souvient. */
export function QuandVu({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
  const date = dateDe(oeuvre),
    [frappe, setFrappe] = useState<(number | undefined)[] | null>(null);
  if (oeuvre.status != "Terminé") return null;
  if (!frappe)
    return (
      <Bouton classe="quand" onClick={() => setFrappe((date ?? "").split("-").map(n => +n || undefined))}>
        {date ? (
          <>
            {tr(FAITE[oeuvre.type] ?? "Vu")} <u>{direLaDate(date)}</u>
          </>
        ) : (
          <u>{tr("Ajouter la date")}</u>
        )}
      </Bouton>
    );
  const taper = (i: number, texte: string) => {
      const nouvelle = [0, 1, 2].map(k => (k == i ? +texte || undefined : frappe[k]));
      setFrappe(nouvelle);
      const [an, mois, jour] = nouvelle;
      // Une année à moitié tapée n'efface pas l'ancienne.
      if (!an || String(an).length == 4) dater(place, composerLaDate(an, mois, jour));
    },
    // Le mois ne se demande qu'avec une année, le jour qu'avec un mois.
    cases = [
      ["Année", 4],
      ["Mois", 2],
      ["Jour", 2],
    ].filter((_, i) => !i || (frappe[i - 1] && (i > 1 || String(frappe[0]).length == 4)));
  return (
    <div
      className="quand-vu"
      // Le temps que le doigt se relève : refermée trop tôt, ce qu'il touche plus bas se déroberait.
      onBlur={e => e.currentTarget.contains(e.relatedTarget) || setTimeout(() => setFrappe(null), APRES_L_APPUI)}
    >
      <div className="dur">
        {cases.map(([nom, chiffres], i) => (
          <input
            key={nom}
            type="number"
            inputMode="numeric"
            autoFocus={!i}
            style={{ width: i ? 68 : 84 }}
            placeholder={tr(nom as string)}
            aria-label={tr("Date") + ", " + tr(nom as string)}
            {...finirAvecEntree}
            value={frappe[i] ?? ""}
            onChange={e => e.target.value.length <= (chiffres as number) && taper(i, e.target.value)}
          />
        ))}
      </div>
      <small>{tr("L'année suffit, si tu ne te souviens pas du reste.")}</small>
    </div>
  );
}
