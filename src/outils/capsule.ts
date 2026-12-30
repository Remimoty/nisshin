import { aujourdhui, enJour } from "./dates";
import { modifier, type Journal } from "./journal";

/* La capsule temporelle : une seule à la fois, que l'on ne relit pas avant son jour. */

export const dansNMois = (n: number) => {
  const date = new Date(aujourdhui() + "T12:00");
  date.setMonth(date.getMonth() + n);
  return enJour(date);
};

export const sceller = (texte: string, ouvre: string) =>
  modifier(j => {
    j.capsule = { x: texte, le: aujourdhui(), ouvre };
    j.draft = "";
  });

export const capsuleOuverte = ({ capsule }: Journal) =>
  capsule && capsule.ouvre <= aujourdhui() ? capsule : undefined;

export const supprimerLaCapsule = () =>
  modifier(j => {
    delete j.capsule;
  });

/** Lue, elle rejoint les récits du jour : la place est libre pour une autre. */
export const rangerLaCapsule = (texte: string) =>
  modifier(j => {
    ((j.told ??= {})[aujourdhui()] ??= []).push({ t: "bil", x: texte });
    delete j.capsule;
  });
