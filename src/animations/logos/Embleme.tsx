import type { Style } from "../../outils/journal";
import { Daruma } from "./Daruma";
import { Eveil } from "./Eveil";

/** L'emblème choisi, fini ou à l'instant t de son ouverture. */
export function Embleme({ logo, dar, t }: Pick<Style, "logo" | "dar"> & { t?: number }) {
  if (logo == "daruma") return <Daruma couleur={dar} t={t} />;
  if (logo == "origine")
    return (
      <svg className="embleme" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="8" style={{ fill: "var(--sun)" }} />
        <path d="M25 7a13 13 0 1 0 4 10" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  return <Eveil t={t} />;
}
