import { useRef, type KeyboardEvent } from "react";
import { Bouton, teinte } from "../composants/Base";
import { echanges, useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, initiales, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { useNavigation } from "../outils/navigation";
import { Anneaux, AnneauxDeGrains } from "./Anneaux";
import { useHorloge } from "./horloge";
import { ORBITE, useAllure, type Elements } from "./allures";
import { Enso } from "./Encre";
import { Nuage, Poussiere } from "./Nuage";
import { useFinesse, useMouvement, type Mouvement } from "./reglage";
import { useZoom, vueEntiere } from "./zoom";

export interface Selection {
  /** Prénom de la personne dont la fiche est ouverte. */
  personne: string | null;
  /** Seul lien montré sur la carte. */
  lien: string | null;
  /** Fiche d'ajout en cours. */
  ajout: { nom: string; role: string; lien: string | null } | null;
}
export interface Place {
  personne: Personne;
  lien: string;
  angle: number;
  x: number;
  y: number;
}

/** Une place par personne : les liens d'un même groupe se suivent, sur autant d'anneaux que nécessaire. */
function placer(personnes: Personne[]): Place[] {
  const n = personnes.length,
    anneaux = Math.max(1, Math.ceil(n / (n > 18 ? 8 : 9)));
  return personnes.map((personne, i) => {
    const rayon = (anneaux == 2 ? 112 : 128) + (i % anneaux) * (anneaux == 2 ? 76 : 92),
      angle = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
    return { personne, lien: lienDe(personne), angle, x: Math.cos(angle) * rayon, y: Math.sin(angle) * rayon * 1.18 };
  });
}

/** Sans personne, la carte montre un cercle à remplir par lien. */
const A_REMPLIR: Personne[] = LIENS.slice(0, -1).map(lien => ({ name: "+", rel: lien }));

interface Proprietes {
  personnes: Personne[];
  selection: Selection;
  changer: (partie: Partial<Selection>) => void;
}

/** La carte : moi au centre, un lien vers chaque personne. */
export function Carte({ personnes, selection, changer }: Proprietes) {
  const { jour } = useNavigation(),
    mouvement = useMouvement(),
    { taille } = useFinesse(),
    toutes = LIENS.flatMap(lien => personnes.filter(p => lienDe(p) == lien)),
    vide = !toutes.length,
    montrees = vide ? A_REMPLIR : selection.lien ? toutes.filter(p => lienDe(p) == selection.lien) : toutes,
    places = placer(montrees),
    demiLargeur = Math.max(...places.map(p => Math.abs(p.x))) + 54,
    demiHauteur = Math.max(...places.map(p => Math.abs(p.y))) + 66,
    tailleDuNom = Math.max(12.5, Math.min(places.length > 18 ? 15 : 18, (demiLargeur * 2) / 28)),
    vus = Object.fromEntries(echanges(useJournal(), jour, 30)),
    recents = places.map(p => (vide ? 0 : (vus[p.personne.name] ?? 0)));

  const dessin = useRef<SVGSVGElement>(null),
    elements = useRef<Elements[]>([]),
    fibres = useRef<(SVGPathElement | null)[]>([]),
    { vue, zoomer, aBouge, gestes } = useZoom(dessin, demiLargeur, demiHauteur),
    allure = useAllure(mouvement, places, dessin, [demiLargeur, demiHauteur]);
  // Des fibres très fines relient les voisins d'un même groupe, comme dans un réseau de neurones.
  const voisins = places.flatMap((p, i) => (!vide && p.lien == places[i + 1]?.lien ? [i] : []));

  useHorloge(t => {
    const centres = places.map((place, i) => allure.placer(elements.current[i], place, i, t, recents[i]));
    voisins.forEach((i, n) => {
      const [x1, y1] = centres[i],
        [x2, y2] = centres[i + 1];
      fibres.current[n]?.setAttribute("d", `M${x1} ${y1}Q${(x1 + x2) * 0.4} ${(y1 + y2) * 0.4} ${x2} ${y2}`);
      const presence = Math.min(allure.presence(i), allure.presence(i + 1));
      fibres.current[n]?.setAttribute("stroke-opacity", String(Math.max(0, Math.min(1, presence)) ** 6));
    });
  });
  const element = (i: number, nom: keyof Elements) => (e: SVGElement | null) => {
    (elements.current[i] ??= {} as Elements)[nom] = e as never;
  };

  const choisir = ({ personne, lien }: Place) => {
    if (vide) changer({ ajout: { nom: "", role: "", lien }, personne: null });
    else changer({ personne: selection.personne == personne.name ? null : personne.name, ajout: null });
    requestAnimationFrame(() =>
      document.querySelector(".card")?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  };
  const toutMontrer = () => {
    vueEntiere();
    changer({ personne: null, lien: null, ajout: null });
  };
  /** Un dessin qui se comporte comme un bouton, au doigt comme au clavier. */
  const bouton = (nom: string, agir: () => void) => ({
    role: "button",
    tabIndex: 0,
    "aria-label": nom,
    onClick: () => aBouge.current || agir(),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key != "Enter" && e.key != " ") return;
      e.preventDefault();
      agir();
    },
  });

  return (
    <>
      <div className="web">
        <svg
          ref={dessin}
          viewBox={`${-demiLargeur} ${-demiHauteur} ${demiLargeur * 2} ${demiHauteur * 2}`}
          role="group"
          aria-label={tr("Carte de mon cercle")}
          style={{ touchAction: vue.echelle > 1 ? "none" : "pan-y" }}
          {...gestes}
        >
          <g transform={`translate(${vue.x} ${vue.y}) scale(${vue.echelle})`}>
            {mouvement == "jarvis" && <Poussiere largeur={demiLargeur} hauteur={demiHauteur} />}
            <circle r={ORBITE} className="orbit" />
            {voisins.map((i, n) => (
              <path
                key={"fibre " + i}
                ref={f => void (fibres.current[n] = f)}
                className="fiber"
                style={teinte(COULEURS_DES_LIENS[places[i].lien])}
              />
            ))}
            {places.map(({ lien, personne }, i) => (
              <g key={lien + personne.name} className="link" style={teinte(COULEURS_DES_LIENS[lien])}>
                <path
                  ref={element(i, "trait")}
                  className={
                    { classique: undefined, organique: "plein", encre: "plein plume", jarvis: "pixels" }[mouvement]
                  }
                  strokeWidth={mouvement == "jarvis" ? 2.2 * taille : vide ? 1.4 : 1.4 + Math.min(3, recents[i] * 0.5)}
                />
                <circle ref={element(i, "attache")} r="3.6" />
                {/* Une impulsion parcourt le lien, plus souvent si vous vous êtes parlé récemment. */}
                <circle ref={element(i, "impulsion")} r="3" />
              </g>
            ))}
            <g className="me" {...bouton(tr("Tout mon cercle"), toutMontrer)}>
              <circle r="46" className="base" />
              {mouvement == "jarvis" && <Nuage nombre={70} rayon={70} grain={1.2} />}
              {mouvement == "encre" ? (
                <Enso rayon={40} />
              ) : mouvement == "jarvis" ? (
                <AnneauxDeGrains rayon={44} grain={1.2} leger />
              ) : (
                <Anneaux rayon={44} />
              )}
              <circle r="25" className="core" />
              <text y="5">{frEn("Moi", "Me")}</text>
            </g>
            {places.map((place, i) => (
              <Noeud
                key={place.lien + place.personne.name}
                place={place}
                vide={vide}
                choisi={!vide && selection.personne == place.personne.name}
                tailleDuNom={tailleDuNom}
                mouvement={mouvement}
                element={nom => element(i, nom)}
                bouton={{
                  ...bouton(nomLu(place, vide), () => choisir(place)),
                  ...(vue.echelle == 1 && allure.gestes(i)),
                }}
              />
            ))}
          </g>
        </svg>
        {places.length > 5 && !vide && (
          <div className="zoomer">
            <Bouton aria-label={tr("Dézoomer")} onClick={() => zoomer(0.7)}>
              −
            </Bouton>
            <Bouton aria-label={tr("Zoomer")} onClick={() => zoomer(1.45)}>
              +
            </Bouton>
          </div>
        )}
      </div>
      {!vide && <Legende personnes={toutes} selection={selection} changer={changer} />}
    </>
  );
}

