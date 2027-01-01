import { useMemo, useRef, type KeyboardEvent } from "react";
import { Bouton, BoutonIcone, Icone, teinte } from "../composants/Base";
import { traceDe } from "../composants/Picto";
import { useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { allerVoir, MES_PROCHES } from "../outils/navigation";
import { COULEURS_DES_LIENS, initiales, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { Anneaux, AnneauxDeGrains } from "./Anneaux";
import { useHorloge } from "./horloge";
import { ORBITE, useAllure, type Elements } from "./allures";
import { Enso } from "./Encre";
import { Nuage, Poussiere } from "./Nuage";
import { prioriteDe, tracerLePlan, type Place } from "./plan";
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
  LISIBLE = 0.62;

interface Proprietes {
  personnes: Personne[];
  selection: Selection;
  changer: (partie: Partial<Selection>) => void;
  /** Une bulle a été glissée dans la corbeille. */
  jeter: (personne: Personne) => void;
  /** On en choisit plusieurs : les noms pris. */
  choisies?: Set<string>;
  choisir: (noms: string[] | null) => void;
}

/** La carte : moi au centre, un quartier par lien, une bulle par personne. */
export function Carte({ personnes, selection, changer, jeter, choisies, choisir: prendre }: Proprietes) {
  const mouvement = useMouvement(),
    { taille } = useFinesse(),
    { noms } = useJournal(),
    places = useMemo(() => tracerLePlan(personnes, selection.lien), [personnes, selection.lien]),
    ajustement = Math.min(
      PLUS_GRAND,
      ...places.map(p => Math.min(DEMI_LARGEUR / (Math.abs(p.x) + 50), DEMI_HAUTEUR / (Math.abs(p.y) + 58))),
    ),
    dessin = useRef<SVGSVGElement>(null),
    monde = useRef<SVGGElement>(null),
    elements = useRef<Elements[]>([]),
    fibres = useRef<(SVGPathElement | null)[]>([]),
    { vue, zoomer, aBouge, onPince, gestes } = useZoom(dessin, DEMI_LARGEUR, DEMI_HAUTEUR),
    echelle = vue.echelle * ajustement,
    ajuste = useRef(ajustement),
    prise = usePrise(monde, places, place => jeter(place.personne!)),
    allure = useAllure(
      mouvement,
      places,
      monde,
      [DEMI_LARGEUR / ajustement, DEMI_HAUTEUR / ajustement],
      () => onPince() || !!prise.tenue,
    ),
    glisser = useGlissement(),
    // Beaucoup de monde vu de loin : seuls les prénoms qui comptent le plus sont écrits.
    tousLesNoms = noms == "1" || echelle > LISIBLE,
    // Lisible même quand la carte est réduite, sans devenir énorme quand on zoome.
    tailleDuNom = Math.max(9, Math.min(22, 15 / Math.sqrt(echelle)));
  // Des fibres très fines relient les voisins d'un même groupe, comme dans un réseau de neurones.
  const voisins = places.flatMap((p, i) =>
    p.personne && places[i + 1]?.personne && p.lien == places[i + 1].lien ? [i] : [],
  );

  useHorloge(t => {
    // Un nouveau rang de bulles : la carte recule en douceur.
    ajuste.current = auCalme() ? ajustement : ajuste.current + (ajustement - ajuste.current) * 0.12;
    monde.current!.setAttribute("transform", `translate(${vue.x} ${vue.y}) scale(${vue.echelle * ajuste.current})`);
    const centres = places.map((place, i) =>
      allure.placer(
        elements.current[i],
        glisser(prise.deplacer(place), place.cle == prise.tenue),
        i,
        t,
        place.personne ? prioriteDe(place.personne) * 2 - 2 : 0,
      ),
    );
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
          <g ref={monde}>
            {mouvement == "jarvis" && (
              <Poussiere largeur={DEMI_LARGEUR / ajustement} hauteur={DEMI_HAUTEUR / ajustement} />
            )}
            <circle r={ORBITE} className="orbit" />
            {voisins.map((i, n) => (
              <path
                key={"fibre " + i}
                ref={f => void (fibres.current[n] = f)}
                className="fiber"
                style={teinte(COULEURS_DES_LIENS[places[i].lien])}
              />
            ))}
            {places.map(({ cle, lien, personne }, i) => (
              <g key={cle} className={personne ? "link" : "link vers-plus"} style={teinte(COULEURS_DES_LIENS[lien])}>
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
                key={place.cle}
                place={place}
                tenue={place.cle == prise.tenue}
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
            ))}
          </g>
        </svg>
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
      className={"node" + (choisi || tenue ? " on" : "") + (personne ? "" : " ghost") + (pale ? " pale" : "")}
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
function Legende({ personnes, selection, changer, choisies, choisir }: Omit<Proprietes, "jeter">) {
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
