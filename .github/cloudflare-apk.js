/* Cloudflare refuse un fichier de plus de 25 Mo. L'APK part donc en morceaux, recollés ici au moment où on le demande : même adresse,
   même fichier, à l'octet près. Seule cette adresse passe par ce code (_routes.json) ; la page reste servie comme avant. */
const MORCEAUX = [];

const ENTETES = {
  "content-type": "application/vnd.android.package-archive",
  "content-disposition": 'attachment; filename="nisshin.apk"',
  "cache-control": "no-cache",
  "x-robots-tag": "noindex",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};

export default {
  async fetch(demande, env, suite) {
    const adresse = new URL(demande.url);
    if (adresse.pathname != "/nisshin.apk") return env.ASSETS.fetch(demande);
    if (demande.method != "GET" && demande.method != "HEAD") return new Response(null, { status: 405 });
    const total = MORCEAUX.reduce((somme, [, taille]) => somme + taille, 0),
      entetes = { ...ENTETES, "content-length": String(total) };
    if (demande.method == "HEAD") return new Response(null, { headers: entetes });
    // Une longueur annoncée : le téléphone montre où en est le téléchargement, et voit s'il a été coupé.
    const { readable, writable } = new FixedLengthStream(total),
      coller = async () => {
        for (const [nom] of MORCEAUX) {
          const morceau = await env.ASSETS.fetch(new URL("/" + nom, adresse));
          if (!morceau.ok) return writable.abort(new Error(nom + " : " + morceau.status));
          await morceau.body.pipeTo(writable, { preventClose: true });
        }
        await writable.close();
      };
    suite.waitUntil(coller());
    return new Response(readable, { headers: entetes });
  },
};
