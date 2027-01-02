import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Bouton, Icone, LienExterne, teinte } from "../composants/Base";
import { MotDeLAnnee } from "../composants/MotDeLAnnee";
import { CapsuleDuJour } from "../composants/Capsule";
import { FilmTermine, GoutsDuMois, LivreTermine } from "../composants/Invitations";
import { Logo } from "../composants/Logo";
import { VoixRevenue } from "../composants/VoixRevenue";
import { Volet } from "../composants/Volet";
import { Picto } from "../composants/Picto";
import { CommandesDeLecture, HautParleur, PhraseDite, useEcouter, useSeTaire } from "../composants/Lecture";
import { Musique } from "../composants/Musique";
import { SorteDeJour } from "../composants/SorteDeJour";
import { bientot, direLAnniversaire } from "../outils/anniversaires";
import { relireAgenda, useAgenda, type Evenement } from "../outils/agenda";
import { retenirLeTravail } from "../outils/journee";
import { aujourdhui, decaler, enJour } from "../outils/dates";
import { direLaPhrase, preparerLesTraits } from "../outils/phrases";
import { motDuJour, oeuvreDuJour, type OeuvreDuJour } from "../outils/duJour";
import { heureDite } from "../outils/heures";
import { modifier, useJournal } from "../outils/journal";
import { frEn, saluer, tr } from "../outils/langue";
import { wikipedia } from "../outils/liens";
import { ciel, rafraichirMeteo, releveUtile, useMeteo } from "../outils/meteo";
import { auMur, preparerLeMur, tirerUneAutre, useMur } from "../outils/mur";
import { montre } from "../outils/panneaux";
import { arreter, raconter, saitParler, useLecteur, type Phrase } from "../outils/lecture";
import { aRaconter, raconterLeMatin, seDit } from "../outils/raconter";
import { CERCLE, choisirJour, commencer, allerVoir, MA_JOURNEE, ouvrirReglage } from "../outils/navigation";
import { ActionsDuJour } from "./ActionsDuJour";
import { Appui } from "./Etagere";
import { protection, telephone } from "../outils/telephone";
import { Piece, useUnivers } from "../univers";
import { useSeuil } from "../univers/vues";

/** Page de bienvenue : météo, agenda, œuvre et mot du jour. */
export function Accueil() {
  const j = useJournal(),
    avecAgenda = !!telephone && montre(j, "agenda") && montre(j, "google"),
    bonjour = new Date().getHours() < 18 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening");
  useEffect(() => void preparerLesTraits(), []);
  const commencerLaJournee = () => {
    commencer();
    direLaPhrase();
  };
  const univers = useUnivers(),
    o = useOeuvre(montre(j, "oeuvre")),
    lecture = useLecteur(),
    parle = lecture.id == "matin",
    ici = parle ? lecture.phrases[lecture.rang] : undefined,
    /** Ce dont la voix parle s'éclaire ; le reste attend dans l'ombre. */
    dit = (...ou: string[]) => (!parle ? "" : ou.includes(ici?.ou ?? "") ? " se-dit" : " se-tait");
  return (
    <div className={"home" + (parle ? " qui-raconte" : "")}>
      {!univers && <Logo />}
      <div className="tools">
        <Ecouter oeuvre={montre(j, "oeuvre") && !o.hier ? o.oeuvre : undefined} />
        <SorteDeJour jour={aujourdhui()} />
        <Musique />
      </div>
      {univers &&
        (montre(j, "oeuvre") ? (
          <SeuilAvecOeuvre commencer={commencerLaJournee} o={o} classe={dit("oeuvre")} />
        ) : (
          <Seuil commencer={commencerLaJournee} cadre={null} />
        ))}
      {/* L'agenda n'est lisible que dans l'app Android ; ailleurs, sa place revient à la météo. */}
      <div className={"g panel " + (avecAgenda ? "duo" : "") + dit("jour", "agenda")} style={teinte("#f2a541")}>
        <div className={dit("jour")}>
          <h3>{saluer(bonjour)}</h3>
          {!j.name && !Object.keys(j.d).length && (
            <Bouton classe="chip" style={{ margin: "0 6px 6px" }} onClick={() => ouvrirReglage("Prénom", "Moi")}>
              {tr("Mon prénom")}
            </Bouton>
          )}
          {montre(j, "meteo") && <Meteo />}
        </div>
        {avecAgenda && (
          <div className={dit("agenda")}>
            <h3>{tr("Agenda")}</h3>
            <AgendaDuJour />
          </div>
        )}
      </div>
      <VoixRevenue />
      <Anniversaires classe={dit("fetes")} />
      {/* La voix a besoin de place : ces invitations reviennent après. */}
      {!parle && (
        <>
          <CapsuleDuJour />
          <MotDeLAnnee />
          <LivreTermine />
          <FilmTermine />
          <GoutsDuMois />
        </>
      )}
      {!univers && montre(j, "oeuvre") && <LegendeDeLOeuvre {...o} classe={dit("oeuvre")} point={ici?.point} />}
      {montre(j, "mot") && <MotDuJour classe={dit("mot")} />}
      {parle && (
        <div className="barre-de-lecture">
          <PhraseDite />
          <CommandesDeLecture />
        </div>
      )}
      {!univers && !parle && (
        <Bouton classe="btn start" onClick={commencerLaJournee}>
          {tr("Commencer la journée")}
        </Bouton>
      )}
    </div>
  );
}

