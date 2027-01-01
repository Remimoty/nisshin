/* Au clavier : Échap fait Retour, une couche à la fois ; Alt et un chiffre ouvrent les pages du menu, de haut en bas. */
export function suivreLeClavier() {
  addEventListener("keydown", e => {
    if (e.key == "Escape" && !e.defaultPrevented) {
      const champ = document.activeElement;
      // Dans un champ, le premier Échap en sort.
      if (champ?.matches("input, textarea")) return (champ as HTMLElement).blur();
      const retours = document.querySelectorAll<HTMLElement>("#back"),
        volet = [...document.querySelectorAll<HTMLElement>(".fond-de-fiche")].at(-1);
      if (volet && !volet.querySelector("#back")) return volet.click();
      return [...retours].at(-1)?.click();
    }
    if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
      const bouton = document.querySelectorAll<HTMLElement>("nav button")[+e.code.slice(5) - 1];
      if (!bouton) return;
      e.preventDefault();
      bouton.click();
    }
  });
}
