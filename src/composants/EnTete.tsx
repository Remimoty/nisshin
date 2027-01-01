import { useEffect, useRef, type ReactNode } from "react";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { habiller } from "../outils/univers";
import { reculer } from "../outils/navigation";
import { BoutonIcone, Icone } from "./Base";
import { MotDePremiereFois } from "./Visite";

/** Haut d'une page : retour, titre et boutons propres à la page. */
export function EnTete({
  page,
  titre = page,
  retour = reculer,
  children,
}: {
  page: string;
  /** Le nom à montrer, s'il diffère de celui de la page. */
  titre?: string;
  /** Ce que fait le bouton Retour, quand ce n'est pas revenir aux tuiles. */
  retour?: () => void;
  children?: ReactNode;
}) {
  const { skin } = habiller(useJournal()),
    nom = useRef<HTMLHeadingElement>(null);
  // Le bouton touché a disparu avec la page d'avant : un lecteur d'écran repart du titre, au lieu de se perdre.
  useEffect(() => {
    if (document.activeElement == document.body) nom.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <>
      <header>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <BoutonIcone id="back" icone="Retour" nom={tr("Retour")} onClick={retour} />
        {skin == "ultramin" ? (
          <h1 ref={nom} tabIndex={-1} className="ic" aria-label={tr(titre)}>
            <Icone nom={page} />
          </h1>
        ) : (
          <h1 ref={nom} tabIndex={-1}>
            {tr(titre)}
          </h1>
        )}
        {children}
      </header>
      {/* Sur la page elle-même, pas sur ce qu'on y a ouvert. */}
      {titre == page && retour == reculer && <MotDePremiereFois page={page} />}
    </>
  );
}
