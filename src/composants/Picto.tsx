import type { ReactNode } from "react";
import { ANCIENS_EMOJIS, PICTOS } from "../donnees/pictos";
import { useNouveau } from "../outils/nouveautes";
import { Bouton } from "./Base";

/** Le tracé d'un petit dessin, ou rien si c'est un emoji que l'app ne connaît pas. */
export function traceDe(nom = "") {
  // Le nom vient du journal, donc peut-être d'une sauvegarde trafiquée : seulement nos propres dessins.
  const cle = Object.hasOwn(ANCIENS_EMOJIS, nom) ? ANCIENS_EMOJIS[nom] : nom;
  return Object.hasOwn(PICTOS, cle) ? PICTOS[cle] : undefined;
}

export function Picto({ nom }: { nom: string }) {
  const trace = traceDe(nom);
  if (!trace) return <span>{nom}</span>;
  return (
    // Tracés écrits dans donnees/pictos.ts, jamais par la personne.
    <svg className="picto" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: trace }} />
  );
}

/** Un dessin que la personne n'a pas encore découvert : il fait signe jusqu'à ce qu'on le touche. */
export function DessinNeuf({
  cle,
  onClick,
  ...reste
}: {
  cle: string;
  nom: string;
  picto: string;
  onClick: () => void;
}) {
  const [neuf, toucher] = useNouveau(cle);
  return (
    <Dessin
      {...reste}
      neuf={neuf}
      onClick={() => {
        toucher();
        onClick();
      }}
    />
  );
}

/** Un bouton réduit à un petit dessin ; son nom reste lu par les lecteurs d'écran. */
export const Dessin = ({
  nom,
  picto,
  actif,
  neuf,
  onClick,
  children,
}: {
  nom: string;
  picto: string;
  actif?: boolean;
  neuf?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) => (
  <Bouton classe={"dessin" + (neuf ? " invite" : "")} actif={actif} aria-label={nom} title={nom} onClick={onClick}>
    <Picto nom={picto} />
    {children}
  </Bouton>
);

export const ChoixDePicto = ({
  noms,
  choisi,
  choisir,
}: {
  noms: string[];
  choisi: string | undefined;
  choisir: (nom: string) => void;
}) => (
  <div className="symboles">
    {noms.map(nom => (
      <Bouton key={nom} classe="" actif={traceDe(choisi) == PICTOS[nom]} aria-label={nom} onClick={() => choisir(nom)}>
        <Picto nom={nom} />
      </Bouton>
    ))}
  </div>
);
