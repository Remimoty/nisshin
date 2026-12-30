import { useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import {
  accepterLaSauvegarde,
  changerCopie,
  copierMaintenant,
  deconnecterDrive,
  enregistrerUnFichier,
  envoyerParMail,
  lieuDeCopie,
  ouvrirUnFichier,
  useCopie,
} from "../../outils/copie";
import { revenirA, useArchives } from "../../outils/archives";
import { useJournal } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { seRappeler } from "../../outils/memoire";
import { useTelephone } from "../../outils/telephone";

/** reprise : à la bienvenue, il n'y a encore rien à enregistrer. Google Drive dans l'app Android, un fichier à garder soi-même ailleurs. */
export function CopieDuJournal({ reprise }: { reprise?: boolean }) {
  const { message, entrante, motDePasseDemande } = useCopie(),
    telephone = useTelephone(),
    lieu = lieuDeCopie();
  if (entrante)
    return (
      <Remplacer
        jours={Object.keys(entrante.d).length}
        accepter={accepterLaSauvegarde}
        annuler={() => changerCopie({ entrante: null, jointes: {} })}
      />
    );
  if (motDePasseDemande) return <OuvrirLaCopieChiffree />;
  return (
    <>
      {!telephone ? (
        <>
          {!reprise && (
            <p>{tr("Supprimer l'app efface ton journal. Garde une copie dans Fichiers, iCloud ou Google Drive.")}</p>
          )}
          <DerniereCopie />
          <div className="chips">
            {!reprise && <Bouton onClick={enregistrerUnFichier}>{tr("Enregistrer une copie")}</Bouton>}
            <Bouton onClick={ouvrirUnFichier}>{tr("J'ai déjà une sauvegarde")}</Bouton>
          </div>
        </>
      ) : lieu ? (
        <>
          <p>
            {frEn("✓ Copie automatique : ", "✓ Automatic copy: ")}
            {tr(lieu)}
          </p>
          {lieu != "Google Drive" && (
            <>
              <p>
                {tr(
                  "Ce fichier est sur ton téléphone : il se perdrait avec lui. Pour le mettre à l'abri, choisis Drive.",
                )}
              </p>
              <VersDrive />
            </>
          )}
          <DerniereCopie />
          <div className="chips">
            <Bouton onClick={copierMaintenant}>{tr("Copier maintenant")}</Bouton>
            {lieu != "Google Drive" && (
              <Bouton onClick={() => telephone.copieChoisir(false)}>{tr("Choisir Drive")}</Bouton>
            )}
            <Bouton onClick={deconnecterDrive}>{tr("Déconnecter")}</Bouton>
          </div>
        </>
      ) : (
        <>
          <p>{tr("Garde une copie de ton journal sur ton compte Google, mise à jour toute seule.")}</p>
          <VersDrive />
          <div className="chips">
            <Bouton onClick={() => telephone.copieChoisir(false)}>{tr("Connecter Google Drive")}</Bouton>
            <Bouton onClick={() => telephone.copieChoisir(true)}>{tr("J'ai déjà une sauvegarde")}</Bouton>
          </div>
        </>
      )}
      <Message>{tr(message)}</Message>
    </>
  );
}

/** La fenêtre est celle d'Android : l'app ne peut pas l'ouvrir droit sur Drive. */
const VersDrive = () => (
  <ol className="etapes">
    <li>{tr("Android ouvre sa fenêtre, souvent sur les téléchargements.")}</li>
    <li>{tr("Touche ☰ en haut à gauche, puis Drive.")}</li>
    <li>{tr("Entre dans Mon Drive, puis touche Enregistrer.")}</li>
  </ol>
);

/** Quand une copie est partie pour la dernière fois. */
export function dateDe(cle: "copieLe" | "envoyeLe") {
  const quand = +(seRappeler(cle) ?? 0);
  return quand ? new Date(quand).toLocaleString(langue(), { dateStyle: "short", timeStyle: "short" }) : undefined;
}

function DerniereCopie() {
  const quand = dateDe("copieLe");
  return quand ? <small>{frEn("Dernière copie : ", "Last copy: ") + quand}</small> : null;
}

/** La copie en pièce jointe d'un message que la personne envoie elle-même. */
export function CopieParMail() {
  const { message } = useCopie(),
    chiffree = useTelephone()!.copieChiffree() == "oui";
  return (
    <>
      <p>
        {tr("Tout ton journal en pièce jointe : envoie-le à toi-même. Pour le relire : « J'ai déjà une sauvegarde ».")}
      </p>
      {!chiffree && (
        <p>{tr("Il part en clair. Mets d'abord un mot de passe à la copie si tu veux qu'il soit illisible.")}</p>
      )}
      <div className="chips">
        <Bouton onClick={envoyerParMail}>{tr("Préparer le mail")}</Bouton>
      </div>
      <Message>{tr(message)}</Message>
    </>
  );
}

/** Les états passés du journal, gardés sur ce téléphone. */
export function Archives() {
  const archives = useArchives(),
    [choisie, setChoisie] = useState(""),
    [message, setMessage] = useState("");
  const revenir = () => {
    setChoisie("");
    revenirA(choisie).then(
      () => setMessage("C'est fait. Ce que tu avais avant est gardé dans cette liste."),
      () => setMessage("Cet état est illisible. Rien n'a changé."),
    );
  };
  if (choisie) return <Remplacer jours={archives[choisie].n} accepter={revenir} annuler={() => setChoisie("")} />;
  const dates = Object.keys(archives).sort().reverse();
  return (
    <>
      <p>
        {tr(
          "Une erreur, un effacement ? L'app garde un état de ton journal par semaine, puis un par mois pendant un an.",
        )}
      </p>
      <div className="chips">
        {dates.map(date => (
          <Bouton key={date} classe="chip" onClick={() => setChoisie(date)}>
            {new Date(date.replace(" ", "T")).toLocaleString(langue(), { dateStyle: "medium", timeStyle: "short" })}
          </Bouton>
        ))}
      </div>
      {!dates.length && <p>{tr("Le premier état sera gardé à ta prochaine ouverture.")}</p>}
      <Message>{tr(message)}</Message>
    </>
  );
}

function Remplacer({ jours, accepter, annuler }: { jours: number; accepter: () => void; annuler: () => void }) {
  const miens = Object.keys(useJournal().d).length,
    s = (n: number) => (n > 1 ? "s" : ""),
    days = (n: number) => `${n} day${n == 1 ? "" : "s"}`;
  return (
    <>
      <p>
        {frEn(
          `Cette sauvegarde contient ${jours} jour${s(jours)}. Elle remplacera ce qui est dans l'app (${miens} jour${s(miens)}).`,
          `This backup holds ${days(jours)}. It will replace what is in the app (${days(miens)}).`,
        )}
      </p>
      <div className="chips">
        <Bouton onClick={accepter}>{tr("Remplacer par la sauvegarde")}</Bouton>
        <Bouton onClick={annuler}>{tr("Annuler")}</Bouton>
      </div>
    </>
  );
}

function MotDePasse({ nom, valeur, saisir }: { nom: string; valeur: string; saisir: (texte: string) => void }) {
  return (
    <>
      <label className="lab">{tr(nom)}</label>
      <Saisie type="password" autoComplete="off" aria-label={tr(nom)} valeur={valeur} saisir={saisir} />
    </>
  );
}

function OuvrirLaCopieChiffree() {
  const { message } = useCopie(),
    telephone = useTelephone()!,
    [code, setCode] = useState("");
  const ouvrir = () => {
    if (!code) return;
    changerCopie({ message: "Un instant…" });
    telephone.copieOuvrir(code);
    setCode("");
  };
  return (
    <>
      <p>{tr("Cette sauvegarde est chiffrée.")}</p>
      <MotDePasse nom="Mot de passe de la copie" valeur={code} saisir={setCode} />
      <div className="chips">
        <Bouton onClick={ouvrir}>{tr("Ouvrir")}</Bouton>
        <Bouton onClick={() => changerCopie({ motDePasseDemande: false, message: "" })}>{tr("Annuler")}</Bouton>
      </div>
      <Message>{tr(message)}</Message>
    </>
  );
}

const LONGUEUR_MINIMALE = 12;

/** Le mot de passe ne reste ni dans la page ni dans le journal : l'app Android en tire une clé, gardée par le téléphone. */
export function MotDePasseDeLaCopie() {
  const { messageDuMotDePasse } = useCopie(),
    telephone = useTelephone()!,
    [code, setCode] = useState(""),
    [encore, setEncore] = useState("");
  const chiffrer = () => {
    if (code.length < LONGUEUR_MINIMALE)
      return changerCopie({ messageDuMotDePasse: "Trop court : 12 caractères au moins." });
    if (code != encore) return changerCopie({ messageDuMotDePasse: "Les deux ne sont pas identiques." });
    changerCopie({ messageDuMotDePasse: "Un instant…" });
    telephone.copieChiffrer(code);
    setCode("");
    setEncore("");
  };
  if (telephone.copieChiffree() == "oui")
    return (
      <>
        <p>{tr("✓ La copie est chiffrée : illisible sans ton mot de passe, même depuis ton compte Google.")}</p>
        <div className="chips">
          <Bouton onClick={() => telephone.copieChiffrer("")}>{tr("Enlever le mot de passe")}</Bouton>
        </div>
      </>
    );
  return (
    <>
      <p>{tr("Sans mot de passe, quiconque entre dans ton compte Google peut lire la copie.")}</p>
      <p>{tr("Note-le ailleurs : si tu l'oublies, la copie est perdue, personne ne pourra l'ouvrir.")}</p>
      <MotDePasse nom="Mot de passe (12 caractères au moins)" valeur={code} saisir={setCode} />
      <MotDePasse nom="Le même, une seconde fois" valeur={encore} saisir={setEncore} />
      <div className="chips">
        <Bouton onClick={chiffrer}>{tr("Chiffrer la copie")}</Bouton>
      </div>
      <Message>{tr(messageDuMotDePasse)}</Message>
    </>
  );
}
