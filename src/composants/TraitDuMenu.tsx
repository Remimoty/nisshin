import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { sonner } from "../sons/toucher";

/* Le trait d'encre de la barre du bas. Posé sous la page ouverte, il glisse vers celle qu'on touche ; et si le doigt reste posé et
   se promène, il le suit, s'étire, et nomme la page qu'on ouvrirait en le levant. */

/** En deçà, c'est un toucher ordinaire. */
const DEPART = 9;
/** Raideur et frein du ressort, longueur du trait au repos, et ce que la vitesse y ajoute. */
const RESSORT = 320,
  FREIN = 27,
  REPOS = 32,
  ELAN = 0.05;

export function TraitDuMenu({ barre, active }: { barre: RefObject<HTMLElement | null>; active: number }) {
  const trait = useRef<HTMLElement>(null),
    nom = useRef<HTMLSpanElement>(null),
    /** Le bouton sous le doigt, pendant qu'on glisse. */
    [vise, setVise] = useState<number | null>(null),
    etat = useRef({ x: -1, v: 0, pose: 0, doigt: null as number | null, image: 0, avant: 0 });
  const boutons = () => [...(barre.current?.querySelectorAll("button") ?? [])],
    milieu = (b: HTMLElement) => b.offsetLeft + b.offsetWidth / 2;

  const dessiner = useEffectEvent((maintenant: number) => {
    const e = etat.current,
      tous = boutons(),
      cible = e.doigt ?? (tous[active] && milieu(tous[active]));
    e.image = 0;
    if (!trait.current || cible == null) return;
    if (e.x < 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) [e.x, e.v] = [cible, 0];
    // De petits pas égaux : le ressort reste sage même si une image a tardé.
    let reste = Math.min(0.05, (maintenant - (e.avant || maintenant - 16)) / 1000);
    e.avant = maintenant;
    for (; reste > 0; reste -= 0.004) {
      e.v += ((cible - e.x) * RESSORT - e.v * FREIN) * 0.004;
      e.x += e.v * 0.004;
    }
    e.pose += ((e.doigt == null ? 0 : 1) - e.pose) * 0.25;
    const long = REPOS + 16 * e.pose + Math.min(46, Math.abs(e.v) * ELAN),
      sens = e.v < -20 ? -1 : 1;
    trait.current.style.transform = `translateX(${e.x}px) scale(${(sens * long) / 100}, ${1 + e.pose * 0.7})`;
    trait.current.style.opacity = "1";
    for (const b of tous) {
      const pres = Math.max(0, 1 - Math.abs(milieu(b) - e.x) / b.offsetWidth) * e.pose;
      (b.firstElementChild as SVGElement).style.transform = pres
        ? `translateY(${-6 * pres}px) scale(${1 + 0.24 * pres})`
        : "";
    }
    if (nom.current) {
      const large = barre.current!.offsetWidth,
        demi = nom.current.offsetWidth / 2;
      nom.current.style.left = Math.max(demi, Math.min(large - demi, e.x)) + "px";
      nom.current.style.opacity = String(e.pose);
    }
    if (e.doigt != null || Math.abs(cible - e.x) > 0.3 || Math.abs(e.v) > 2 || e.pose > 0.01) lancer();
    else e.avant = 0;
  });
  const lancer = useEffectEvent(() => {
    etat.current.image ||= requestAnimationFrame(t => dessiner(t));
  });
  useEffect(() => {
    if (active < 0 && trait.current) {
      trait.current.style.opacity = "0";
      etat.current.x = -1;
    }
    lancer();
  }, [active]);

  const viser = useEffectEvent((i: number | null) => {
    if (i != null && i != vise) sonner(false);
    setVise(i);
  });
  useEffect(() => {
    const nav = barre.current!;
    let debut: { x: number; id: number } | null = null,
      proche = -1;
    const poser = (e: PointerEvent) => {
        // À gauche d'un grand écran, le menu est debout : on y clique, on ne s'y promène pas.
        if (e.isPrimary && e.button == 0 && nav.offsetWidth > nav.offsetHeight)
          debut = { x: e.clientX, id: e.pointerId };
      },
      bouger = (e: PointerEvent) => {
        if (!debut || e.pointerId != debut.id) return;
        const s = etat.current;
        if (s.doigt == null) {
          if (Math.abs(e.clientX - debut.x) < DEPART) return;
          nav.setPointerCapture(e.pointerId);
          nav.dataset.glisse = "";
        }
        const tous = boutons(),
          x = e.clientX - nav.getBoundingClientRect().left - nav.clientLeft;
        s.doigt = Math.max(milieu(tous[0]), Math.min(milieu(tous.at(-1)!), x));
        proche = tous.reduce(
          (m, b, i) => (Math.abs(milieu(b) - s.doigt!) < Math.abs(milieu(tous[m]) - s.doigt!) ? i : m),
          0,
        );
        viser(proche);
        lancer();
      },
      finir = (e: PointerEvent, ouvrir: boolean) => {
        const glissait = etat.current.doigt != null;
        debut = null;
        if (!glissait) return;
        etat.current.doigt = null;
        viser(null);
        lancer();
        // Le doigt levé donnerait encore un clic, sur la barre ou sur ce qu'il survole.
        const avaler = (c: Event) => c.isTrusted && (c.stopPropagation(), c.preventDefault());
        addEventListener("click", avaler, true);
        setTimeout(() => {
          removeEventListener("click", avaler, true);
          delete nav.dataset.glisse;
        }, 60);
        if (ouvrir && e.clientY > nav.getBoundingClientRect().top - 90) boutons()[proche]?.click();
      },
      lever = (e: PointerEvent) => finir(e, true),
      lacher = (e: PointerEvent) => finir(e, false),
      replacer = new ResizeObserver(() => lancer());
    nav.addEventListener("pointerdown", poser);
    nav.addEventListener("pointermove", bouger);
    nav.addEventListener("pointerup", lever);
    nav.addEventListener("pointercancel", lacher);
    replacer.observe(nav);
    return () => {
      nav.removeEventListener("pointerdown", poser);
      nav.removeEventListener("pointermove", bouger);
      nav.removeEventListener("pointerup", lever);
      nav.removeEventListener("pointercancel", lacher);
      replacer.disconnect();
      cancelAnimationFrame(etat.current.image);
      etat.current.image = 0;
    };
  }, []);
  return (
    <>
      <i ref={trait} className="trait-du-menu" />
      {vise != null && (
        <span ref={nom} className="nom-du-menu" aria-hidden="true">
          {boutons()[vise]?.getAttribute("aria-label")}
        </span>
      )}
    </>
  );
}