/** Le haut-parleur : le matin, l'accueil se raconte ; à partir de dix-huit heures, c'est la journée qui finit, s'il y a de quoi. */
const SOIR = 18;
export function Ecouter({ oeuvre }: { oeuvre?: OeuvreDuJour }) {
  const j = useJournal(),
    { id } = useLecteur(),
    { releve } = useMeteo(),
    agenda = useAgenda(),
    leSoir = new Date().getHours() >= SOIR && seDit(j, "lireSoir") && aRaconter(j, aujourdhui()),
    { ecouter, volet } = useEcouter(() =>
      raconter(
        "matin",
        raconterLeMatin(j, {
          ...{ releve: releveUtile(releve, j.city), evenements: agenda?.evenements ?? [], oeuvre },
          ...{ mot: montre(j, "mot"), discret: !!protection().verrou },
        }),
      ),
    );
  useSeTaire("matin");
  if (!saitParler() || !(leSoir || seDit(j, "lireMatin"))) return null;
  return (
    <>
      <HautParleur
        nom={tr(leSoir ? "Écouter ma journée" : "Écouter ma page d'accueil")}
        actif={id == "matin"}
        onClick={
          id == "matin"
            ? arreter
            : leSoir
              ? () => {
                  choisirJour(aujourdhui());
                  allerVoir(MA_JOURNEE);
                }
              : ecouter
        }
      />
      {volet}
    </>
  );
}

/** S'approche d'un détail du tableau, sans jamais montrer le vide autour. */
function useApprocher(panneau: RefObject<HTMLDivElement | null>, point: Phrase["point"]) {
  useEffect(() => {
    const image = panneau.current?.querySelector<HTMLImageElement>(".frame img"),
      cadre = image?.closest<HTMLElement>(".frame");
    if (!image || !cadre) return;
    if (!point || !image.naturalWidth) return void (image.style.transform = "");
    const [x, y, voulu] = point,
      { offsetWidth: L, offsetHeight: H } = image,
      reduit = Math.min(L / image.naturalWidth, H / image.naturalHeight),
      [l, h] = [image.naturalWidth * reduit, image.naturalHeight * reduit],
      // Assez près pour remplir le cadre, même quand il est tout en largeur.
      k = Math.max(voulu, cadre.offsetWidth / l),
      borner = (n: number, trop: number) => Math.max(-trop, Math.min(trop, n)),
      dx = borner((0.5 - x / 100) * l * k, Math.max(0, (l * k - cadre.offsetWidth) / 2)),
      dy = borner((0.5 - y / 100) * h * k, Math.max(0, (h * k - cadre.offsetHeight) / 2));
    image.style.transform = `translate(${dx}px,${dy}px) scale(${k})`;
    return () => void (image.style.transform = "");
  }, [point?.join()]);
}

/** Les anniversaires de la semaine qui vient. Le Cercle est protégé par le verrou : on n'en dit alors pas les noms. */
export function Anniversaires({ classe = "" }: { classe?: string }) {
  const fetes = bientot(useJournal(), aujourdhui(), 7);
  if (!fetes.length) return null;
  return (
    <Bouton classe={"g panel fete avec-icone" + classe} style={teinte("#d0607e")} onClick={() => allerVoir(CERCLE)}>
      <Picto nom="gateau" />
      <span>
        {protection().verrou
          ? tr("Un anniversaire approche dans ton Cercle")
          : fetes.map(({ personne, dans, jour }) => direLAnniversaire(personne, jour, dans)).join(" · ")}
      </span>
    </Bouton>
  );
}

export function Meteo() {
  const { city } = useJournal(),
    { releve, echec } = useMeteo(),
    r = releveUtile(releve, city);
  useEffect(() => void rafraichirMeteo(), [city]);

  if (!city)
    return (
      <Bouton classe="chip" onClick={() => ouvrirReglage("Ville pour la météo", "Moi")}>
        {tr("Choisir ma ville")}
      </Bouton>
    );
  if (!r) return <small>{tr(echec ? "Météo indisponible" : "Météo en cours…")}</small>;
  const { icone, texte } = ciel(r),
    ancien = Date.now() - r.a > 3_600_000;
  return (
    <>
      <div className="sky">
        <Icone nom={icone} />
        {`${r.degres}° · ${tr(texte)}`}
      </div>
      <small>
        {`${city.name} · ${r.min}° / ${r.max}°`}
        {ancien && frEn(" · relevé à ", " · as of ") + heureDite(r.a)}
      </small>
    </>
  );
}

