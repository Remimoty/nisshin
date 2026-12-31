import { Fragment, type CSSProperties } from "react";
import { animationChoisie, animerLaPage } from "../../animations/pages";
import { Embleme } from "../../animations/logos/Embleme";
import { useMouvement, useOuverture } from "../../animations/reglage";
import { Bouton, Choix, Icone } from "../../composants/Base";
import { Curseur } from "../../composants/Curseur";
import { DARUMAS } from "../../donnees/darumas";
import { CHOIX_DE_STYLE, FINESSES, MESURES_DE_STYLE, TEINTES } from "../../donnees/reglages";
import { apercuDePalette, couleurDeTeinte, encreSur, estClair, TEINTE_DE_DEPART } from "../../outils/couleurs";
import { arrondi } from "../../outils/dates";
import { CLES_DE_STYLE, modifier, useJournal, type Style } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { retenir, seRappeler } from "../../outils/memoire";
import { CLES_DES_UNIVERS, UNIVERS, universChoisi } from "../../outils/univers";
import { Bascule, Famille, Menu, Rangee, Segment } from "./Menu";

/* Tout ce qui change l'allure de l'app. Les choix et les bornes des curseurs sont dans donnees/reglages.ts. */

const changerStyle = (partie: Style) => modifier(j => void Object.assign(j, partie));

/** L'onglet Style : l'allure de Nisshin ou une autre, les couleurs, puis les détails. */
export function Apparence() {
  const j = useJournal(),
    { rejouer } = useOuverture(),
    nisshin = !j.skin && j.cad != "0";
  if (j.univOn == "1")
    return (
      <>
        <Univers />
        <Famille nom="Texte">
          <Mesure titre="Taille du texte" />
          <Bascule
            nom="Contraste renforcé"
            aide="Textes discrets et bordures plus nets. Sur la carte, rêvé et visité se distinguent aussi par leur contour."
            actif={!!j.ct}
            basculer={oui => changerStyle({ ct: oui ? "1" : "" })}
          />
        </Famille>
        <Bouton classe="btn wide" onClick={rejouer}>
          {tr("Revoir l'ouverture")}
        </Bouton>
      </>
    );
  return (
    <>
      <Univers />
      <Famille>
        <Segment
          options={[
            ["nisshin", "Nisshin"],
            ["perso", "Personnalisé"],
          ]}
          valeur={nisshin ? "nisshin" : "perso"}
          choisir={choix => {
            if ((choix == "nisshin") == nisshin) return;
            // L'autre style est gardé de côté, pour le retrouver en revenant.
            if (choix == "nisshin") retenir("style", j.skin ?? "");
            changerStyle(choix == "nisshin" ? { skin: "", cad: "" } : { skin: seRappeler("style") ?? "", cad: "0" });
          }}
        />
        {nisshin ? (
          <p>{tr("L'allure d'origine : cadres peints et décor, au rythme choisi ci-dessous.")}</p>
        ) : (
          <>
            <Rangee nom="Style">
              <ChoixDeStyle titre="Style" />
            </Rangee>
            <Bascule
              nom="Ajouter les cadres Nisshin"
              aide="Ils remplacent les bordures du style."
              actif={j.cad == "1"}
              basculer={oui => changerStyle({ cad: oui ? "1" : "0" })}
            />
          </>
        )}
        <Rangee nom="Mouvements">
          <ChoixDeStyle titre="Mouvements" />
        </Rangee>
      </Famille>
      <Famille nom="Logo et ouverture">
        <ChoixDuLogo />
      </Famille>
      <Famille nom="Couleurs">
        <Segment
          options={[
            ["", "Sombre"],
            ["light", "Clair"],
          ]}
          valeur={j.mode ?? ""}
          choisir={mode => changerStyle({ mode })}
        />
        <Rangee nom="Palette">
          <Palette />
        </Rangee>
      </Famille>
      <Famille nom="Détails">
        <Menu nom="Particules et vitesse">
          <Finesses />
        </Menu>
        <Menu nom="Texte" valeur={nomDuChoix(j, "Police")}>
          <ChoixDeStyle titre="Police" />
          <Mesure titre="Taille du texte" />
          <Mesure titre="Épaisseur du texte" />
          <Bascule
            nom="Contraste renforcé"
            aide="Textes discrets et bordures plus nets. Sur la carte, rêvé et visité se distinguent aussi par leur contour."
            actif={!!j.ct}
            basculer={oui => changerStyle({ ct: oui ? "1" : "" })}
          />
        </Menu>
        <Menu nom="Formes et bordures" valeur={nomDuChoix(j, "Angles")}>
          <span className="lab">{tr("Angles")}</span>
          <ChoixDeStyle titre="Angles" />
          <span className="lab">{tr("Couleur des bordures")}</span>
          <ChoixDeStyle titre="Couleur des bordures" />
          <Mesure titre="Épaisseur des bordures" />
          <Mesure titre="Opacité des tuiles" />
          <Bascule
            nom="Inverser plein / vide"
            actif={!!j.inv}
            basculer={oui => changerStyle({ inv: oui ? "1" : "" })}
          />
        </Menu>
        <Menu nom="Animation entre les pages" valeur={nomDuChoix(j, "Animation entre les pages")}>
          <ChoixDeStyle titre="Animation entre les pages" apres={() => requestAnimationFrame(() => animerLaPage(1))} />
        </Menu>
        <Menu nom="Mon style">
          <MonStyle />
        </Menu>
      </Famille>
    </>
  );
}

