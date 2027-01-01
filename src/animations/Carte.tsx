import { useMemo, useRef, type KeyboardEvent } from "react";
import { descendDe, familleDe, MOI } from "../outils/famille";
import { Bouton, BoutonIcone, Icone, teinte } from "../composants/Base";
import { traceDe } from "../composants/Picto";
import { useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { allerVoir, MES_PROCHES } from "../outils/navigation";
import { COULEURS_DES_LIENS, initiales, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { Anneaux, AnneauxDeGrains } from "./Anneaux";
import { tracerLesEtages, type Cadre } from "./etages";
import { auPlusFluide, useHorloge } from "./horloge";
import { ORBITE, useAllure, type Elements } from "./allures";
import { Enso } from "./Encre";
import { Nuage, Poussiere } from "./Nuage";
import { ETIREMENT, prioriteDe, tracerLePlan, type Place } from "./plan";
import { usePrise } from "./prise";
import { auCalme, useFinesse, useMouvement, type Mouvement } from "./reglage";
import { PLUS_PRES, useZoom, vueEntiere } from "./zoom";

export interface Selection {
  /** Prénom de la personne dont la fiche est ouverte. */
  personne: string | null;
  /** Seul lien montré sur la carte. */
  lien: string | null;
  /** Fiche d'ajout en cours. */
  ajout: Partial<Personne> | null;
}

/** Le cadre ne change jamais de taille : c'est la carte qui se réduit pour y tenir. */
const DEMI_LARGEUR = 215,
  DEMI_HAUTEUR = 310,
  /** Peu de monde : la carte s'agrandit un peu pour remplir le cadre. */
  PLUS_GRAND = 1.25,
  /** Échelle à partir de laquelle tous les prénoms se lisent. */
  LISIBLE = 0.62,
  /** De loin à gauche, de près à droite ; entre les deux, les bulles glissent vers leur étage. */
  CRANS = [1.3, 1.6] as const,
  /** La bulle tenue est sur une autre à cette distance, dans le repère de la carte. */
  DESSUS = 40,
  /** Lâcher en plein sur quelqu'un passe avant « entre les deux ». */
  EN_PLEIN = 14,
  /** Jusqu'où l'on est « sous » un couple. */
  DESSOUS = 56,
  ENTRE = "entre|",
  /** Les noms des étages passent par-dessus les liens, leurs lignes dessous. */
  NOMS = 100;
/** De 0, de loin, à 1, chacun à son étage. */
const approche = (echelle: number) => {
  const v = Math.max(0, Math.min(1, (echelle - 1.08) / (CRANS[1] - 0.06 - 1.08)));
  return v * v * (3 - 2 * v);
};
const entre = (a: number, b: number, q: number) => a + (b - a) * q;

interface Proprietes {
  personnes: Personne[];
  selection: Selection;
  changer: (partie: Partial<Selection>) => void;
  /** Une bulle a été glissée dans la corbeille. */
  jeter: (personne: Personne) => void;
  /** Une bulle a été lâchée sur une autre, ou sur moi. */
  relier: (a: string, b: string) => void;
  /** Lâchée entre deux parents, ou juste en dessous : leur enfant. */
  enfanter: (enfant: string, parents: string[]) => void;
  /** On en choisit plusieurs : les noms pris. */
  choisies?: Set<string>;
  choisir: (noms: string[] | null) => void;
}

/** La carte : moi au centre, un quartier par lien, une bulle par personne. */
export function Carte({
  personnes,
  selection,
  changer,
  jeter,
  relier,
  enfanter,
  choisies,
  choisir: prendre,
}: Proprietes) {
  const mouvement = useMouvement(),
    { taille } = useFinesse(),
    j = useJournal(),
    { noms } = j,
    // Un seul groupe montré : pas d'étages, seulement ces gens-là.
    famille = useMemo(() => familleDe(j), [j.people, j.moi]),
    enEtages = useMemo(
      () => (selection.lien ? null : tracerLesEtages(personnes, famille)),
      [personnes, selection.lien, famille],
    ),
    places = useMemo(
      () => enEtages?.places ?? tracerLePlan(personnes, selection.lien),
      [enEtages, personnes, selection.lien],
    ),
    milieu = (q: number, cote: keyof Cadre) => (enEtages ? entre(enEtages.loin[cote], enEtages.pres[cote], q) : 0),
    ajustement = Math.min(
      PLUS_GRAND,
      ...(enEtages ? [DEMI_LARGEUR / enEtages.loin.l, DEMI_HAUTEUR / enEtages.loin.h] : []),
      ...(enEtages ? [] : places).map(p =>
        Math.min(DEMI_LARGEUR / (Math.abs(p.x) + 50), DEMI_HAUTEUR / (Math.abs(p.y) + 58)),
      ),
    ),
    dessin = useRef<SVGSVGElement>(null),
    monde = useRef<SVGGElement>(null),
    elements = useRef<Elements[]>([]),
    fibres = useRef<(SVGPathElement | null)[]>([]),
    alliances = useRef<(SVGPathElement | null)[]>([]),
    entreDeux = useRef<(SVGCircleElement | null)[]>([]),
    sols = useRef<(SVGGElement | null)[]>([]),
    orbite = useRef<SVGCircleElement>(null),
    /** Où en est chaque bulle, à cet instant : ses proches y accrochent leur lien. */
    centres = useRef(new Map<string, readonly [number, number]>()),
    /** La place d'une bulle dans le cadre, hors zoom, à cette échelle. */
    dansLeCadre = ({ x, y, pres }: Place, echelle: number) => {
      const q = approche(echelle);
      return [
        (entre(x, pres?.x ?? x, q) - milieu(q, "x")) * ajustement,
        (entre(y, pres?.y ?? y, q) - milieu(q, "y")) * ajustement,
      ] as const;
    },
    { vue, zoomer, aBouge, onPince, touche, gestes } = useZoom(dessin, DEMI_LARGEUR, DEMI_HAUTEUR, {
      ...(enEtages && {
        crans: CRANS,
        etendue: echelle => {
          const q = approche(echelle),
            reste = (taille: number, demi: number) =>
              Math.max(taille * ajustement * echelle - demi, demi * (echelle - 1) * 0.4) + 1;
          return [reste(milieu(q, "l"), DEMI_LARGEUR), reste(milieu(q, "h"), DEMI_HAUTEUR)] as const;
        },
        glissement: (avant, echelle, foyer) => {
          let mieux = Infinity,
            dx = 0,
            dy = 0;
          for (const p of places) {
            const [x0, y0] = dansLeCadre(p, avant.echelle),
              loin = Math.hypot(avant.x + x0 * avant.echelle - foyer.x, avant.y + y0 * avant.echelle - foyer.y);
            if (loin >= mieux) continue;
            mieux = loin;
            const [x1, y1] = dansLeCadre(p, echelle);
            [dx, dy] = [(x1 - x0) * echelle, (y1 - y0) * echelle];
          }
          return [dx, dy] as const;
        },
      }),
    }),
    /** La vue telle qu'elle est montrée : elle rejoint celle qu'on a demandée en douceur, sauf sous les doigts. */
    douce = useRef(vue),
    echelle = vue.echelle * ajustement,
    ajuste = useRef(ajustement),
    prise = usePrise(
      monde,
      places,
      place => jeter(place.personne!),
      (x, y, tenue) => {
        let mieux = DESSUS,
          qui: string | null = null;
        const la = ({ a, b }: { a: string; b: string }) =>
          [a, b].map(cle => (cle == MOI ? ([0, 0] as const) : (centres.current.get(cle) ?? [Infinity, 0])));
        for (const p of places) {
          const [cx, cy] = centres.current.get(p.cle) ?? [Infinity, 0],
            loin = Math.hypot(cx - x, cy - y);
          if (p.cle == tenue || !(p.personne || p.tronc) || loin >= mieux) continue;
          mieux = loin;
          qui = p.tronc ? MOI : p.cle;
        }
        if (!qui && Math.hypot(x, y) < DESSUS) qui = MOI;
        if (qui && mieux < EN_PLEIN) return qui;
        // Entre les deux d'un couple, ou juste en dessous : leur enfant. L'étage suivant est tout près : le plus proche du doigt l'emporte.
        const enfant = nomDeCle(tenue);
        for (const c of enEtages?.couples ?? []) {
          const [[x1, y1], [x2, y2]] = la(c),
            [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2],
            loin = Math.hypot(x - mx, y - Math.max(my, Math.min(my + DESSOUS, y)));
          if (loin > DESSUS || (loin >= mieux && ![c.a, c.b].includes(qui ?? ""))) continue;
          if ([c.a, c.b].includes(tenue) || [c.a, c.b].some(cle => descendDe(famille, nomDeCle(cle), enfant))) continue;
          mieux = loin;
          qui = ENTRE + c.a + ENTRE + c.b;
        }
        return qui;
      },
      (place, cible) =>
        cible.startsWith(ENTRE)
          ? enfanter(place.personne!.name, cible.split(ENTRE).slice(1).map(nomDeCle))
          : relier(place.personne!.name, nomDeCle(cible)),
    ),
    nomDeCle = (cle: string) => places.find(p => p.cle == cle)?.personne?.name ?? MOI,
    direLaCible = (qui: string, cible: string | null) => {
      if (!cible) return tr("Lâche-la sur quelqu'un, ou entre deux parents");
      const noms = (cible.startsWith(ENTRE) ? cible.split(ENTRE).slice(1) : [cible])
        .map(nomDeCle)
        .map(n => (n == MOI ? frEn("toi", "you") : n));
      return noms[1]
        ? frEn(`${qui} : l'enfant de ${noms[0]} et ${noms[1]}`, `${qui}: child of ${noms[0]} and ${noms[1]}`)
        : frEn(`Relier ${qui} à ${noms[0]}`, `Link ${qui} to ${noms[0]}`);
    },
    allure = useAllure(
      mouvement,
      places,
      monde,
      () => {
        const q = approche(douce.current.echelle),
          [l, h] = [DEMI_LARGEUR / ajustement, DEMI_HAUTEUR / ajustement];
        return [
          Math.max(l, milieu(q, "l") + 60),
          Math.max(h, milieu(q, "h") + 60),
          milieu(q, "x"),
          milieu(q, "y"),
        ] as const;
      },
      () => onPince() || !!prise.tenue,
    ),
    glisser = useGlissement(),
    // Beaucoup de monde vu de loin : seuls les prénoms qui comptent le plus sont écrits.
    tousLesNoms = noms == "1" || echelle > LISIBLE,
    // Lisible même quand la carte est réduite, sans devenir énorme quand on zoome.
    tailleDuNom = Math.max(9, Math.min(22, 15 / Math.sqrt(echelle)));
  // Des fibres très fines relient les voisins d'un même groupe, comme dans un réseau de neurones.
  const voisins = places.flatMap((p, i) =>
    !enEtages && p.personne && places[i + 1]?.personne && p.lien == places[i + 1].lien ? [i] : [],
  );

  useHorloge(t => {
    // Un nouveau rang de bulles : la carte recule en douceur.
    ajuste.current = auCalme() ? ajustement : ajuste.current + (ajustement - ajuste.current) * 0.12;
    const d = douce.current,
      suit = !enEtages || auCalme() || touche() ? 1 : 0.2,
      enRoute = Math.abs(vue.echelle - d.echelle) > 0.002 || Math.hypot(vue.x - d.x, vue.y - d.y) > 0.3;
    if (enRoute && suit < 1) auPlusFluide(200);
    douce.current = enRoute
      ? { echelle: entre(d.echelle, vue.echelle, suit), x: entre(d.x, vue.x, suit), y: entre(d.y, vue.y, suit) }
      : vue;
    const { echelle: e, x: vx, y: vy } = douce.current,
      q = enEtages ? approche(e) : 0,
      k = e * ajuste.current,
      [mx, my] = [milieu(q, "x"), milieu(q, "y")];
    monde.current!.setAttribute("transform", `translate(${vx} ${vy}) scale(${k}) translate(${-mx} ${-my})`);
    enEtages?.etages.forEach(({ y }, i) => {
      for (const sol of [sols.current[i], sols.current[i + NOMS]]) {
        sol?.setAttribute("transform", `translate(0 ${vy + (y - my) * k})`);
        sol?.setAttribute("opacity", String(q));
      }
    });
    orbite.current!.setAttribute("opacity", String(1 - q));
    const ici = places.map((place, i) => {
      const tenue = place.cle == prise.tenue,
        g = glisser(prise.deplacer(place), tenue);
      let p = g;
      if (enEtages && !tenue && g.pres)
        p = { ...g, x: entre(g.x, g.pres.x, q), y: entre(g.y, g.pres.y, q), calme: place.tronc ? 1 : q };
      // Son lien part de moi vers l'endroit où elle est, pas vers celui où elle était de loin.
      if (enEtages && !place.parente) p = { ...p, angle: Math.atan2(p.y / ETIREMENT, p.x) };
      if (place.tronc) p = { ...p, x: 0, y: 0 };
      if (place.sources?.length) {
        const points = place.sources.map((cle): readonly [number, number] => {
          if (cle == MOI) return [0, 0];
          const deja = centres.current.get(cle);
          if (deja) return deja;
          // À la toute première image, personne n'a encore de place.
          const la = places.find(x => x.cle == cle);
          return la ? [entre(la.x, la.pres?.x ?? la.x, q), entre(la.y, la.pres?.y ?? la.y, q)] : [0, 0];
        });
        p = {
          ...p,
          origine: [
            points.reduce((s, x) => s + x[0], 0) / points.length,
            points.reduce((s, x) => s + x[1], 0) / points.length,
          ],
        };
      }
      const centre = allure.placer(
        elements.current[i],
        p,
        i,
        t,
        place.personne ? prioriteDe(place.personne) * 2 - 2 : place.tronc ? 3 : 0,
      );
      centres.current.set(place.cle, centre);
      return centre;
    });
    enEtages?.couples.forEach(({ a, b }, i) => {
      const [x1, y1] = a == MOI ? [0, 0] : (centres.current.get(a) ?? [0, 0]),
        [x2, y2] = b == MOI ? [0, 0] : (centres.current.get(b) ?? [0, 0]);
      alliances.current[i]?.setAttribute("d", `M${x1} ${y1}L${x2} ${y2}`);
      entreDeux.current[i]?.setAttribute("transform", `translate(${(x1 + x2) / 2} ${(y1 + y2) / 2 + 8})`);
    });
    voisins.forEach((i, n) => {
      const [x1, y1] = ici[i],
        [x2, y2] = ici[i + 1];
      fibres.current[n]?.setAttribute("d", `M${x1} ${y1}Q${(x1 + x2) * 0.4} ${(y1 + y2) * 0.4} ${x2} ${y2}`);
      const presence = Math.min(allure.presence(i), allure.presence(i + 1));
      fibres.current[n]?.setAttribute("stroke-opacity", String(Math.max(0, Math.min(1, presence)) ** 6));
    });
  });
  const element = (i: number, nom: keyof Elements) => (e: SVGElement | null) => {
    (elements.current[i] ??= {} as Elements)[nom] = e as never;
  };

  const choisir = ({ personne, lien }: Place) =>
    choisies
      ? personne && prendre([personne.name])
      : changer(personne ? { personne: personne.name, ajout: null } : { ajout: { rel: lien }, personne: null });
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
          viewBox={`${-DEMI_LARGEUR} ${-DEMI_HAUTEUR} ${DEMI_LARGEUR * 2} ${DEMI_HAUTEUR * 2}`}
          role="group"
          aria-label={tr("Carte de mon cercle")}
          {...gestes}
          onPointerDown={e => {
            gestes.onPointerDown(e);
            // Une bulle qu'on choisit ne se décroche pas.
            if (!choisies) prise.commencer(e, () => (aBouge.current = true));
          }}
          onPointerMove={e => prise.suivre(e) || gestes.onPointerMove(e)}
          onPointerUp={e => {
            prise.lacher(e);
            gestes.onPointerUp(e);
          }}
          onPointerCancel={e => {
            prise.lacher(e);
            gestes.onPointerCancel(e);
          }}
          onContextMenu={e => e.preventDefault()}
        >
          <g className="sols" aria-hidden="true">
            {enEtages?.etages.map(({ y }, i) => (
              <g key={y} ref={g => void (sols.current[i] = g)} opacity="0">
                <path d={`M${-DEMI_LARGEUR} 0H${DEMI_LARGEUR}`} />
              </g>
            ))}
          </g>
          <g ref={monde}>
            {mouvement == "jarvis" && (
              <Poussiere largeur={DEMI_LARGEUR / ajustement} hauteur={DEMI_HAUTEUR / ajustement} />
            )}
            <circle ref={orbite} r={ORBITE} className="orbit" />
            {voisins.map((i, n) => (
              <path
                key={"fibre " + i}
                ref={f => void (fibres.current[n] = f)}
                className="fiber"
                style={teinte(COULEURS_DES_LIENS[places[i].lien])}
              />
            ))}
            {enEtages?.couples.map(({ a, b, fini }, i) => (
              <path
                key={a + b}
                ref={p => void (alliances.current[i] = p)}
                className={"alliance" + (fini ? " finie" : "")}
              />
            ))}
            {places.map(({ cle, lien, personne, tronc, sources, paleur }, i) => (
              <g
                key={cle}
                className={
                  "link" + (personne || tronc ? "" : " vers-plus") + (sources && !sources.length ? " sans-lien" : "")
                }
                style={teinte(COULEURS_DES_LIENS[lien], paleur ? { opacity: paleur } : undefined)}
              >
                <path
                  ref={element(i, "trait")}
                  className={
                    { classique: undefined, organique: "plein", encre: "plein plume", jarvis: "pixels" }[mouvement]
                  }
                  strokeWidth={mouvement == "jarvis" ? 2.2 * taille : personne ? 0.8 + prioriteDe(personne) * 0.6 : 1.2}
                />
                <circle ref={element(i, "attache")} r="3.6" />
                {/* Une impulsion parcourt le lien, plus vite pour les plus importants. */}
                <circle ref={element(i, "impulsion")} r="3" />
              </g>
            ))}
            {prise.tenue &&
              enEtages?.couples.map(({ a, b }, i) => (
                <circle
                  key={a + b}
                  ref={c => void (entreDeux.current[i] = c)}
                  className={"entre-deux" + (prise.cible == ENTRE + a + ENTRE + b ? " visee" : "")}
                  r="11"
                />
              ))}
            <g className={"me" + (prise.cible == MOI ? " visee" : "")} {...bouton(tr("Tout mon cercle"), toutMontrer)}>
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
            {places.map(
              (place, i) =>
                place.tronc || (
                  <Noeud
                    key={place.cle}
                    place={place}
                    tenue={place.cle == prise.tenue}
                    visee={place.cle == prise.cible}
                    choisi={!!place.personne && selection.personne == place.personne.name}
                    tailleDuNom={tailleDuNom / place.taille}
                    // De près, il y a la place d'en dire plus.
                    nomme={tousLesNoms || !place.personne || prioriteDe(place.personne) == 3}
                    detaille={echelle > 1.7}
                    prise={choisies && !!place.personne && choisies.has(place.personne.name)}
                    pale={!!choisies && !(place.personne && choisies.has(place.personne.name))}
                    mouvement={mouvement}
                    element={nom => element(i, nom)}
                    bouton={{
                      ...bouton(nomLu(place), () => choisir(place)),
                      ...(vue.echelle == 1 && place.personne && allure.gestes(i)),
                    }}
                  />
                ),
            )}
          </g>
          <g className="sols" aria-hidden="true">
            {enEtages?.etages.map(({ y, nom }, i) => (
              <g key={y} ref={g => void (sols.current[i + NOMS] = g)} opacity="0">
                <text x={6 - DEMI_LARGEUR} y={-38 * Math.max(1, echelle * 0.9)}>
                  {nom}
                </text>
              </g>
            ))}
          </g>
        </svg>
        {prise.tenue && <p className="vers-qui">{direLaCible(nomDeCle(prise.tenue), prise.cible)}</p>}
        {prise.tenue && (
          <div ref={prise.corbeille} className={"corbeille" + (prise.surLaCorbeille ? " pleine" : "")}>
            <Icone nom="Effacer" />
          </div>
        )}
        <div className="zoomer">
          {(vue.echelle > 1 || selection.lien) && (
            <BoutonIcone icone="Recentrer" nom={tr("Tout revoir")} onClick={toutMontrer} />
          )}
          {/* Déjà au plus large, il n'y a rien à dézoomer ; au plus près, rien à zoomer. */}
          {vue.echelle > 1 && (
            <Bouton aria-label={tr("Dézoomer")} onClick={() => zoomer(0.6)}>
              −
            </Bouton>
          )}
          <Bouton disabled={vue.echelle >= PLUS_PRES} aria-label={tr("Zoomer")} onClick={() => zoomer(1.7)}>
            +
          </Bouton>
        </div>
      </div>
      <Legende {...{ personnes, selection, changer, choisies }} choisir={prendre} />
    </>
  );
}

/** Quand une personne arrive ou part, les autres rejoignent leur nouvelle place en glissant. */
function useGlissement() {
  const ici = useRef(new Map<string, Place>());
  /** direct : sans glisser, pour ce qui suit le doigt. */
  return (but: Place, direct: boolean): Place => {
    const avant = ici.current.get(but.cle);
    if (!avant || direct || auCalme()) {
      ici.current.set(but.cle, but);
      return but;
    }
    const vers = (a: number, b: number) => a + (b - a) * 0.12,
      // Au plus court autour du cercle.
      tour = Math.atan2(Math.sin(but.angle - avant.angle), Math.cos(but.angle - avant.angle)),
      place = {
        ...but,
        angle: avant.angle + tour * 0.12,
        x: vers(avant.x, but.x),
        y: vers(avant.y, but.y),
        taille: vers(avant.taille, but.taille),
        ...(but.pres && {
          pres: avant.pres ? { x: vers(avant.pres.x, but.pres.x), y: vers(avant.pres.y, but.pres.y) } : but.pres,
        }),
      };
    ici.current.set(but.cle, place);
    return place;
  };
}

const nomLu = ({ personne, lien }: Place) =>
  personne ? personne.name + ", " + nomDuLien(lien) : frEn("Ajouter : ", "Add: ") + nomDuLien(lien);

interface ProprietesDuNoeud {
  place: Place;
  choisi: boolean;
  /** Décrochée, elle suit le doigt. */
  tenue: boolean;
  /** Celle qu'on tient est au-dessus d'elle. */
  visee: boolean;
  tailleDuNom: number;
  /** Son prénom est écrit. */
  nomme: boolean;
  detaille: boolean;
  /** Parmi ceux qu'on a choisis ; pale : on choisit, et elle n'en est pas. */
  prise?: boolean;
  pale: boolean;
  mouvement: Mouvement;
  element: (nom: keyof Elements) => (e: SVGElement | null) => void;
  bouton: object;
}
function Noeud({
  place,
  tenue,
  visee,
  choisi,
  tailleDuNom,
  nomme,
  detaille,
  prise,
  pale,
  mouvement,
  element,
  bouton,
}: ProprietesDuNoeud) {
  const { personne, lien, taille } = place,
    dessin = traceDe(personne?.ico),
    // Contours irréguliers au lieu de cercles parfaits.
    aLaMain = mouvement != "classique",
    // Le petit « + » d'un groupe déjà peuplé se passe de nom : sa couleur suffit.
    mots = !nomme
      ? []
      : personne
        ? [personne.name.length > 11 && !detaille ? personne.name.slice(0, 10) + "…" : personne.name]
        : taille < 1
          ? []
          : nomDuLien(lien).split(" ");
  return (
    <g
      ref={element("noeud")}
      className={
        "node" +
        (choisi || tenue ? " on" : "") +
        (personne ? "" : " ghost") +
        (pale ? " pale" : "") +
        (visee ? " visee" : "")
      }
      aria-pressed={prise}
      data-cle={place.cle}
      style={teinte(COULEURS_DES_LIENS[lien])}
      {...bouton}
    >
      {/* Le petit « + » se touche plus largement qu'il ne se voit. */}
      {!personne && <circle r={24 / taille} fill="transparent" />}
      {aLaMain ? <path ref={element("corps")} className="base" /> : <circle r="23" className="base" />}
      {aLaMain ? (
        <path ref={element("halo")} className={mouvement == "jarvis" ? "halo pixels" : "halo"} />
      ) : (
        <circle r="27" className="halo" />
      )}
      {personne?.img ? (
        <image href={personne.img} x="-21" y="-21" width="42" height="42" className="photo" />
      ) : dessin ? (
        <svg x="-12" y="-12" width="24" height="24" viewBox="0 0 24 24" className="dessin">
          <g dangerouslySetInnerHTML={{ __html: dessin }} />
        </svg>
      ) : (
        <text
          y={personne?.ico ? 8.5 : personne ? 5.5 : 9}
          className={personne?.ico ? "ico" : personne ? "ini" : "plus"}
        >
          {personne ? (personne.ico ?? initiales(personne.name)) : "+"}
        </text>
      )}
      {mots.map((mot, i) => (
        <text key={i} y={29 + tailleDuNom + i * tailleDuNom * 0.95} className="cap" style={{ fontSize: tailleDuNom }}>
          {mot}
        </text>
      ))}
      {prise && (
        <g className="coche" transform={`translate(19 -19) scale(${0.9 / taille})`}>
          <circle r="11" />
          <path d="M-4.500 .3 -1.300 3.500 4.700-3.300" />
        </g>
      )}
      {detaille && personne?.role && (
        <text y={29 + tailleDuNom * 2} className="cap role" style={{ fontSize: tailleDuNom * 0.75 }}>
          {personne.role}
        </text>
      )}
    </g>
  );
}

/** Les liens présents et leur nombre de personnes ; toucher n'en montre qu'un. */
function Legende({
  personnes,
  selection,
  changer,
  choisies,
  choisir,
}: Omit<Proprietes, "jeter" | "relier" | "enfanter">) {
  return (
    <div className="legend">
      {!choisies && (
        <Bouton classe="chip" onClick={() => changer({ ajout: { rel: selection.lien ?? undefined }, personne: null })}>
          {tr("+ Ajouter quelqu’un")}
        </Bouton>
      )}
      {personnes.length < 5 && (
        <Bouton classe="chip" onClick={() => allerVoir(MES_PROCHES)}>
          {tr("Présenter mes proches")}
        </Bouton>
      )}
      {LIENS.map(lien => {
        const siens = personnes.filter(p => lienDe(p) == lien),
          n = siens.length,
          actif = choisies ? n > 0 && siens.every(p => choisies.has(p.name)) : selection.lien == lien;
        const basculer = () => {
          // Tout le groupe, d'un toucher.
          if (choisies) return choisir(siens.map(p => p.name));
          vueEntiere();
          changer({ lien: actif ? null : lien, personne: null });
        };
        return (
          n > 0 && (
            <Bouton key={lien} classe="chip" actif={actif} style={teinte(COULEURS_DES_LIENS[lien])} onClick={basculer}>
              {nomDuLien(lien)} {n}
            </Bouton>
          )
        );
      })}
      {!choisies && personnes.length > 1 && (
        <Bouton classe="chip" onClick={() => choisir([])}>
          {tr("Choisir")}
        </Bouton>
      )}
    </div>
  );
}
