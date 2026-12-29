import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";

/** Un volet qui glisse par-dessus la page. Toucher à côté le referme. Le cadre reste en place, son contenu défile dedans. */
export const Volet = ({
  fermer,
  style,
  children,
}: {
  fermer: () => void;
  style?: CSSProperties;
  children: ReactNode;
}) =>
  // Hors de la page : un panneau au fond flouté retiendrait sinon le volet dans son cadre.
  createPortal(
    <div className="fond-de-fiche" onClick={e => e.target == e.currentTarget && fermer()}>
      <div className="card" style={style} role="dialog" aria-modal="true">
        <div className="defile">{children}</div>
      </div>
    </div>,
    document.body,
  );
