import type { ReactNode } from "react";

/** Un volet qui glisse par-dessus la page. Toucher à côté le referme. Son contenu est une « card ». */
export const Volet = ({ fermer, children }: { fermer: () => void; children: ReactNode }) => (
  <div className="fond-de-fiche" onClick={e => e.target == e.currentTarget && fermer()}>
    {children}
  </div>
);
