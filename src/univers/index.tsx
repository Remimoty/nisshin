import { Component, useEffect, type ComponentType, type ReactNode } from "react";
import { useJournal } from "../outils/journal";
import { enPlace, universChoisi, type CleDUnivers } from "../outils/univers";
import type { Pieces, Univers } from "./contrat";

/* Un univers n'arrive que si on le demande : son code, ses styles et ses polices sont à part. */
const PORTES: Record<CleDUnivers, () => Promise<{ default: Univers }>> = {
  sumi: () => import("./sumi"),
  veille: () => import("./veille"),
  generique: () => import("./generique"),
  courbes: () => import("./courbes"),
  pedalier: () => import("./pedalier"),
};
const charges: Partial<Record<CleDUnivers, Univers>> = {};

/** Le dernier demandé : en changer vite ne doit pas laisser arriver le premier après le second. */
let demande: CleDUnivers | "" = "";
/** Fait venir l'univers voulu, avec ses polices ; en attendant, celui d'avant reste. S'il ne vient pas, l'app garde son allure : rien ne
 *  doit empêcher d'écrire. */
export async function faireVenir(cle: CleDUnivers | "") {
  demande = cle;
  if (cle && !charges[cle])
    try {
      const venu = (await PORTES[cle]()).default;
      await Promise.race([
        Promise.all(venu.polices.map(p => document.fonts.load(p, "é"))).catch(() => []),
        new Promise(r => setTimeout(r, 500)),
      ]);
      charges[cle] = venu;
    } catch {
      return;
    }
  if (demande == cle) enPlace.ecrire({ cle });
}

/** L'univers en cours, ou null : l'app est alors celle de tous les jours. */
export function useUnivers(): Univers | null {
  const voulu = universChoisi(useJournal()),
    { cle } = enPlace.utiliser();
  return voulu && cle ? charges[cle]! : null;
}
/** À poser une fois, en haut de l'app : suit le choix fait dans les réglages. */
export function useVenueDeLUnivers() {
  const voulu = universChoisi(useJournal());
  useEffect(() => void faireVenir(voulu), [voulu]);
}

/** Un écran redessiné par l'univers en cours. Sans univers, sans dessin, ou si son dessin plante : l'écran habituel. */
export function Piece<N extends keyof Pieces>({ nom, sinon, ...props }: { nom: N; sinon: ReactNode } & Pieces[N]) {
  const univers = useUnivers(),
    Dessin = univers?.pieces[nom] as ComponentType<object> | undefined;
  if (!Dessin) return sinon;
  return (
    <Filet key={enPlace.lire().cle + nom} sinon={sinon}>
      <Dessin {...props} />
    </Filet>
  );
}
class Filet extends Component<{ children: ReactNode; sinon: ReactNode }, { tombe: boolean }> {
  state = { tombe: false };
  static getDerivedStateFromError = () => ({ tombe: true });
  render() {
    return this.state.tombe ? this.props.sinon : this.props.children;
  }
}
