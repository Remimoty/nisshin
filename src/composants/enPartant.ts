import { useEffect, useEffectEvent } from "react";

/** Appelé quand le champ quitte l'écran, avec ses dernières valeurs : ce qui était tapé sans être validé ne se perd pas. */
export function useEnPartant(garder: () => void) {
  const partir = useEffectEvent(garder);
  useEffect(() => () => partir(), []);
}
