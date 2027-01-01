// Ouvre et referme une copie chiffrée, comme Coffre.java et l'ordinateur. L'essai Android joue l'ordinateur avec.
// Usage : node essais/outils/coffre.cjs ajouter "mot de passe" "Un titre" < copie > copie      (ou : lire "mot de passe")
const crypto = require("crypto"),
  [, , quoi, motDePasse, titre] = process.argv,
  lu = JSON.parse(require("fs").readFileSync(0, "utf8")),
  cle = crypto.pbkdf2Sync(motDePasse, Buffer.from(lu.sel, "base64"), 600_000, 32, "sha256"),
  donnees = Buffer.from(lu.donnees, "base64"),
  clef = crypto.createDecipheriv("aes-256-gcm", cle, Buffer.from(lu.iv, "base64")).setAuthTag(donnees.subarray(-16)),
  texte = Buffer.concat([clef.update(donnees.subarray(0, -16)), clef.final()]).toString("utf8");
if (quoi == "lire") process.stdout.write(texte);
else {
  const copie = JSON.parse(texte),
    { de, n } = copie.synchro;
  copie.synchro = { de: "essai", n: 1, vu: { [de]: n }, le: Date.now() };
  (copie.lib ??= []).push({ type: "Film", title: titre, status: "Terminé", log: {} });
  const iv = crypto.randomBytes(12),
    serrure = crypto.createCipheriv("aes-256-gcm", cle, iv),
    ferme = Buffer.concat([serrure.update(JSON.stringify(copie)), serrure.final(), serrure.getAuthTag()]);
  process.stdout.write(JSON.stringify({ ...lu, iv: iv.toString("base64"), donnees: ferme.toString("base64") }));
}
