// Maquette du film de saison (54 s, 1280x720) : dessiner(t) compose l'image à la seconde t, musique(durée) rend le son.
// Rien ici ne va dans l'app. Pour la revoir : fabriquer ce fichier avec Vite, prendre une image par 1/24 s avec Playwright,
// puis assembler avec ffmpeg. window.IMAGES et window.PETITES : les tableaux de public/oeuvres, à la place des photos.
import { renderToStaticMarkup } from "react-dom/server";
import { Eveil } from "../../src/animations/logos/Eveil";
import { traitsDuMois } from "../../src/animations/tableau";
import { creerInstruments } from "../../src/sons/instruments";
import { interpreter, MORCEAUX } from "../../src/sons/morceaux";
const b = (x: number) => Math.max(0, Math.min(1, x)),
  s = (x: number) => {
    x = b(x);
    return x * x * (3 - 2 * x);
  };
const fondu = (t: number, a: number, z: number, d = 0.9) => s((t - a) / d) * s((z - t) / d);
const PLANS: [string, string, string, number, number, number][] = [
  ["nuit-hiver", "21 décembre", "La nuit la plus longue. J'ai commencé.", 50, 42, 1],
  ["temps-de-pluie", "4 janvier", "Un café, la pluie, et personne à attendre.", 50, 55, -1],
  ["pie", "17 janvier", "Rien ne bougeait. Ça m'a fait du bien.", 50, 50, 1],
  ["mer-de-glace", "2 février", "J'ai failli abandonner le film.", 50, 50, -1],
  ["pluie-vapeur", "21 février", "Le premier plan est dans la boîte.", 55, 60, 1],
  ["voyageur", "14 mars", "Je sais enfin quelle histoire je raconte.", 50, 38, -1],
];
const D0 = 9.5,
  PAS = 3.6,
  GENS = ["Léa", "Hugo", "Maman", "Karim", "Inès"],
  IM: Record<string, string> = (window as any).IMAGES,
  PT: string[] = (window as any).PETITES;
const tableau = (mois: string, k: number) => {
  const T = traitsDuMois(mois),
    n = k * T.length;
  return `<svg viewBox="0 0 300 380" style="height:400px;background:#e9dfca;border-radius:6px;overflow:hidden">${T.map((x, i) => (i < n ? `<path d="${x.tracer(b((n - i) / 3))}" fill="${x.couleur}" opacity="${x.opacite}"/>` : "")).join("")}</svg>`;
};
(window as any).dessiner = (t: number) => {
  let h = "";
  const o1 = s((5.2 - t) / 0.8);
  if (o1 > 0)
    h += `<div class="c" style="opacity:${o1}"><div style="width:230px;height:230px">${renderToStaticMarkup(<Eveil t={Math.max(0, t - 0.3) * 0.95} />)}</div></div>`;
  const o2 = fondu(t, 5.2, 9.6, 1);
  if (o2 > 0)
    h += `<div class="c" style="opacity:${o2}"><div class="t" style="letter-spacing:${8 + (t - 5) * 0.8}px">Hiver</div><div class="st">2026 – 2027</div></div>`;
  PLANS.forEach(([im, date, texte, x, y, sens], i) => {
    const a = D0 + i * PAS,
      o = s((t - a) / 1) * (i == PLANS.length - 1 ? s((a + PAS + 0.6 - t) / 0.9) : t > a + PAS + 1 ? 0 : 1);
    if (o <= 0) return;
    const p = (t - a) / (PAS + 1);
    h += `<div class="p" style="opacity:${o}"><img src="${IM[im]}" style="object-position:${x}% ${y}%;transform:scale(${1.08 + p * 0.07}) translateX(${sens * (p - 0.5) * 14}px)"><div class="v"></div><div class="tx" style="opacity:${s((t - a - 0.7) / 0.9) * s((a + PAS + 0.2 - t) / 0.6)}"><small>${date}</small>${texte}</div></div>`;
  });
  const E = D0 + PLANS.length * PAS + 0.5,
    oe = fondu(t, E, E + 6.6);
  if (oe > 0)
    h += `<div class="c papier" style="opacity:${oe}"><div style="display:flex;gap:46px">${["2027-01", "2027-02", "2027-03"].map((m, i) => tableau(m, s((t - E - 0.5 - i * 0.7) / 3.6))).join("")}</div></div>`;
  const G = E + 6.3,
    og = fondu(t, G, G + 4.4);
  if (og > 0)
    h += `<div class="c" style="opacity:${og}"><small class="av">avec</small>${GENS.map((g, i) => `<div class="g" style="opacity:${s((t - G - 0.5 - i * 0.35) / 0.8)}">${g}</div>`).join("")}</div>`;
  const M = G + 4.2,
    om = fondu(t, M, M + 5.6);
  if (om > 0) {
    const z = 2.5 - 1.5 * s((t - M) / 4.6);
    h += `<div class="c" style="opacity:${om}"><div class="m" style="transform:scale(${z})">${Array.from({ length: 89 }, (_, i) => `<i style="opacity:${s((t - M + 0.4 - Math.abs(i - 44) * 0.045) / 0.5)};background-image:url(${PT[(i * 23) % PT.length]})"></i>`).join("")}</div><div class="n" style="opacity:${s((t - M - 3) / 1)}">89 jours</div></div>`;
  }
  const F = M + 5.5,
    of = s((t - F) / 1) * s((F + 6 - t) / 1.2);
  if (of > 0)
    h += `<div class="c" style="opacity:${of}"><div class="jp">日新</div><div class="st" style="margin-top:26px">Écrit jour après jour, du 21 décembre au 19 mars</div><div class="f" style="opacity:${s((t - F - 1.6) / 1)}">un film de Alix</div></div>`;
  document.body.innerHTML = `<div class="ec">${h}</div>`;
  return F + 6.2;
};
(window as any).musique = async (duree: number) => {
  const c = new OfflineAudioContext(2, duree * 44100, 44100),
    g = c.createGain();
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(0.9, 3);
  g.gain.setValueAtTime(0.9, duree - 6);
  g.gain.linearRampToValueAtTime(0, duree);
  g.connect(c.destination);
  const mo = MORCEAUX[0];
  interpreter(mo, creerInstruments(c, g), 0)(duree);
  const r = await c.startRendering(),
    L = r.getChannelData(0),
    R = r.getChannelData(1),
    pic = Math.max(...Array.from({ length: (L.length / 50) | 0 }, (_, i) => Math.abs(L[i * 50]))),
    out = new Int16Array(L.length * 2),
    k = 26000 / pic;
  for (let i = 0; i < L.length; i++) {
    out[2 * i] = Math.max(-32767, Math.min(32767, L[i] * k));
    out[2 * i + 1] = Math.max(-32767, Math.min(32767, R[i] * k));
  }
  let s = "";
  const u = new Uint8Array(out.buffer);
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
