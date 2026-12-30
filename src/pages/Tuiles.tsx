import { Bouton, BoutonIcone, Icone, teinte } from "../composants/Base";
import { InviteALaCopie } from "../composants/Invitations";
import { Logo } from "../composants/Logo";
import { Musique } from "../composants/Musique";
import { PhotoDuJour } from "../composants/PhotoDuJour";
import { BandeDHabitudes, HabitudesDuJour } from "../composants/HabitudesDuJour";
import { SorteDeJour } from "../composants/SorteDeJour";
import { terminee } from "../outils/avancement";
import { useAgenda } from "../outils/agenda";
import { couleurDeTuile } from "../outils/couleurs";
import { aujourdhui, jourEtMois } from "../outils/dates";
import { avancementDuJour, estBref } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { frEn, saluer, tr } from "../outils/langue";
import { allerAEtape, CALENDRIER, ouvrir, retourAccueil, useNavigation } from "../outils/navigation";
import { montre, tuilesDe } from "../outils/panneaux";
import { JourDeTravail } from "./JourDeTravail";

/** La grille des tuiles, avec l'avancement de la journée. */
export function Tuiles() {
  const j = useJournal(),
    { jour } = useNavigation(),
    tuiles = tuilesDe(j),
    // Peu de tuiles : il y a la place de montrer les habitudes en grand.
    peu = tuiles.length <= 4,
    bref = estBref(j, jour);
  useAgenda();
  return (
    <>
      <header>
        <Logo court />
        <SorteDeJour jour={jour} />
        <Bouton classe="btn cal" aria-label={tr("Calendrier")} onClick={() => ouvrir(CALENDRIER)}>
          <Icone nom="Calendrier" />
          {jour != aujourdhui() && <span>{jourEtMois(jour)}</span>}
        </Bouton>
        <BoutonIcone
          icone="Aube"
          nom={tr("Page d’accueil")}
          style={{ border: "2px solid var(--dawn)", color: "var(--dawn)" }}
          onClick={retourAccueil}
        />
        <Musique />
      </header>
      <InviteALaCopie />
      <div className="tete-du-jour">
        <Avancement />
        <PhotoDuJour jour={jour} />
      </div>
      {montre(j, "habitudes") && (peu && !bref ? <HabitudesDuJour /> : <BandeDHabitudes court={bref} />)}
      {bref ? (
        <JourDeTravail key={jour} jour={jour} />
      ) : (
        <div className={"grid" + (peu ? " peu" : "")}>
          {tuiles.map(tuile => (
            <Bouton
              key={tuile.nom}
              classe={"g tile" + (terminee(j, jour, tuile) ? " end" : "")}
              style={teinte(couleurDeTuile(j, tuile.nom))}
              onClick={() => ouvrir(tuile.nom)}
            >
              <Icone nom={tuile.nom} />
              <span>{tr(tuile.titre)}</span>
            </Bouton>
          ))}
        </div>
      )}
    </>
  );
}

/** Salut et avancement ; toucher ouvre la première tuile à remplir. */
function Avancement() {
  const j = useJournal(),
    { jour } = useNavigation(),
    faites = avancementDuJour(j, jour),
    bref = estBref(j, jour),
    reste = faites.filter(faite => !faite).length,
    heure = new Date().getHours(),
    bonjour = heure < 18 && heure > 4 ? frEn("Bonjour", "Hello") : frEn("Bonsoir", "Good evening");
  if (!faites.length) return null;
  return (
    <Bouton
      classe="g panel avancement"
      style={teinte("#8b6fc0")}
      // Un jour de travail, les questions sont déjà là : rien à ouvrir.
      disabled={bref}
      onClick={() => allerAEtape(Math.max(0, faites.indexOf(false)))}
    >
      <span>
        <b>{saluer(bonjour)}</b>
        {" · "}
        {bref
          ? !reste
            ? tr("c'est fait")
            : frEn(`${reste} question${reste > 1 ? "s" : ""}`, `${reste} question${reste > 1 ? "s" : ""}`)
          : !reste
            ? tr("journée bien remplie")
            : reste < faites.length
              ? frEn(`encore ${reste} tuile${reste > 1 ? "s" : ""}`, `${reste} tile${reste > 1 ? "s" : ""} left`)
              : tr("on commence ?")}
      </span>
      <progress max={faites.length} value={faites.length - reste} />
    </Bouton>
  );
}
