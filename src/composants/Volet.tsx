import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
}) => {
  const carte = useRef<HTMLDivElement>(null),
    [nom, setNom] = useState<string>();
  // Pour un lecteur d'écran : la fenêtre se nomme, prend la main, et la rend à ce qui l'a ouverte.
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null,
      moi = carte.current!;
    setNom(moi.querySelector("h3, b, .book div > div")?.textContent ?? undefined);
    if (!moi.contains(avant)) moi.focus({ preventScroll: true });
    return () => {
      // Pas tout de suite : la touche OK qui vient de fermer appuierait aussi sur ce bouton, et rouvrirait la fenêtre.
      setTimeout(() => {
        const libre = document.activeElement == document.body && !document.querySelector('[role="dialog"]');
        if (libre && avant?.isConnected && !avant.matches("input,textarea")) avant.focus({ preventScroll: true });
      }, 150);
    };
  }, []);
  // Hors de la page : un panneau au fond flouté retiendrait sinon le volet dans son cadre.
  return createPortal(
    <div className="fond-de-fiche" onClick={e => e.target == e.currentTarget && fermer()}>
      <div className="card" style={style} role="dialog" aria-modal="true" aria-label={nom} tabIndex={-1} ref={carte}>
        <div className="defile">{children}</div>
      </div>
    </div>,
    document.body,
  );
};
