# Prépare les pages de capture : l'app sans le guide, ouverte directement à chaque étape.
import pathlib, shutil, sys
racine = pathlib.Path(sys.argv[1]); b = racine / "b"
shutil.copytree(racine / "nisshin", b)
s = (b / "index.html").read_text("utf-8")
a = '<script src="web.js"></script>'
assert s.count(a) == 1
for e in ("accueil", "tuiles", "cercle", "raconte", "mental", "clair"):
    code = f'''<script>
if ("{e}" != "accueil") {{
  intro = false;
  db.people = ["Léa","Maman","Hugo","Inès","Karim","Zoé"].map((name, i) => ({{ name, rel: LINKS[i % 5] }}));
  page = {{ cercle: CIRCLE_PAGE, raconte: VOICE_PAGE, mental: TILES[2] }}["{e}"] || null;
  if ("{e}" == "clair") db.mode = "light";
  if ("{e}" == "mental") more.men = true;
  draw();
}}</script>'''
    (b / f"{e}.html").write_text(s.replace(a, code), "utf-8")
