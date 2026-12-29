import { useRef, useState, type ChangeEvent } from "react";
import { surDouze } from "../outils/heures";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { Bouton } from "./Base";
import { finirAvecEntree } from "./Saisie";

const deux = (n: number) => String(n).padStart(2, "0");

/** Une heure, gardée « 21:05 ». Le champ du téléphone impose parfois AM et PM : celui-ci suit le réglage. */
export function Heure({
  nom,
  valeur = "",
  saisir,
  obligatoire,
}: {
  nom: string;
  valeur?: string;
  saisir: (heure: string) => void;
  /** Sans croix pour l'effacer. */
  obligatoire?: boolean;
}) {
  const douze = surDouze(useJournal()),
    /** La case touchée se vide, prête à écrire ; l'ancienne valeur reste visible en gris et revient si l'on n'écrit rien. */
    [frappe, setFrappe] = useState<{ case: "h" | "min"; texte: string } | null>(null),
    minutes = useRef<HTMLInputElement>(null),
    h24 = valeur ? +valeur.slice(0, 2) : null,
    soir = (h24 ?? 0) >= 12,
    h = h24 == null ? "" : douze ? String(h24 % 12 || 12) : deux(h24),
    min = valeur.slice(3);
  const garder = (h: string, min: string, apresMidi: boolean) => {
    if (h === "" || +h > (douze ? 12 : 23) || +min > 59) return;
    saisir(deux(douze ? (+h % 12) + (apresMidi ? 12 : 0) : +h) + ":" + deux(+min));
  };
  const taper = (laquelle: "h" | "min", tape: string) => {
    const texte = tape.replace(/\D/g, "").slice(-2);
    setFrappe({ case: laquelle, texte });
    if (laquelle == "min") return texte && garder(h || "0", texte, soir);
    garder(texte, min || "0", soir);
    // L'heure est complète : on passe aux minutes.
    if (texte.length == 2 || +texte > (douze ? 1 : 2)) minutes.current?.focus();
  };
  const commun = (laquelle: "h" | "min", gardee: string) => ({
    inputMode: "numeric" as const,
    placeholder: gardee || "––",
    value: frappe?.case == laquelle ? frappe.texte : gardee,
    onFocus: () => setFrappe({ case: laquelle, texte: "" }),
    onBlur: () => setFrappe(f => (f?.case == laquelle ? null : f)),
    onChange: (e: ChangeEvent<HTMLInputElement>) => taper(laquelle, e.target.value),
  });
  return (
    <div className="dur">
      <input aria-label={nom + ", " + tr("heures")} {...commun("h", h)} />
      <span>{douze ? ":" : "h"}</span>
      <input ref={minutes} aria-label={nom + ", " + tr("minutes")} {...finirAvecEntree} {...commun("min", min)} />
      {douze && valeur && (
        <Bouton classe="chip" onClick={() => garder(h, min, !soir)}>
          {soir ? "PM" : "AM"}
        </Bouton>
      )}
      {valeur && !obligatoire && (
        <Bouton classe="chip" aria-label={tr("Effacer l'heure")} onClick={() => saisir("")}>
          ×
        </Bouton>
      )}
    </div>
  );
}
