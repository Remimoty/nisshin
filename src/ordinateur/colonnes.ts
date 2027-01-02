/* Les panneaux d'une page, rangés en colonnes. Chacun va dans la plus courte en arrivant, puis n'en change plus : en ouvrir un ne pousse
   que ceux qui sont dessous. Le CSS dit, page par page, combien de colonnes au plus (--colonnes), leur largeur (--colonne), et celle d'un
   panneau qui a la page pour lui (--seul). */

/** Ce qui se range ; le reste, titre, onglets ou champ de recherche, garde toute la largeur. */
const RANGES = ":is(.panel, .talk, .recherche-du-carnet, .indice)",
  CONTENANTS = "main, main > .planner:not(.grid), main > .page-guide",
  ECART = 16,
  PAS = 4;

const place = new WeakMap<Element, { sur: number; colonne: number }>();

function ranger(contenant: HTMLElement) {
  const style = getComputedStyle(contenant);
  if (style.display != "grid") return;
  const lire = (nom: string) => parseFloat(style.getPropertyValue(nom)),
    enfants = [...contenant.children].filter(x => {
      const { position, display } = getComputedStyle(x);
      return position != "fixed" && position != "absolute" && display != "none" && x instanceof HTMLElement;
    }) as HTMLElement[],
    seRange = (x: HTMLElement) => x.matches(RANGES),
    large = contenant.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
    colonne = lire("--colonne"),
    n = Math.max(
      1,
      Math.min(
        lire("--colonnes"),
        enfants.filter(x => seRange(x) && !x.matches(".indice")).length,
        Math.floor((large + ECART) / (colonne + ECART)),
      ),
    ),
    // Toute la largeur se remplit ; seul un panneau qui a la page pour lui peut avoir une limite.
    pistes = `repeat(${n}, ${n == 1 ? Math.min(large, lire("--seul")) + "px" : "minmax(0, 1fr)"})`,
    bas: number[] = Array(n).fill(0);
  // Avant de mesurer : la hauteur d'un panneau dépend de sa largeur.
  if (contenant.style.gridTemplateColumns != pistes) contenant.style.gridTemplateColumns = pistes;
  const mesures = enfants.map(x => {
    const { marginTop, marginBottom } = getComputedStyle(x);
    return x.offsetHeight + parseFloat(marginTop) + parseFloat(marginBottom);
  });
  enfants.forEach((x, i) => {
    const range = n > 1 && seRange(x),
      pas = Math.ceil((mesures[i] + ECART) / PAS);
    let ou = "1 / -1",
      depart: number;
    if (range) {
      let p = place.get(x);
      // Une ligne d'explication reste sous le panneau dont elle parle.
      const colonne = x.matches(".indice") && i ? place.get(enfants[i - 1])?.colonne : undefined;
      if (p?.sur != n || colonne != null)
        place.set(x, (p = { sur: n, colonne: colonne ?? bas.indexOf(Math.min(...bas)) }));
      ou = String(p!.colonne + 1);
      depart = bas[p!.colonne];
      bas[p!.colonne] = depart + pas;
    } else {
      depart = Math.max(...bas);
      bas.fill(depart + pas);
    }
    const ligne = `${depart + 1} / span ${pas}`;
    if (x.style.gridColumn != ou) x.style.gridColumn = ou;
    if (x.style.gridRow != ligne) x.style.gridRow = ligne;
  });
}

export function suivreLesColonnes() {
  let image = 0;
  const suivis = new Set<Element>(),
    tout = () => {
      image = 0;
      if (!("large" in document.body.dataset)) return liberer();
      const contenants = document.querySelectorAll<HTMLElement>(CONTENANTS);
      for (const c of contenants) {
        ranger(c);
        for (const x of [c, ...c.children]) if (!suivis.has(x)) (suivis.add(x), tailles.observe(x));
      }
      for (const x of suivis) if (!x.isConnected) (suivis.delete(x), tailles.unobserve(x));
    },
    bientot = () => void (image ||= requestAnimationFrame(tout)),
    tailles = new ResizeObserver(bientot);
  /** La fenêtre est redevenue étroite : la page du téléphone, telle quelle. */
  function liberer() {
    for (const x of suivis)
      if (x instanceof HTMLElement) x.style.gridColumn = x.style.gridRow = x.style.gridTemplateColumns = "";
  }
  new MutationObserver(bientot).observe(document.getElementById("racine")!, { childList: true, subtree: true });
  // Passer sur un univers, ou en revenir.
  new MutationObserver(bientot).observe(document.body, { attributeFilter: ["data-large"] });
  addEventListener("resize", bientot);
  bientot();
}
