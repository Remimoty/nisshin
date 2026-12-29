import { useEffect, useState } from "react";
import { RACONTE, useNavigation } from "../outils/navigation";
import { telephone } from "../outils/telephone";
import { Bouton } from "./Base";

const estUnTexte = (e: EventTarget | null) =>
  e instanceof Element && e.matches("textarea,input:not([type=range],[type=file])") && !e.closest(".card");

/** Un « OK » au-dessus du clavier d'Android, pour finir d'écrire. L'iPhone a déjà le sien, et une fiche a « Valider ». */
export function ClavierFini() {
  const [ecrit, setEcrit] = useState(false),
    { page } = useNavigation();
  useEffect(() => {
    if (!telephone) return;
    const entrer = (e: FocusEvent) => setEcrit(estUnTexte(e.target)),
      sortir = () => setEcrit(false);
    document.addEventListener("focusin", entrer);
    document.addEventListener("focusout", sortir);
    return () => {
      document.removeEventListener("focusin", entrer);
      document.removeEventListener("focusout", sortir);
    };
  }, []);
  // « Raconte » a déjà « Ranger » sous son champ.
  if (!ecrit || page == RACONTE) return null;
  return (
    <Bouton
      classe="btn clavier-fini"
      // Avant que le champ ne perde la main : sinon le bouton disparaît sous le doigt.
      onPointerDown={e => {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      OK
    </Bouton>
  );
}
