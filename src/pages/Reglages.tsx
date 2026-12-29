import { useRef, useState } from "react";
import { animerLaPage } from "../animations/pages";
import { Bouton, BoutonIcone, Choix, LienExterne, Message } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { journal, modifier, remplacer, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { adresseDePlaylist } from "../outils/musique";
import { REGLAGES } from "../outils/navigation";
import { lireSauvegarde } from "../outils/nettoyage";
import { DANS_L_APP, telephone } from "../outils/telephone";
import { direMessage } from "../outils/voix";
import { AgendaGoogle, VilleDeLaMeteo } from "./reglages/Meteo";
import { AppliRecentes, Verrou } from "./reglages/Protection";
import { CopieDuJournal, MotDePasseDeLaCopie } from "./reglages/Sauvegarde";
import { Inverser, MenuDeChoix, MenuDeMesure, MonStyle, Mouvements, Palette } from "./reglages/Apparence";
import { Famille, Menu } from "./reglages/Menu";

/** Tous les réglages, en menus dépliants regroupés par famille. */
export function Reglages() {
  useJournal();
  return (
    <>
      <EnTete page={REGLAGES}>
        <Langue />
      </EnTete>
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
      {telephone?.widgetPoser && (
        <Famille nom="Écran d'accueil">
          <Menu nom="Widget">
            <PoserLeWidget />
          </Menu>
        </Famille>
      )}
      <Famille nom="Musique">
        <Menu nom="Ma playlist">
          <Playlist />
        </Menu>
        <Menu nom="Bouton musique">
          <BoutonMusique />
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

/** Passe d'une langue à l'autre. */
function Langue() {
  const anglais = useJournal().lang == "en";
  return (
    <BoutonIcone
      icone="Langues"
      classe="btn langue"
      nom={tr("Passer l'app en anglais")}
      onClick={() => {
        direMessage("");
        modifier(j => {
          j.lang = anglais ? "fr" : "en";
        });
      }}
    >
      {anglais ? "EN" : "FR"}
    </BoutonIcone>
  );
}

function PoserLeWidget() {
  const [refuse, setRefuse] = useState(false),
    poser = (grand: boolean) => setRefuse(!telephone!.widgetPoser!(grand));
  return (
    <>
      <p>
        {tr(
          "Un cercle qui se complète avec tes tuiles, à ton style, et un micro pour raconter. Rien de ton journal n'y apparaît.",
        )}
      </p>
      <div className="chips">
        <Bouton classe="chip" onClick={() => poser(true)}>
          {tr("Grand, avec le mot du jour")}
        </Bouton>
        <Bouton classe="chip" onClick={() => poser(false)}>
          {tr("Petit")}
        </Bouton>
      </div>
      <Message>
        {refuse && tr("Ton écran d'accueil préfère que tu le fasses : appui long sur un espace vide, puis Widgets.")}
      </Message>
    </>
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