function AgendaDuJour() {
  const agenda = useAgenda();
  useEffect(() => {
    relireAgenda();
    retenirLeTravail();
  }, []);

  if (agenda?.etat == "permission")
    return (
      <Bouton classe="chip" onClick={() => telephone!.autoriserAgenda()}>
        {tr("Connecter Google Agenda")}
      </Bouton>
    );
  if (agenda?.etat != "ok")
    return <small>{tr(agenda?.etat == "aucun" ? "Aucun agenda Google ici" : "Agenda illisible")}</small>;
  const tous = agenda.evenements ?? [],
    restants = tous.filter(e => e.jour || e.fin > Date.now());
  if (!restants.length) return <small>{tr(tous.length ? "Plus rien aujourd'hui" : "Rien de prévu aujourd'hui")}</small>;
  // Trois lignes au plus, la troisième pouvant dire combien il en reste.
  const montres = restants.length > 3 ? 2 : 3,
    autres = restants.length - montres;
  return (
    <>
      {restants.slice(0, montres).map((e, i) => (
        <div key={i} className="event">
          {moment(e)}
          {e.titre || frEn("(sans titre)", "(untitled)")}
        </div>
      ))}
      {autres > 0 && <small>{frEn(`+ ${autres} autres`, `+ ${autres} more`)}</small>}
    </>
  );
}

/** « 14:00 », ou « → 16:00 » si l'événement a commencé la veille. */
const moment = ({ jour, debut, fin }: Evenement) =>
  jour ? "" : enJour(new Date(debut)) == aujourdhui() ? heureDite(debut) + " " : "→ " + heureDite(fin) + " ";

export const Tableau = ({ oeuvre, image }: { oeuvre: OeuvreDuJour; image?: string }) => (
  <img src={image ?? `oeuvres/${oeuvre.fichier}.webp`} alt={oeuvre.titre} draggable={false} />
);

const NOMS_DU_JOUR: Record<string, [string, string]> = {
  "": ["L’œuvre du jour", "L’œuvre d’hier"],
  film: ["Le film du jour", "Le film d’hier"],
  album: ["L’album du jour", "L’album d’hier"],
};

