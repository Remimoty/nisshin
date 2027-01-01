import { useState, type ReactNode } from "react";
import { Bouton, BoutonIcone, Icone, teinte } from "../composants/Base";
import { InviteALaCopie } from "../composants/Invitations";
import { CasesDuJour } from "../composants/CasesDuJour";
import { PlacesDuJour, usePlacesDuJour } from "../composants/places";
import { Logo } from "../composants/Logo";
import { Musique } from "../composants/Musique";
import { BandeDHabitudes, HabitudesDuJour, SansHabitudes } from "../composants/HabitudesDuJour";
import { SorteDeJour } from "../composants/SorteDeJour";
import { terminee } from "../outils/avancement";
import { useAgenda } from "../outils/agenda";
import { couleurDeTuile } from "../outils/couleurs";
import { aujourdhui, jourEtMois } from "../outils/dates";
import { useADecouvrir } from "../outils/nouveautes";
import { estBref } from "../outils/journee";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { allerVoir, CALENDRIER, reculer, retourAccueil, useNavigation } from "../outils/navigation";
import { montre, tuilesDe } from "../outils/panneaux";
import { Piece, useUnivers } from "../univers";
import { usePhotos } from "../outils/photos";
import { useTuiles } from "../univers/vues";
import { JourDeTravail } from "./JourDeTravail";

/** La grille des tuiles, sous les habitudes et ce qu'il y a à faire aujourd'hui. */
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
        <Bouton classe="btn cal" aria-label={tr("Calendrier")} onClick={() => allerVoir(CALENDRIER)}>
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
        {/* Pour le geste Retour d'Android : là d'où l'on vient, sinon l'accueil. Depuis l'accueil, il quitte l'app. */}
        <button type="button" id="back" hidden onClick={reculer} />
      </header>
      <InviteALaCopie />
      {/* Un autre jour, ou un jour qui change de sorte : tout se replace. */}
      <LaJournee key={jour + bref} jour={jour} peu={peu} bref={bref} />
    </>
  );
}

function LaJournee({ jour, peu, bref }: { jour: string; peu: boolean; bref: boolean }) {
  const j = useJournal(),
    places = usePlacesDuJour(j, usePhotos(), jour, bref),
    [question, setQuestion] = useState(places.question);
  return (
    <PlacesDuJour value={{ ...places, question }}>
      {!montre(j, "habitudes") ? (
        <SansHabitudes />
      ) : peu && !bref ? (
        <HabitudesDuJour />
      ) : (
        <BandeDHabitudes court={bref} />
      )}
      <CasesDuJour question={question} repondue={() => setQuestion(undefined)} />
      {bref ? <JourDeTravail jour={jour} /> : <LesTuiles jour={jour} peu={peu} vise={question?.vise?.tuile} />}
    </PlacesDuJour>
  );
}

function LesTuiles({ jour, peu, vise }: { jour: string; peu: boolean; vise?: string }) {
  const j = useJournal(),
    aDecouvrir = useADecouvrir(j),
    grille = (
      <div className={"grid" + (peu ? " peu" : "")}>
        {tuilesDe(j).map(tuile => (
          <Bouton
            key={tuile.nom}
            classe={"g tile" + (terminee(j, jour, tuile) ? " end" : "") + (vise == tuile.nom ? " vise" : "")}
            style={teinte(couleurDeTuile(j, tuile.nom))}
            onClick={() => allerVoir(tuile.nom)}
          >
            <Icone nom={tuile.nom} />
            <span>{tr(tuile.titre)}</span>
            {aDecouvrir(tuile.nom) && <i className="a-decouvrir" />}
          </Bouton>
        ))}
      </div>
    );
  return useUnivers() ? <TuilesDUnivers jour={jour} sinon={grille} /> : grille;
}
const TuilesDUnivers = ({ jour, sinon }: { jour: string; sinon: ReactNode }) => (
  <Piece nom="Tuiles" {...useTuiles(jour)} sinon={sinon} />
);
