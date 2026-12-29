import { Fragment, type CSSProperties, type ReactNode } from "react";
import { animationChoisie } from "../../animations/pages";
import { useMouvement, useOuverture } from "../../animations/reglage";
import { Bouton, Choix, Icone } from "../../composants/Base";
import { Curseur } from "../../composants/Curseur";
import { CHOIX_DE_STYLE, FINESSES, MESURES_DE_STYLE, TEINTES } from "../../donnees/reglages";
import { apercuDePalette, couleurDeTeinte, encreSur, estClair, TEINTE_DE_DEPART } from "../../outils/couleurs";
import { arrondi } from "../../outils/dates";
import { CLES_DE_STYLE, modifier, useJournal, type Style } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { Menu } from "./Menu";

/* Tout ce qui change l'allure de l'app. Les choix et les bornes des curseurs sont dans donnees/reglages.ts. */

const changerStyle = (partie: Style) => modifier(j => void Object.assign(j, partie));

export function MenuDeChoix({ titre, apres, children }: { titre: string; apres?: () => void; children?: ReactNode }) {
  const { cle, options } = CHOIX_DE_STYLE.find(r => r.titre == titre)!,
    j = useJournal(),
    valeur = cle == "anim" ? animationChoisie(j) : ((j[cle] as string) ?? "");
  return (
    <Menu nom={titre}>
      <Choix
        options={options.map(([k, nom]) => [k, tr(nom)] as const)}
        valeur={valeur}
        choisir={v => {
          changerStyle({ [cle]: v });
          apres?.();
        }}
      />
      {children}
    </Menu>
  );
}

export function MenuDeMesure({ titre }: { titre: string }) {
  const { cle, min, max, pas, depart, unite } = MESURES_DE_STYLE.find(r => r.titre == titre)!,
    valeur = useJournal()[cle] ?? depart,
    // Les bordures se règlent en vrais pixels de l'écran, plus fins que ceux du CSS.
    finesse = cle == "bw" ? devicePixelRatio || 1 : 1;
  return (
    <Menu nom={titre}>
      <Curseur
        min={min}
        max={Math.round(max * finesse)}
        pas={pas}
        valeur={Math.round(valeur * finesse)}
        nom={tr(titre)}
        afficher={v => arrondi(v / finesse) + unite}
        bouger={v => changerStyle({ [cle]: v / finesse })}
      />
    </Menu>
  );
}

/** Une pastille à une ou plusieurs couleurs, en parts égales. */
function Pastille({
  nom,
  couleurs,
  actif,
  plus,
  choisir,
}: {
  nom: string;
  couleurs: string[];
  /** Un signe plus : la pastille ouvre d'autres couleurs. */
  plus?: boolean;
  actif: boolean;
  choisir: () => void;
}) {
  const part = 100 / couleurs.length,
    parts = couleurs.map((c, i) => `${c} ${i * part}% ${(i + 1) * part}%`).join(", ");
  return (
    <Bouton
      classe="swatch"
      actif={actif}
      aria-label={tr(nom)}
      style={{ "--fill": `conic-gradient(${parts})`, ...(plus && { color: encreSur(couleurs[0]) }) } as CSSProperties}
      onClick={choisir}
    >
      {plus && <Icone nom="Plus" />}
    </Bouton>
  );
}

export function Palette() {
  const j = useJournal(),
    { options } = CHOIX_DE_STYLE.find(r => r.cle == "pal")!;
  return (
    <Menu nom="Palette">
      <div className="chips">
        {options.map(([cle, nom]) => (
          <Pastille
            key={cle}
            nom={nom}
            couleurs={apercuDePalette(j, cle)}
            actif={(j.pal ?? "") == cle}
            plus={cle == "mono"}
            choisir={() => changerStyle({ pal: cle })}
          />
        ))}
      </div>
      {j.pal == "mono" && <CouleurUnique />}
    </Menu>
  );
}

function CouleurUnique() {
  const j = useJournal(),
    [teinteChoisie, vivacite] = j.hue ?? TEINTE_DE_DEPART;
  return (
    <>
      <div className="chips" style={{ marginTop: 14 }}>
        {TEINTES.map(([nom, t, v]) => (
          <Pastille
            key={nom}
            nom={nom}
            couleurs={[couleurDeTeinte([t, v], estClair(j))]}
            actif={teinteChoisie == t && vivacite == v}
            choisir={() => changerStyle({ hue: [t, v] })}
          />
        ))}
      </div>
      <span className="lab">{tr("Teinte")}</span>
      <Curseur
        min={0}
        max={360}
        valeur={teinteChoisie}
        nom={tr("Teinte")}
        afficher={v => v + "°"}
        bouger={t => changerStyle({ hue: [t, vivacite] })}
      />
      <span className="lab">{tr("Vivacité")}</span>
      <Curseur
        min={0}
        max={100}
        valeur={vivacite}
        nom={tr("Vivacité")}
        afficher={v => v + " %"}
        bouger={v => changerStyle({ hue: [teinteChoisie, v] })}
      />
    </>
  );
}

export function Mouvements() {
  const { rejouer } = useOuverture(),
    mouvement = useMouvement(),
    j = useJournal(),
    regles = FINESSES.filter(({ cle }) => (j[cle] ?? 100) != 100);
  return (
    <>
      {mouvement != "classique" &&
        FINESSES.map(({ cle, min, max, noms }) => (
          <Fragment key={cle}>
            <span className="lab">{tr(noms[mouvement])}</span>
            <Curseur
              min={min}
              max={max}
              pas={10}
              valeur={j[cle] ?? 100}
              nom={tr(noms[mouvement])}
              afficher={v => v + " %"}
              bouger={v => changerStyle({ [cle]: v })}
            />
          </Fragment>
        ))}
      {mouvement != "classique" && regles.length > 0 && (
        <Bouton classe="chip" style={{ marginTop: 12 }} onClick={() => changerStyle({ pn: 100, pe: 100, pv: 100 })}>
          {tr("Revenir aux réglages de départ")}
        </Bouton>
      )}
      <p>{tr("Pour l'ouverture, le Cercle et l'orbe de Raconte.")}</p>
      <Bouton onClick={rejouer}>{tr("Revoir l'ouverture")}</Bouton>
    </>
  );
}

export function Inverser() {
  const { inv } = useJournal();
  return (
    <div className="chips">
      <Bouton classe="chip" actif={!!inv} onClick={() => changerStyle({ inv: inv ? "" : "1" })}>
        {tr("Inverser plein / vide")}
      </Bouton>
    </div>
  );
}

/** Garder ses réglages d'apparence, y revenir, ou tout remettre comme au départ. */
export function MonStyle() {
  const { preset } = useJournal();
  const garder = () =>
    modifier(j => {
      j.preset = Object.fromEntries(CLES_DE_STYLE.map(cle => [cle, j[cle]]));
    });
  const appliquer = (style: Style) =>
    modifier(j => {
      for (const cle of CLES_DE_STYLE) {
        if (style[cle] == null) delete j[cle];
        else Object.assign(j, { [cle]: style[cle] });
      }
    });
  return (
    <div className="chips">
      <Bouton classe="chip" onClick={garder}>
        {tr("Enregistrer")}
      </Bouton>
      {preset && (
        <Bouton classe="chip" onClick={() => appliquer(preset)}>
          {tr("Revenir au mien")}
        </Bouton>
      )}
      <Bouton classe="chip" onClick={() => appliquer({})}>
        {tr("Réinitialiser")}
      </Bouton>
    </div>
  );
}
