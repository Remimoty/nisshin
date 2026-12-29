import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { animerLaPage } from "../animations/pages";
import { useOuverture } from "../animations/reglage";
import { Bouton, Choix, LienExterne, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { CHOIX_DE_STYLE, MESURES_DE_STYLE, TEINTES } from "../donnees/reglages";
import { apercuDePalette, couleurDeTeinte, estClair, TEINTE_DE_DEPART } from "../outils/couleurs";
import { arrondi } from "../outils/dates";
import { CLES_DE_STYLE, journal, modifier, remplacer, useJournal, type Style } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { adresseDePlaylist } from "../outils/musique";
import { REGLAGES } from "../outils/navigation";
import { lireSauvegarde } from "../outils/nettoyage";
import { DANS_L_APP, telephone } from "../outils/telephone";
import { direMessage } from "../outils/voix";
import { AgendaGoogle, VilleDeLaMeteo } from "./reglages/Meteo";
import { AppliRecentes, Verrou } from "./reglages/Protection";
import { CopieDuJournal, MotDePasseDeLaCopie } from "./reglages/Sauvegarde";

/** Tous les réglages, en menus dépliants regroupés par famille. */
export function Reglages() {
  useJournal();
  return (
    <>
      <EnTete page={REGLAGES} />
      <Famille nom="Moi">
        <Menu nom="Prénom">
          <Prenom />
        </Menu>
      </Famille>
      <Famille nom="Apparence">
        <MenuDeChoix titre="Mode" />
        <MenuDeChoix titre="Style" />
        <Palette />
        <MenuDeChoix titre="Police" />
        <MenuDeMesure titre="Taille du texte" />
        <MenuDeMesure titre="Épaisseur du texte" />
        <MenuDeChoix titre="Animation entre les pages" apres={() => requestAnimationFrame(() => animerLaPage(1))} />
        <MenuDeChoix titre="Mouvements">
          <Mouvements />
        </MenuDeChoix>
      </Famille>
      <Famille nom="Formes">
        <MenuDeChoix titre="Angles" />
        <MenuDeChoix titre="Couleur des bordures" />
        <MenuDeMesure titre="Épaisseur des bordures" />
        <MenuDeMesure titre="Opacité des tuiles" />
        <Menu nom="Sélection">
          <Inverser />
        </Menu>
      </Famille>
      <Famille nom="Musique">
        <Menu nom="Ma playlist">
          <Playlist />
        </Menu>
        <Menu nom="Bouton musique">
          <BoutonMusique />
        </Menu>
      </Famille>
      <Famille nom="Langue">
        <Menu nom="Langue de l'application">
          <Langue />
        </Menu>
      </Famille>
      <Famille nom={telephone ? "Météo et agenda" : "Météo"}>
        <Menu nom="Ville pour la météo">
          <VilleDeLaMeteo />
        </Menu>
        {telephone && (
          <Menu nom="Google Agenda">
            <AgendaGoogle />
          </Menu>
        )}
      </Famille>
      {telephone && (
        <Famille nom="Protection">
          <Menu nom="Verrou de l'app">
            <Verrou />
          </Menu>
          <Menu nom="Applis récentes">
            <AppliRecentes />
          </Menu>
        </Famille>
      )}
      <Famille nom="Sauvegarde">
        <Menu nom={telephone ? "Google Drive" : "Copie dans un fichier"}>
          <CopieDuJournal />
        </Menu>
        {telephone && (
          <Menu nom="Mot de passe de la copie">
            <MotDePasseDeLaCopie />
          </Menu>
        )}
        <Menu nom="Mon style">
          <MonStyle />
        </Menu>
        <Menu nom="Sauvegarde des données">
          <CopierColler />
        </Menu>
      </Famille>
    </>
  );
}

const Famille = ({ nom, children }: { nom: string; children: ReactNode }) => (
  <div className="g panel" style={teinte("#8a9bb0", { marginBottom: 12 })}>
    <h3>{tr(nom)}</h3>
    {children}
  </div>
);

/** Un menu dépliant, qui reste ouvert ou fermé quand on change de page. */
function Menu({ nom, children }: { nom: string; children: ReactNode }) {
  const [ouvert, setOuvert] = useGarde("menu " + nom, false);
  return (
    <details open={ouvert} data-nom={nom} onToggle={e => setOuvert(e.currentTarget.open)}>
      <summary>{tr(nom)}</summary>
      {children}
    </details>
  );
}

const changerStyle = (partie: Style) => modifier(j => void Object.assign(j, partie));

function MenuDeChoix({ titre, apres, children }: { titre: string; apres?: () => void; children?: ReactNode }) {
  const { cle, options } = CHOIX_DE_STYLE.find(r => r.titre == titre)!,
    valeur = (useJournal()[cle] as string) ?? "";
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

function MenuDeMesure({ titre }: { titre: string }) {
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
  choisir,
}: {
  nom: string;
  couleurs: string[];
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
      style={{ "--fill": `conic-gradient(${parts})` } as CSSProperties}
      onClick={choisir}
    />
  );
}

function Palette() {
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

function Mouvements() {
  const { rejouer } = useOuverture();
  return (
    <>
      <p>{tr("Pour l'ouverture, le Cercle et l'orbe de Raconte.")}</p>
      <Bouton onClick={rejouer}>{tr("Revoir l'ouverture")}</Bouton>
    </>
  );
}

function Prenom() {
  const { name } = useJournal();
  return (
    <Saisie
      valeur={name}
      aria-label={tr("Prénom")}
      saisir={texte =>
        modifier(j => {
          j.name = texte.trim();
        })
      }
    />
  );
}

function Inverser() {
  const { inv } = useJournal();
  return (
    <div className="chips">
      <Bouton classe="chip" actif={!!inv} onClick={() => changerStyle({ inv: inv ? "" : "1" })}>
        {tr("Inverser plein / vide")}
      </Bouton>
    </div>
  );
}

function Playlist() {
  const { playlist } = useJournal(),
    [oubli, setOubli] = useState(false),
    adresse = adresseDePlaylist(playlist);
  return (
    <>
      <Saisie
        type="url"
        valeur={playlist}
        placeholder={tr("Lien Spotify, Deezer ou Tidal")}
        aria-label={tr("Ma playlist")}
        saisir={texte => {
          setOubli(false);
          modifier(j => {
            j.playlist = texte;
          });
        }}
      />
      {adresse ? (
        <LienExterne className="btn" vers={adresse}>
          {tr("Ouvrir la playlist")}
        </LienExterne>
      ) : (
        <Bouton onClick={() => setOubli(true)}>{tr("Ouvrir la playlist")}</Bouton>
      )}
      <p>
        {adresse
          ? frEn("✓ Enregistrée : ", "✓ Saved: ") + adresse.replace(/^https?:\/\/(www\.|open\.)?/, "").split("/")[0]
          : oubli && tr("Colle d'abord un lien de playlist.")}
      </p>
    </>
  );
}

function BoutonMusique() {
  const { mus } = useJournal();
  return (
    <>
      <Choix
        options={[
          ["pl", tr("Ma playlist")],
          ["amb", tr("Ambiance de l'app")],
        ]}
        valeur={mus || "pl"}
        choisir={choix =>
          modifier(j => {
            j.mus = choix;
          })
        }
      />
      <p>
        {tr(
          DANS_L_APP
            ? "Le bouton musique relance la dernière écoute de ton appli, sans l'ouvrir. Pour ta playlist au hasard : ouvre-la une fois ici, puis lance-la en aléatoire."
            : "Le bouton musique ouvre ta playlist dans ton appli de musique.",
        )}
      </p>
    </>
  );
}

function Langue() {
  const { lang } = useJournal();
  return (
    <Choix
      options={[
        ["fr", "Français"],
        ["en", "English"],
      ]}
      valeur={lang || "fr"}
      choisir={langue => {
        direMessage("");
        modifier(j => {
          j.lang = langue;
        });
      }}
    />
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

/** Le journal entier sous forme de texte, à copier ou à recoller. */
function CopierColler() {
  const [texte, setTexte] = useState(""),
    [illisible, setIllisible] = useState(false),
    zone = useRef<HTMLTextAreaElement>(null);
  const montrer = () => {
    const contenu = JSON.stringify(journal());
    setTexte(contenu);
    navigator.clipboard?.writeText(contenu).catch(() => {});
    requestAnimationFrame(() => zone.current?.select());
  };
  const restaurer = () => {
    const lu = lireSauvegarde(texte);
    if (lu) remplacer(lu);
    setIllisible(!lu);
    setTexte("");
  };
  return (
    <>
      <Saisie
        type="zone"
        zoneRef={zone}
        valeur={texte}
        saisir={setTexte}
        placeholder={tr(illisible ? "Sauvegarde illisible" : "Colle ici une sauvegarde pour la restaurer")}
        aria-label={tr("Sauvegarde des données")}
      />
      <div className="chips">
        <Bouton classe="chip" onClick={montrer}>
          {tr("Afficher et copier la mienne")}
        </Bouton>
        <Bouton classe="chip" onClick={restaurer}>
          {tr("Restaurer")}
        </Bouton>
      </div>
    </>
  );
}
