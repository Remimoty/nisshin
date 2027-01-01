import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Bouton } from "./Base";
import { Dessin, Picto } from "./Picto";
import { Saisie } from "./Saisie";
import { ARTISTE } from "../outils/artistes";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { MORCEAU } from "../outils/morceaux";
import { useNouveau } from "../outils/nouveautes";
import { montre } from "../outils/panneaux";
import { sonner } from "../sons/toucher";

/* Le haut d'un rayon de la bibliothèque tient sur une ligne, dans son panneau : ce qu'on regarde, à gauche, qui s'ouvre quand il y a le choix ;
   à droite, la loupe, le dessin doré de la musique qui mène à ses autres vues, et les outils de la liste. */

type Vue = "artistes" | "albums" | "titres" | "joue";
const VUES: [Vue, string, string][] = [
  ["artistes", "Artistes", "personne"],
  ["albums", "Albums", "disque"],
  ["titres", "Titres", "musique"],
  ["joue", "Je joue", "guitare"],
];

/** Un menu se referme dès qu'on touche ailleurs. */
function useDehors(ouvert: boolean, fermer: () => void) {
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const ailleurs = (e: Event) => cadre.current?.contains(e.target as Node) || fermer();
    addEventListener("pointerdown", ailleurs);
    return () => removeEventListener("pointerdown", ailleurs);
  }, [ouvert]);
  return cadre;
}

/** Rester appuyé, glisser, lâcher ; ou toucher, puis choisir. */
function MenuDesVues() {
  const [onglet, setOnglet] = useGarde("onglet", "Livre"),
    [cote, setCote] = useGarde<"ecoute" | "joue">("côté des morceaux", "ecoute"),
    [, retenirLaVue] = useGarde("vue de la musique", ARTISTE),
    avecMorceaux = montre(useJournal(), "morceaux"),
    [neuf, touche] = useNouveau("vuesDeMusique"),
    [premier, setPremier] = useState(false),
    [ouvert, setOuvert] = useState(false),
    [vise, setVise] = useState<Vue | null>(null),
    cadre = useDehors(ouvert, () => setOuvert(false)),
    doigt = useRef<{ y: number; quand: number; glisse: boolean; etaitOuvert: boolean } | null>(null),
    vues = VUES.filter(([v]) => avecMorceaux || v == "artistes" || v == "albums"),
    vue: Vue = onglet == ARTISTE ? "artistes" : onglet == "Album" ? "albums" : cote == "joue" ? "joue" : "titres",
    ici = VUES.find(([v]) => v == vue)!;
  const aller = (v: Vue) => {
    const t = v == "artistes" ? ARTISTE : v == "albums" ? "Album" : MORCEAU;
    setOuvert(false);
    setPremier(false);
    setVise(null);
    if (t == MORCEAU) setCote(v == "joue" ? "joue" : "ecoute");
    setOnglet(t);
    retenirLaVue(t);
    if (v != vue) scrollTo(0, 0);
  };
  const sous = (e: PointerEvent) =>
    (document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-vue]")?.dataset.vue as Vue) ?? null;
  return (
    <div className="menu-des-vues" ref={cadre}>
      <button
        type="button"
        className={"dessin dore" + (neuf ? " invite" : "") + (ouvert ? " on" : "")}
        aria-label={tr("Changer de vue") + " : " + tr(ici[1])}
        aria-expanded={ouvert}
        onPointerDown={e => {
          if (e.button) return;
          // Le doigt reste au bouton : il passe ensuite sur les noms sans rien faire défiler.
          e.currentTarget.setPointerCapture(e.pointerId);
          doigt.current = { y: e.clientY, quand: Date.now(), glisse: false, etaitOuvert: ouvert };
          if (neuf) setPremier(true);
          touche();
          setOuvert(true);
        }}
        onPointerMove={e => {
          const d = doigt.current;
          if (!d) return;
          if (Math.abs(e.clientY - d.y) > 14) d.glisse = true;
          const v = sous(e);
          if (v && v != vise) sonner(false);
          setVise(v);
        }}
        onPointerUp={e => {
          const d = doigt.current,
            v = sous(e);
          doigt.current = null;
          setVise(null);
          if (v) return aller(v);
          // Tenu puis lâché ailleurs, ou touché une seconde fois : on referme. Un simple toucher laisse ouvert.
          if (d && (d.glisse || d.etaitOuvert || Date.now() - d.quand > 350)) setOuvert(false);
        }}
        onPointerCancel={() => {
          doigt.current = null;
          setVise(null);
          setOuvert(false);
        }}
        onKeyDown={e => {
          if (e.key != "Enter" && e.key != " ") return;
          e.preventDefault();
          touche();
          setOuvert(!ouvert);
        }}
        // Un lecteur d'écran ne pose pas le doigt : il clique.
        onClick={e => e.detail == 0 && setOuvert(!ouvert)}
        onContextMenu={e => e.preventDefault()}
      >
        <Picto nom={ici[2]} />
      </button>
      {ouvert && (
        <div className="menu-flottant a-droite">
          {vues.map(([v, nom, picto]) => (
            <button
              key={v}
              type="button"
              data-vue={v}
              className={(v == vise ? "vise" : "") + (v == vue ? " ici" : "")}
              aria-current={v == vue || undefined}
              onClick={() => aller(v)}
            >
              <Picto nom={picto} /> {tr(nom)}
            </button>
          ))}
          {premier && <small>{tr("Tu peux aussi rester appuyé, glisser, et lâcher.")}</small>}
        </div>
      )}
    </div>
  );
}