/** Un seul interrupteur : éteint, tout ce qui est plus bas revient tel quel. */
function Univers() {
  const j = useJournal(),
    allume = j.univOn == "1",
    choisi = universChoisi(j);
  return (
    <Famille nom="Univers">
      <Bascule
        nom="Changer d'univers"
        aide="Cinq façons de redessiner toute l'app, avec les mêmes écrans et les mêmes données. Éteins, et tu retrouves la tienne telle quelle."
        actif={allume}
        basculer={oui =>
          modifier(j => {
            if (oui) j.univOn = "1";
            else delete j.univOn;
          })
        }
      />
      {allume && (
        <div className="cartes-d-univers">
          {CLES_DES_UNIVERS.map(cle => {
            const { nom, dit, apercu } = UNIVERS[cle];
            return (
              <Bouton
                key={cle}
                classe={"carte-" + cle}
                actif={choisi == cle}
                style={{ background: apercu[0], color: apercu[1], "--accent": apercu[2] } as CSSProperties}
                onClick={() => modifier(j => void (j.univ = cle))}
              >
                <b>{tr(nom)}</b>
                <small>{tr(dit)}</small>
                <i aria-hidden="true" />
              </Bouton>
            );
          })}
        </div>
      )}
    </Famille>
  );
}

const LOGOS = [
  ["", "L'éveil"],
  ["daruma", "Daruma"],
  ["origine", "D'origine"],
];

/** L'emblème de l'app, qui décide aussi de l'animation d'ouverture. */
function ChoixDuLogo() {
  const { logo = "", dar = "" } = useJournal(),
    { rejouer } = useOuverture(),
    choisi = DARUMAS.find(d => d.cle == dar) ?? DARUMAS[0];
  return (
    <>
      <div className="logos">
        {LOGOS.map(([cle, nom]) => (
          <Bouton key={cle} classe="" actif={logo == cle} onClick={() => changerStyle({ logo: cle })}>
            <Embleme logo={cle} dar={dar} />
            {tr(nom)}
          </Bouton>
        ))}
      </div>
      {logo == "daruma" && (
        <>
          <div className="teintes-de-daruma">
            {DARUMAS.map(d => (
              <Bouton
                key={d.cle}
                classe=""
                actif={d == choisi}
                aria-label={tr(d.nom)}
                style={{ background: d.teintes[0] }}
                onClick={() => changerStyle({ dar: d.cle })}
              />
            ))}
          </div>
          <p>
            {tr(choisi.nom)} · {tr(choisi.sens)}
          </p>
        </>
      )}
      <Bouton style={{ marginTop: 12 }} onClick={rejouer}>
        {tr("Revoir l'ouverture")}
      </Bouton>
    </>
  );
}

const choixDe = (titre: string) => CHOIX_DE_STYLE.find(r => r.titre == titre)!;
const valeurDe = (j: Style, cle: keyof Style) => (cle == "anim" ? animationChoisie(j) : ((j[cle] as string) ?? ""));
/** Le choix en cours, à montrer sans ouvrir le menu. */
function nomDuChoix(j: Style, titre: string) {
  const { cle, options } = choixDe(titre);
  return tr(options.find(([k]) => k == valeurDe(j, cle))?.[1] ?? "");
}

function ChoixDeStyle({ titre, apres }: { titre: string; apres?: () => void }) {
  const { cle, options } = choixDe(titre);
  return (
    <Choix
      options={options.map(([k, nom]) => [k, tr(nom)] as const)}
      valeur={valeurDe(useJournal(), cle)}
      choisir={v => {
        changerStyle({ [cle]: v });
        apres?.();
      }}
    />
  );
}

function Mesure({ titre }: { titre: string }) {
  const { cle, min, max, pas, depart, unite } = MESURES_DE_STYLE.find(r => r.titre == titre)!,
    valeur = useJournal()[cle] ?? depart,
    // Les bordures se règlent en vrais pixels de l'écran, plus fins que ceux du CSS.
    finesse = cle == "bw" ? devicePixelRatio || 1 : 1;
  return (
    <>
      <span className="lab">{tr(titre)}</span>
      <Curseur
        min={min}
        max={Math.round(max * finesse)}
        pas={pas}
        valeur={Math.round(valeur * finesse)}
        nom={tr(titre)}
        afficher={v => arrondi(v / finesse) + unite}
        bouger={v => changerStyle({ [cle]: v / finesse })}
      />
    </>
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

function Palette() {
  const j = useJournal(),
    { options } = CHOIX_DE_STYLE.find(r => r.cle == "pal")!;
  return (
    <>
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
    </>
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

/** Quantité, taille, vitesse : les noms dépendent du mouvement choisi. */
function Finesses() {
  const mouvement = useMouvement(),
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
      <p>{tr("Pour le Cercle, l'orbe de Raconte, et l'ouverture du logo d'origine.")}</p>
    </>
  );
}

/** Garder ses réglages d'apparence, y revenir, ou tout remettre comme au départ. */
function MonStyle() {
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
