import { ANCIENS_EMOJIS, PICTOS } from "../donnees/pictos";
import { Bouton } from "./Base";

/** Le tracé d'un petit dessin, ou rien si c'est un emoji que l'app ne connaît pas. */
export const traceDe = (nom: string | undefined) => PICTOS[ANCIENS_EMOJIS[nom ?? ""] ?? nom ?? ""];

export function Picto({ nom }: { nom: string }) {
  const trace = traceDe(nom);
  if (!trace) return <span>{nom}</span>;
  return (
    // Tracés écrits dans donnees/pictos.ts, jamais par la personne.
    <svg className="picto" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: trace }} />
  );
}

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