export function EnTeteDeListe({
  titre,
  combien,
  choix,
  valeur,
  choisir,
  cherche,
  chercher,
  ajouter,
  vues = true,
  children,
}: {
  titre: string;
  combien?: ReactNode;
  /** Ce que le titre ouvre : des playlists, ou « écoutés » et « à écouter ». */
  choix?: (readonly [cle: string, nom: string, n: number])[];
  valeur?: string;
  choisir?: (cle: string) => void;
  /** Ce qu'on tape ; null : la loupe est refermée. */
  cherche: string | null;
  chercher: (texte: string | null) => void;
  /** Ajouter ce qui est tapé. */
  ajouter?: () => void;
  /** Le dessin doré : seule la musique a plusieurs vues. */
  vues?: boolean;
  /** Les outils de cette liste. */
  children?: ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false),
    cadre = useDehors(ouvert, () => setOuvert(false));
  if (cherche != null)
    return (
      <div className="tete-de-liste recherche-ouverte">
        <Saisie
          autoFocus
          valeur={cherche}
          saisir={chercher}
          placeholder={tr("Chercher ou ajouter")}
          aria-label={tr("Chercher ou ajouter")}
          enterKeyHint="search"
          onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
        />
        {cherche.trim() && ajouter && <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>}
        <Bouton id="back" classe="dessin" aria-label={tr("Fermer la recherche")} onClick={() => chercher(null)}>
          ×
        </Bouton>
      </div>
    );
  const nom = (
    <>
      <b>{titre}</b>
      {combien != null && <em>{combien}</em>}
    </>
  );
  return (
    <div className="tete-de-liste" ref={cadre}>
      {choix && choix.length > 1 ? (
        <button type="button" className="titre-a-menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
          {nom}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 9l7 7 7-7" />
          </svg>
        </button>
      ) : (
        <h3>{nom}</h3>
      )}
      <Dessin nom={tr("Chercher ou ajouter")} picto="loupe" onClick={() => chercher("")} />
      {vues && <MenuDesVues />}
      {children}
      {ouvert && (
        <div className="menu-flottant a-gauche">
          {choix!.map(([cle, nom, n]) => (
            <button
              key={cle}
              type="button"
              className={cle == valeur ? "vise" : ""}
              aria-current={cle == valeur || undefined}
              onClick={() => {
                setOuvert(false);
                choisir?.(cle);
              }}
            >
              <span>{nom}</span>
              <em>{n}</em>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