/** L'œuvre du jour, son cadre qui se touche ou se tient, et les fenêtres qu'il ouvre. */
export function useOeuvre(montree: boolean) {
  const [hier, setHier] = useState(false),
    [agrandie, setAgrandie] = useState(false),
    [tenue, setTenue] = useState(false),
    /** Les images en ligne qui n'ont pas voulu se charger. */
    [ratees, setRatees] = useState<string[]>([]),
    { mur, autre } = useJournal(),
    { adresses, echec } = useMur(),
    jour = decaler(aujourdhui(), hier ? -1 : 0),
    voulue = auMur(jour),
    adresse = voulue.genre && adresses[voulue.fichier],
    // Pas de réseau, ou pas d'image : le tableau du jour, qui est dans l'app, prend la place.
    remplacee = voulue.genre && (adresse == null ? echec : !adresse || ratees.includes(adresse)),
    oeuvre = remplacee ? oeuvreDuJour(jour) : voulue,
    { genre = "" } = oeuvre,
    image = genre ? adresse : undefined,
    enAttente = !!genre && !image;
  useEffect(() => void (montree && preparerLeMur(aujourdhui())), [montree, mur, autre]);
  return {
    ...{ oeuvre, genre, hier, setHier },
    autreTirage: !hier && !autre?.[jour] ? () => tirerUneAutre(jour) : null,
    cadre: (
      <Appui
        classe="frame"
        disabled={enAttente}
        aria-label={frEn("Agrandir : ", "Enlarge: ") + oeuvre.titre}
        toucher={() => setAgrandie(true)}
        tenir={() => setTenue(true)}
        onErrorCapture={() => image && setRatees([...ratees, image])}
      >
        {enAttente ? <span className="en-attente" /> : <Tableau oeuvre={oeuvre} image={image} />}
      </Appui>
    ),
    volets: (
      <>
        {tenue && (
          <Volet fermer={() => setTenue(false)} style={teinte("#ee5a3f")}>
            <ActionsDuJour oeuvre={oeuvre} image={image} />
            <div className="chips fin">
              {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
              <Bouton id="back" onClick={() => setTenue(false)}>
                {tr("Fermer")}
              </Bouton>
            </div>
          </Volet>
        )}
        {agrandie && <PleinEcran oeuvre={oeuvre} image={image} fermer={() => setAgrandie(false)} />}
      </>
    ),
  };
}

/** sansCadre : l'univers a déjà accroché l'image plus haut. */
export function LegendeDeLOeuvre({
  oeuvre,
  genre,
  hier,
  setHier,
  autreTirage,
  cadre,
  volets,
  sansCadre,
  classe = "",
  point,
}: ReturnType<typeof useOeuvre> & { sansCadre?: boolean; classe?: string; point?: Phrase["point"] }) {
  const { fichier, titre, peintre, annee, anecdote } = oeuvre,
    panneau = useRef<HTMLDivElement>(null);
  useApprocher(panneau, point);
  return (
    <div ref={panneau} className={"g panel art " + genre + classe} style={teinte("#ee5a3f")}>
      <h3>{tr(NOMS_DU_JOUR[genre][+hier])}</h3>
      {autreTirage && (
        <button type="button" className="des" aria-label={tr("Tirer une autre œuvre")} onClick={autreTirage}>
          <Picto nom="des" />
        </button>
      )}
      {!sansCadre && cadre}
      {volets}
      <div style={{ fontWeight: 500 }}>{titre}</div>
      <small>
        {peintre}, {annee}
      </small>
      <p>
        {anecdote} <LienExterne vers={wikipedia(titre + " " + peintre)}>{tr("En savoir plus")}</LienExterne>
      </p>
      <div className="chips">
        <BoutonsDAvis fichier={fichier} />
        <Bouton classe="chip" onClick={() => setHier(!hier)}>
          {tr(hier ? "Aujourd’hui ›" : "‹ Hier")}
        </Bouton>
      </div>
      {genre && (
        <small className="credits">
          {tr(genre == "film" ? "Image : TMDB ou Wikipédia" : "Image : Wikipédia")}
          {" · "}
          {tr("reste appuyé dessus pour le ranger")}
        </small>
      )}
    </div>
  );
}

/** Le haut de la page dans un univers : son dessin, l'œuvre du jour dedans, et de quoi commencer. */
function SeuilAvecOeuvre({
  commencer,
  o,
  classe,
}: {
  commencer: () => void;
  o: ReturnType<typeof useOeuvre>;
  classe: string;
}) {
  return (
    <>
      <Seuil commencer={commencer} cadre={o.cadre} />
      <LegendeDeLOeuvre {...o} classe={classe} sansCadre />
    </>
  );
}
const Seuil = ({ commencer, cadre }: { commencer: () => void; cadre: ReactNode }) => (
  <Piece
    nom="Seuil"
    {...useSeuil(commencer)}
    cadre={cadre}
    sinon={
      <>
        {cadre}
        <Bouton classe="btn start" onClick={commencer}>
          {tr("Commencer la journée")}
        </Bouton>
      </>
    }
  />
);

/** Aimer une œuvre ou non ; toucher encore retire l'avis. */
export function BoutonsDAvis({ fichier }: { fichier: string }) {
  const avis = useJournal().like?.[fichier];
  const juger = (nouvel: number) =>
    modifier(j => {
      const avisDonnes = (j.like ??= {});
      if (avis == nouvel) delete avisDonnes[fichier];
      else avisDonnes[fichier] = nouvel;
    });
  return (
    <>
      <Bouton classe="chip" actif={avis == 1} onClick={() => juger(1)}>
        {tr("♥︎ J’aime")}
      </Bouton>
      <Bouton classe="chip" actif={avis == -1} onClick={() => juger(-1)}>
        {tr("Pas pour moi")}
      </Bouton>
    </>
  );
}

/** L'œuvre en plein écran ; un toucher ou le bouton Retour la referme. */
function PleinEcran({ oeuvre, image, fermer }: { oeuvre: OeuvreDuJour; image?: string; fermer: () => void }) {
  const fenetre = useRef<HTMLDialogElement>(null);
  useEffect(() => fenetre.current?.showModal(), []);
  return (
    <dialog ref={fenetre} className="zoom" onClose={fermer}>
      {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
      <button type="button" id="back" aria-label={frEn("Fermer l’image", "Close the image")} onClick={fermer}>
        <Tableau oeuvre={oeuvre} image={image} />
      </button>
    </dialog>
  );
}

export function MotDuJour({ classe = "" }: { classe?: string }) {
  const { mot, nature, sens, exemple } = motDuJour(aujourdhui());
  return (
    <div className={"g panel" + classe} style={teinte("#2a9d8f")}>
      <h3>{tr("Mot du jour")}</h3>
      <div>
        <b>{mot}</b>
        <small> · {nature}</small>
      </div>
      <p>{sens}</p>
      <p className="exemple">{exemple}</p>
    </div>
  );
}