const nomLu = ({ personne, lien }: Place, vide: boolean) =>
  vide ? frEn("Ajouter : ", "Add: ") + nomDuLien(lien) : personne.name + ", " + nomDuLien(lien);

interface ProprietesDuNoeud {
  place: Place;
  vide: boolean;
  choisi: boolean;
  tailleDuNom: number;
  mouvement: Mouvement;
  element: (nom: keyof Elements) => (e: SVGElement | null) => void;
  bouton: object;
}
function Noeud({ place, vide, choisi, tailleDuNom, mouvement, element, bouton }: ProprietesDuNoeud) {
  const nom = place.personne.name,
    // Contours irréguliers au lieu de cercles parfaits.
    aLaMain = mouvement != "classique",
    mots = vide ? nomDuLien(place.lien).split(" ") : [nom.length > 11 ? nom.slice(0, 10) + "…" : nom];
  return (
    <g
      ref={element("noeud")}
      className={"node" + (choisi ? " on" : "") + (vide ? " ghost" : "")}
      style={teinte(COULEURS_DES_LIENS[place.lien])}
      {...bouton}
    >
      {aLaMain ? <path ref={element("corps")} className="base" /> : <circle r="23" className="base" />}
      {aLaMain ? (
        <path ref={element("halo")} className={mouvement == "jarvis" ? "halo pixels" : "halo"} />
      ) : (
        <circle r="27" className="halo" />
      )}
      <text y="5.5" className="ini">
        {vide ? "+" : initiales(nom)}
      </text>
      {mots.map((mot, i) => (
        <text key={i} y={29 + tailleDuNom + i * 13} className="cap" style={{ fontSize: tailleDuNom }}>
          {mot}
        </text>
      ))}
    </g>
  );
}

/** Les liens présents et leur nombre de personnes ; toucher n'en montre qu'un. */
function Legende({ personnes, selection, changer }: Proprietes) {
  return (
    <div className="chips legend">
      {LIENS.map(lien => {
        const n = personnes.filter(p => lienDe(p) == lien).length,
          actif = selection.lien == lien;
        const basculer = () => {
          const ouverte = personnes.find(p => p.name == selection.personne),
            nouveau = actif ? null : lien;
          vueEntiere();
          changer({ lien: nouveau, personne: ouverte && lienDe(ouverte) == nouveau ? ouverte.name : null });
        };
        return (
          n > 0 && (
            <Bouton key={lien} classe="chip" actif={actif} style={teinte(COULEURS_DES_LIENS[lien])} onClick={basculer}>
              {nomDuLien(lien)} {n}
            </Bouton>
          )
        );
      })}
    </div>
  );
}
