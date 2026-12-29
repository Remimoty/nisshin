import type { ReactNode } from "react";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { ouvrir } from "../outils/navigation";
import { BoutonIcone, Icone } from "./Base";

/** Haut d'une page : retour, titre et boutons propres à la page. */
export function EnTete({
  page,
  retour = () => ouvrir(null),
  children,
}: {
  page: string;
  /** Ce que fait le bouton Retour, quand ce n'est pas revenir aux tuiles. */
  retour?: () => void;
  children?: ReactNode;
}) {
  const { skin } = useJournal();
  return (
    <header>
      {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
      <BoutonIcone id="back" icone="Retour" nom={tr("Retour")} onClick={retour} />
      {skin == "ultramin" ? (
        <h1 className="ic" aria-label={tr(page)}>
          <Icone nom={page} />
        </h1>
      ) : (
        <h1>{tr(page)}</h1>
      )}
      {children}
    </header>
  );
}
