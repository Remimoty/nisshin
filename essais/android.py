"""Essai sur émulateur : saisir une émotion, mettre à jour l'app, vérifier qu'elle est toujours là."""
import base64, json, os, re, subprocess, sys, threading, time
import xml.etree.ElementTree as ET

v1, v2, shots, part = sys.argv[1:]
os.makedirs(shots, exist_ok=True)
APP = "fr.nisshin.app2"
# Le code Java garde le nom de la première version.
CODE = "fr.nisshin.app"
BACKUP = "nisshin-sauvegarde.json"
# Où glisser le doigt sur un écran large de 540 : à droite des boutons, mais avant le bord, réservé au geste Retour.
COULOIR = "504"


def adb(*args, check=True):
    return subprocess.run(["adb", *args], check=check, capture_output=True, timeout=120).stdout


def screen():
    adb("shell", "uiautomator dump /sdcard/ui.xml", check=False)
    try:
        return list(ET.fromstring(adb("exec-out", "cat /sdcard/ui.xml", check=False)).iter("node"))
    except ET.ParseError:
        return []


def label(node):
    return (node.get("text") or node.get("content-desc") or "").strip()


def shot(name):
    with open(f"{shots}/{name}.png", "wb") as f:
        f.write(adb("exec-out", "screencap", "-p", check=False))


def picture(name):
    """L'image, en texte dans le journal : c'est le seul endroit d'où on la relit."""
    with open(f"{shots}/{name}.png", "rb") as f:
        print("IMAGE", name, base64.b64encode(f.read()).decode(), flush=True)


def find(text, seconds=150, required=True, foreign=False):
    end = time.time() + seconds
    nodes = []
    while time.time() < end:
        nodes = screen()
        for n in nodes:
            # Hors de notre app, le titre « Allow Nisshin to… » ne doit pas être pris pour le bouton « Allow ».
            if label(n) == text or not foreign and label(n).startswith(text):
                print("Vu :", text, flush=True)
                return n
        # « Pixel Launcher ne répond pas » : on ferme, sauf si la fenêtre parle de notre app.
        titles = [label(n) for n in nodes]
        if "Wait" in titles and not any("Nisshin" in t for t in titles):
            tap(nodes[titles.index("Wait")])
        # L'écran d'accueil d'un émulateur qui finit de démarrer peut passer devant l'app.
        if not foreign and nodes and all(n.get("package") != APP for n in nodes):
            print("App masquée, on la ramène devant", flush=True)
            launch()
        time.sleep(2)
    if not required:
        return None
    print("Émulateur :", adb("devices").decode())
    shot("echec")
    picture("echec")
    print("Visible :", [label(n) for n in nodes if label(n)])
    print("--- Motif d'arrêt")
    print(adb("shell", "dumpsys", "activity", "exit-info", APP, check=False).decode(errors="replace"))
    # Ce que faisait le fil principal de l'app pendant un gel éventuel.
    adb("root", check=False)
    time.sleep(3)
    trace = adb("shell", "cat $(ls -t /data/anr/anr_* | head -1) < /dev/null", check=False).decode(errors="replace")
    main = re.search(r'Cmd line: ' + re.escape(APP) + r'\n.*?("main" prio.*?)\n\n', trace, re.S)
    print("--- Gel :", re.findall(r"^Subject:.*", trace, re.M), main[1][:3500] if main else "pas de trace")
    log = adb("logcat", "-d", check=False).decode(errors="replace").splitlines()
    print("\n".join([l for l in log if re.search(APP + "|ANR in|FATAL|lowmemorykiller", l)][-60:]))
    print("--- Fin")
    sys.exit(f"Introuvable à l'écran : {text}")


MENU = ("Accueil", "Raconte", "Cercle", "Bibliothèque", "Planner", "Réglages")


def under_menu(node):
    """Vrai si la barre du bas recouvre l'élément : le toucher ouvrirait une autre page."""
    if node.get("package") != APP or label(node) in MENU:
        return False
    tops = [int(re.findall(r"\d+", n.get("bounds"))[1]) for n in screen() if label(n) == "Accueil"]
    _, top, _, bottom = map(int, re.findall(r"\d+", node.get("bounds")))
    # La barre dépasse un peu de ses boutons : un appui juste au-dessus d'eux tombe encore sur elle.
    return any(0 < t - 40 < (top + bottom) // 2 for t in tops)


def is_above(node):
    """Vrai si l'élément hors de l'écran est plus haut dans la page : rien de ce qui le précède ne se voit."""
    seen = []
    for n in screen():
        if label(n) == label(node):
            break
        if label(n) and "WebView" not in n.get("class") and n.get("package") == APP:
            seen.append(n.get("bounds") != "[0,0][0,0]")
    return bool(seen) and not any(seen)


def tap(node):
    # Hors de l'écran, Android donne une position nulle : on fait défiler jusqu'à l'élément.
    for turn in range(9):
        # Un champ vide n'a pas de texte à retrouver : tap_field le fait défiler lui-même.
        if not label(node) or node.get("bounds") != "[0,0][0,0]" and not under_menu(node):
            break
        if node.get("package") == APP and is_above(node):
            # Lentement, et au-dessus du clavier : un geste vif deviendrait un lancer.
            adb("shell", "input", "swipe", COULOIR, "250", COULOIR, "550", "3000")
        elif turn < 3:
            adb("shell", "input", "swipe", COULOIR, "1000", COULOIR, "700", "400")
        else:
            # Le doigt n'a rien fait bouger : la touche « page suivante » du clavier.
            adb("shell", "input", "keyevent", "93")
        time.sleep(2)
        node = find(label(node))
    a, b, c, d = map(int, re.findall(r"\d+", node.get("bounds")))
    adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2))
    time.sleep(2)


def tap_field(rank=0):
    # La page peut bouger entre la lecture et le toucher : on ne rend la main que si le bon champ est actif.
    sure = False
    for _ in range(25):
        nodes = screen()
        fields = [k for k, n in enumerate(nodes) if n.get("class") == "android.widget.EditText"]
        if len(fields) > rank:
            field = nodes[fields[rank]]
            top, bottom = (int(y) for y in re.findall(r",(\d+)\]", field.get("bounds")))
            hidden_by_bar = 0 < bottom and (top + bottom) / 2 < 110
            if hidden_by_bar:
                # À moitié sorti par le haut : le toucher tomberait sur la barre d'état.
                adb("shell", "input", "swipe", COULOIR, "450", COULOIR, "600", "3000")
            elif field.get("bounds") == "[0,0][0,0]" or under_menu(field):
                # Hors de l'écran, au-dessus ou au-dessous ? Petit geste, au-dessus du clavier s'il est ouvert.
                before = [n for n in nodes[:fields[rank]] if label(n) and "WebView" not in n.get("class")]
                below = any(n.get("bounds") != "[0,0][0,0]" for n in before)
                a, b = ("600", "450") if below else ("450", "600")
                # Trois secondes : plus vite, un émulateur lent en fait un lancer, et la page saute d'un bout à l'autre.
                adb("shell", "input", "swipe", COULOIR, a, COULOIR, b, "3000")
            elif field.get("focused") == "true":
                # Un appui précédent, encore en route sur une machine lente, peut le quitter aussitôt : actif deux fois de suite, ou rien.
                if sure:
                    return
                sure = True
                time.sleep(2)
                continue
            else:
                sure = False
                tap(field)
                time.sleep(2)
        time.sleep(2)
    shot("echec")
    picture("echec")
    print("Visible :", [(label(n), n.get("class"), n.get("bounds")) for n in nodes if label(n)])
    print("--- Arrêts :", adb("shell", "dumpsys", "activity", "exit-info", APP, check=False).decode(errors="replace")[:3000])
    log = adb("logcat", "-d", check=False).decode(errors="replace").splitlines()
    print("\n".join([l for l in log if re.search("AndroidRuntime|FATAL|DEBUG  |chromium|audio|Audio|moveTask|" + APP, l)][-90:]))
    sys.exit("Champ de texte introuvable")


def close_keyboard(beside):
    # Toucher à côté du champ range le clavier sans quitter la page. Celle-ci se décale ensuite : on attend qu'elle se pose.
    tap(find(beside))
    time.sleep(8)


def ask_page(code):
    """Une ligne de JavaScript dans la page de l'app d'essai : quand l'arbre des lecteurs d'écran ne se rafraîchit plus."""
    # À part : un module installé pendant que Python tourne ne se trouve pas toujours tout seul.
    tools = "/tmp/nisshin-outils"
    if tools not in sys.path:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--target", tools, "--upgrade", "websocket-client"], check=True)
        sys.path.insert(0, tools)
    import urllib.request, websocket
    pid = adb("shell", "pidof", APP).decode().split()[0]
    adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid}")
    page = next(p for p in json.load(urllib.request.urlopen("http://localhost:9333/json")) if p["type"] == "page")
    line = websocket.create_connection(page["webSocketDebuggerUrl"], timeout=400, suppress_origin=True)
    line.send(json.dumps({"id": 1, "method": "Runtime.evaluate",
                          "params": {"expression": code, "awaitPromise": True, "returnByValue": True}}))
    while True:
        said = json.loads(line.recv())
        if said.get("id") == 1:
            line.close()
            assert "exceptionDetails" not in said["result"], said
            return said["result"]["result"].get("value")


def fill(field, text):
    """Remplit un champ dans la page même. Pour un mot de passe, un geste à côté ferait croire que la copie ne se relit pas."""
    print("Rempli :", field, ask_page("""(() => {
      const field = document.querySelector('[aria-label="%s"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "%s");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      return field.value.length;
    })()""" % (field, text)), flush=True)


def press(button, answer, seconds=90):
    """Touche un bouton dans la page, et attend qu'elle réponde."""
    ask_page("""[...document.querySelectorAll("button")].find(b => b.textContent == "%s").click()""" % button)
    end = time.time() + seconds
    while time.time() < end:
        if ask_page("""document.body.innerText.includes("%s")""" % answer):
            print("Réponse :", answer, flush=True)
            return
        time.sleep(2)
    shot("echec")
    picture("echec")
    sys.exit(f"Rien après « {button} » : {answer}")


def launch():
    adb("shell", "am", "start", "-W", "-n", f"{APP}/{CODE}.MainActivity")
    # Pendant l'ouverture animée, un toucher ne fait que la passer.
    time.sleep(5)


def show_everything():
    """Un geste trop lent sur la page de bienvenue a pu choisir « Essentiel » : l'essai a besoin de toutes les pages."""
    if any(label(n) == "Raconte" for n in screen()):
        return
    print("Des pages sont cachées : on remet « Complet »", flush=True)
    tap(find("Réglages"))
    tap(find("Contenu"))
    tap(find("Complet"))
    tap(find("Accueil"))


def skip_tour(seconds=40):
    """La visite du début recouvre les tuiles : sans elle, l'essai touche l'app comme quelqu'un qui la connaît."""
    button = find("Passer la visite", seconds, required=False)
    if button is not None:
        tap(button)
        time.sleep(2)


def open_mental():
    # Si l'émulateur a relancé l'app entre-temps, elle revient à la page d'accueil : on recommence.
    for _ in range(3):
        # Android a pu tuer l'app avant d'écrire que la bienvenue était passée : elle la remontre, et c'est voulu.
        if find("Commencer la journée", 60, required=False) is None:
            leave_welcome()
        tap(find("Commencer la journée"))
        skip_tour(15)
        if find("Mental", 30, required=False) is not None:
            show_everything()
            return tap(find("Mental"))
    sys.exit("La page des tuiles ne s'ouvre pas")


def leave_welcome():
    find("C'est parti")
    for _ in range(3):
        # Tout en bas : un bouton à moitié visible se toucherait sur la barre de gestes du téléphone. On glisse à
        # gauche des boutons, car un geste trop lent est pris pour un appui et changerait ici ce que l'app montre ; mais pas
        # tout au bord, qui appartient au geste Retour d'Android.
        # Au clavier d'abord : aucun doigt, donc aucun appui.
        adb("shell", "input keyevent 93 93 93 93 93 93")
        time.sleep(3)
        button = next((n for n in screen() if label(n) == "C'est parti"), None)
        if button is None or button.get("bounds") == "[0,0][0,0]":
            for _ in range(6):
                adb("shell", "input", "swipe", "35", "950", "35", "250", "500")
                time.sleep(1)
        time.sleep(3)
        if b"mInputShown=true" in adb("shell", "dumpsys", "input_method"):
            adb("shell", "input", "keyevent", "BACK")
            time.sleep(3)
        tap(find("C'est parti"))
        if find("Commencer la journée", 40, required=False) is not None:
            return
        shot("0-bienvenue-bloquee")
        print("Bouton :", [n.get("bounds") for n in screen() if label(n) == "C'est parti"], flush=True)
    sys.exit("La page de bienvenue ne se quitte pas")


def exits():
    return adb("shell", "dumpsys", "activity", "exit-info", APP).decode(errors="replace")


# Deux processeurs pour un téléphone entier : tout est lent sans être figé. Android a une propriété pour ces machines, qui
# allonge ses délais avant de déclarer un gel ; elle se lit au démarrage du système.
adb("root", check=False)
time.sleep(5)
adb("wait-for-device")
adb("shell", "setprop ro.hw_timeout_multiplier 5; stop; start", check=False)
for _ in range(60):
    time.sleep(3)
    if adb("shell", "getprop", "init.svc.bootanim", check=False).strip() == b"stopped" and b"package:" in adb("shell", "pm", "path", "android", check=False):
        break
time.sleep(20)
adb("shell", "input", "keyevent", "82", check=False)
print("Délais allongés :", adb("shell", "getprop", "ro.hw_timeout_multiplier").decode().strip(), flush=True)

# Sans ça, « Pixel Launcher ne répond pas » recouvre l'écran quand l'émulateur est lent.
adb("shell", "settings", "put", "global", "hide_error_dialogs", "1")
# Pas de vraie carte graphique ici : à pleine résolution, les flous de la page bloquent l'émulateur.
adb("shell", "wm", "size", "540x1200")
adb("shell", "wm", "density", "210")
time.sleep(10)
# En silencieux, l'app se tait : l'émulateur n'a pas de vraie sortie audio. La partie « sons » le remet en marche.
adb("shell", "cmd", "audio", "set-ringer-mode", "SILENT", check=False)
# La mise à jour a sa propre partie : la refaire avant chacune des autres coûtait trois minutes à chaque publication.
light = part in ("widget", "sons", "traduction", "univers", "ludique", "instant", "parole")
adb("install", v2 if light else v1)
launch()
# La page de bienvenue, vue une seule fois.
find("Comment tu t'appelles")
shot("0-bienvenue")
leave_welcome()
# Un gel pendant que l'émulateur finit de démarrer n'est pas compté ; ensuite, aucun n'est accepté.
freezes = exits().count("(ANR)")
shot("1-ouverture")
if light:
    tap(find("Commencer la journée"))
    skip_tour()
    show_everything()
else:
    open_mental()
    tap(find("Joie"))
    find("Joie : pourquoi")
    shot("2-saisie")
    adb("shell", "input", "keyevent", "BACK")
    find("Sommeil et rêves")
    top = int(re.findall(r"\d+", find("Page d’accueil").get("bounds"))[1])
    assert top >= 30, f"Le contenu passe sous la barre d'état ({top} px)"
    shot("3-retour")
    time.sleep(8)  # laisse le stockage s'écrire sur le disque

    adb("install", "-r", v2)
    assert b"versionCode=2" in adb("shell", "dumpsys", "package", APP)
    launch()
    open_mental()
    find("Joie : pourquoi")
    shot("4-apres-mise-a-jour")
    # Récit : trié puis enregistré. Le clavier de l'émulateur ne tape pas les accents.
    adb("shell", "input", "keyevent", "BACK")
    tap(find("Raconte"))
    # La page d'avant a aussi des champs : attendre d'avoir vraiment changé de page.
    find("Raconte-moi ta journée")
    # Sur une petite machine, chaque lettre peut prendre plusieurs secondes, ou se perdre : attendre, et retaper au besoin.
    for _ in range(3):
        tap_field()
        adb("shell", "input", "text", "couru%s30%smin")
        for _ in range(25):
            written = any("couru 30 min" in label(n) for n in screen())
            if written:
                break
            time.sleep(2)
        if written:
            break
    for _ in range(3):
        # Le clavier glisse encore : le bouton visé aurait bougé le temps de le toucher.
        close_keyboard("Raconte-moi ta journée")
        tap(find("Ranger"))
        if find("Enregistrer dans ma journée", 40, required=False) is not None:
            break
    tap(find("Enregistrer dans ma journée"))
    find("Enregistré dans")
    shot("5-raconte")


def telephone():
    """Autres applis, musique, dictée, agenda et météo."""
    # Lexu doit s'ouvrir dans son appli quand elle est installée.
    tap(find("Bibliothèque"))
    tap(find("Remplir mes livres"))
    tap(find("Lire un fichier"))
    tap(find("Lexu"))
    adb("logcat", "-c")
    tap(find("Ouvrir Lexu"))
    log = adb("logcat", "-d").decode(errors="replace")
    assert re.search(r"START u0 .*cmp=fr\.nisshin\.app2/\S*\.FausseLexu", log), "Lexu ne s'ouvre pas dans son appli"
    print("Lexu ouverte dans son appli", flush=True)

    # Musique : pause, lecture et suivant doivent commander un autre lecteur sans quitter l'app.
    def player_got(word, button=None):
        # Un émulateur lent perd parfois un appui : on le refait.
        for _ in range(3):
            if button:
                tap(find(button))
            for _ in range(10):
                if word in adb("logcat", "-d", "-s", "FausseMusique:I").decode(errors="replace"):
                    return adb("logcat", "-c")
                time.sleep(1)
        sys.exit(f"Le lecteur n'a pas reçu : {word}")


    adb("shell", "am", "force-stop", APP)
    launch()
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Sons"))
    tap(find("Ma playlist"))
    tap_field()
    adb("shell", "input", "text", "tidal.com/playlist/ab")
    find("✓ Enregistrée")
    shot("6-reglages")
    adb("shell", "am", "startservice", "-n", f"{APP}/{CODE}.FausseMusique")
    player_got("LECTURE")
    # Le clavier cache la barre du bas : on le range d'abord.
    ok = find("OK", 5, required=False)
    if ok is not None:
        tap(ok)
        time.sleep(3)
    tap(find("Accueil"))
    adb("shell", "input", "keyevent", "HOME")
    time.sleep(2)
    launch()
    player_got("PAUSE", "Mettre en pause")
    player_got("LECTURE", "Lancer ma playlist")
    player_got("SUIVANT", "Morceau suivant")
    find("Sommeil et rêves")
    shot("7-musique")
    print("Musique commandée sans quitter l'app", flush=True)

    # Dictée : l'orbe demande le micro, écrit deux phrases à la suite, puis le micro se ferme.
    adb("shell", "settings", "put", "secure", "voice_recognition_service", f"{APP}/{CODE}.FausseVoix")
    tap(find("Raconte"))
    tap(find("Parler"))
    tap(find("While using the app", foreign=True))
    for _ in range(20):
        said = [label(n) for n in screen()]
        if any("J'ai couru 20 minutes. J'ai lu un livre" in t for t in said):
            break
        time.sleep(2)
    else:
        shot("echec")
        print(adb("logcat", "-d", "-s", "FausseVoix", "SpeechRecognizer").decode(errors="replace")[-3000:])
        sys.exit(f"Dictée non reçue : {said}")
    shot("8-dictee")
    tap(find("Arrêter"))
    find("Parler")
    adb("shell", "input", "keyevent", "BACK")
    print("Dictée écrite, micro fermé", flush=True)

    # Agenda : l'événement d'un agenda Google doit apparaître sur l'accueil, pas celui d'un agenda propre au téléphone.
    adb("shell", "am", "force-stop", APP)

    def add_event(kind, title, days=0):
        sync = f"?caller_is_syncadapter=true&account_name=essai&account_type={kind}"
        adb("shell", f"content insert --uri 'content://com.android.calendar/calendars{sync}' --bind account_name:s:essai "
            f"--bind account_type:s:{kind} --bind name:s:{title} --bind calendar_displayName:s:essai --bind calendar_color:i:255 "
            "--bind calendar_access_level:i:700 --bind ownerAccount:s:essai --bind visible:i:1 --bind sync_events:i:1")
        found = re.search(rb"_id=(\d+)", adb("shell", f"content query --uri content://com.android.calendar/calendars --projection _id --where \"name='{title}'\""))
        assert found, "Calendrier d'essai non créé"
        now = int(adb("shell", "date", "+%s")) + days * 86400
        adb("shell", f"content insert --uri content://com.android.calendar/events --bind calendar_id:i:{found[1].decode()} "
            f"--bind title:s:{title} --bind dtstart:l:{(now - 60) * 1000} --bind dtend:l:{(now + 1200) * 1000} --bind eventTimezone:s:UTC")

    # Au réveil, le fournisseur d'agendas efface ceux des comptes inconnus : on le laisse finir.
    adb("shell", "content query --uri content://com.android.calendar/calendars --projection _id")
    time.sleep(10)
    add_event("LOCAL", "Dentiste")
    add_event("com.google", "Karting")
    add_event("com.google", "Osteopathe", 200)
    launch()
    tap(find("Connecter Google Agenda"))
    shot("8-autorisation")
    tap(find("Allow", foreign=True))
    for _ in range(20):
        if any("Karting" in label(n) for n in screen()):
            break
        time.sleep(2)
    else:
        shot("echec")
        print([label(n) for n in screen()])
        print(adb("shell", "content query --uri content://com.android.calendar/events --projection title:dtstart:dtend:calendar_id", check=False).decode())
        sys.exit("L'événement n'apparaît pas")
    assert not any("Dentiste" in label(n) for n in screen()), "Un agenda hors Google est affiché"
    print("Agenda lu", flush=True)
    # Le carnet de santé lit l'année d'un coup, avec le numéro de chaque rendez-vous, et sait en ouvrir un nouveau.
    year = json.loads(ask_page("""(() => { const d = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
        return Telephone.agendaEntre(d(0), d(365)); })()"""))
    print("Année :", year, flush=True)
    far = [e for e in year["evenements"] if e["titre"] == "Osteopathe"]
    assert len(far) == 1 and far[0]["id"] and far[0]["rep"] is False, year
    assert not any(e["titre"] == "Dentiste" for e in year["evenements"]), year
    ask_page("Telephone.agendaAjouter('Ostéopathe', Date.now() + 864e5, Date.now() + 9e7, false)")
    time.sleep(6)
    shot("8-dans-l-agenda")
    print("Devant :", adb("shell", "dumpsys activity activities | grep -m1 -iE 'ResumedActivity'").decode(), flush=True)
    launch()

    # Météo : vraie recherche de ville et vrai relevé.
    tap(find("Choisir ma ville"))
    # Le premier champ est le prénom.
    tap_field(1)
    adb("shell", "input", "text", "Toulouse")
    adb("shell", "input", "keyevent", "ENTER")
    tap(find("Toulouse,"))
    find("Ville actuelle : Toulouse")
    tap(find("Accueil"))
    tap(find("Page d’accueil"))
    for _ in range(30):
        if any(re.match(r"-?\d+° · ", label(n)) for n in screen()):
            break
        time.sleep(2)
    else:
        shot("echec")
        print([label(n) for n in screen()])
        sys.exit("Pas de relevé météo")
    shot("9-accueil")
    print("Météo reçue", flush=True)

    # La copie par mail : une appli s'ouvre avec le fichier, et elle seule a le droit de le lire.
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Données"))
    tap(find("Envoyer par mail"))
    adb("shell", "input", "swipe", "270", "900", "270", "600", "400")
    time.sleep(2)
    adb("logcat", "-c")
    tap(find("Préparer le mail"))
    time.sleep(6)
    log = adb("logcat", "-d").decode(errors="replace")
    assert re.search(r"START u0 .*act=android\.intent\.action\.(SEND|CHOOSER)", log), "Aucun mail ne se prépare"
    assert "FATAL EXCEPTION" not in log, "L'envoi par mail ferme l'app"
    shot("9-mail")
    # L'essai tourne en administrateur, à qui rien n'est refusé : on lit comme une appli ordinaire (utilisateur 2000).
    refused = adb("shell", f"su 2000 content read --uri content://{APP}.piecejointe/x 2>&1", check=False)
    refused = refused.decode(errors="replace")
    print("Lecture par un autre :", refused[-300:], flush=True)
    assert "SecurityException" in refused and '"Joie"' not in refused, "La pièce jointe est lisible par tout le monde"
    print("Mail préparé, pièce jointe fermée aux autres", flush=True)

    # Le livre de l'année, en PDF.
    adb("shell", "am", "force-stop", APP)
    launch()
    tap(find("Commencer la journée"))
    tap(find("Calendrier"))
    tap(find("Année"))
    adb("shell", "input", "swipe", "270", "900", "270", "300", "400")
    time.sleep(2)
    tap(find("Ouvrir mon livre"))
    for _ in range(12):
        button = [n for n in screen() if label(n) == "Garder en PDF" and not under_menu(n)]
        if button:
            break
        adb("shell", "input", "swipe", "270", "900", "270", "300", "300")
        time.sleep(2)
    tap(button[0])
    for _ in range(20):
        if any("printspooler" in (n.get("package") or "") for n in screen()):
            break
        time.sleep(2)
    else:
        shot("echec")
        sys.exit("L'impression en PDF ne s'ouvre pas")
    shot("9-livre")
    print("Livre prêt en PDF", flush=True)


def protection():
    """Copie, chiffrement, verrou et liens."""
    # Copie : créer le fichier par le sélecteur d'Android, vérifier son contenu, puis le relire après une réinstallation.
    def open_copy():
        tap(find("Réglages"))
        tap(find("Données"))
        tap(find("Google Drive"))
        adb("shell", "input", "swipe", "270", "900", "270", "500", "400")
        time.sleep(2)


    def in_downloads():
        # Le sélecteur s'ouvre parfois ailleurs : on passe par son menu.
        if not any(label(n) in ("Downloads", "Files in Downloads") for n in screen()):
            tap(find("Show roots", foreign=True))
            tap(find("Downloads", foreign=True))


    def back_in_app(text):
        # Laisser le sélecteur se fermer seul : relancer l'app trop tôt annulerait le choix.
        for _ in range(40):
            nodes = screen()
            if any(n.get("package") == APP for n in nodes):
                break
            time.sleep(2)
        return find(text)


    tap(find("Commencer la journée"))
    open_copy()
    tap(find("Connecter Google Drive"))
    in_downloads()
    tap(next(n for n in screen() if label(n).upper() == "SAVE"))
    back_in_app("✓ Copie automatique")
    find("Dernière copie")
    shot("10-copie")
    saved = adb("shell", f"cat /sdcard/Download/{BACKUP}").decode()
    assert '"Joie"' in saved and '"Cardio"' in saved and json.loads(saved)["d"], saved[:300]

    # Mot de passe : le fichier doit devenir illisible, puis se rouvrir après réinstallation avec ce mot de passe seulement.
    SECRET = "karting-1234-nuit"
    # tap fait défiler lui-même jusqu'au menu : un geste de plus l'envoyait au-dessus de l'écran. Il doit vraiment s'ouvrir.
    for _ in range(3):
        tap(find("Mot de passe de la copie"))
        if find("Chiffrer la copie", 12, required=False) is not None:
            break
    time.sleep(2)
    fill("Mot de passe (12 caractères au moins)", SECRET)
    fill("Le même, une seconde fois", SECRET)
    press("Chiffrer la copie", "✓ La copie est chiffrée")
    for _ in range(20):
        saved = adb("shell", f"cat /sdcard/Download/{BACKUP}").decode()
        if '"chiffre"' in saved:
            break
        time.sleep(2)
    shot("11-chiffree")
    assert set(json.loads(saved)) == {"nisshin", "version", "sel", "iv", "donnees"} and "Joie" not in saved, saved[:300]
    print("Copie chiffrée", flush=True)

    # L'ordinateur : il réécrit la copie, et l'app la relit avec sa propre clé, sans redemander le mot de passe.
    def vault(action, text, *more):
        return subprocess.run(["node", "essais/outils/coffre.cjs", action, SECRET, *more], input=text.encode(),
                              capture_output=True, check=True).stdout.decode()

    def backup():
        return adb("shell", f"cat /sdcard/Download/{BACKUP}").decode()

    def until(what, test):
        for _ in range(30):
            if test():
                return
            time.sleep(2)
        shot("echec")
        sys.exit("Échange : toujours pas " + what)

    ask_page("""[...document.querySelectorAll("summary")].find(s => s.textContent.startsWith("Mon ordinateur")).click()""")
    time.sleep(1)
    ask_page("""document.querySelector('[data-nom="Échanger avec mon ordinateur"]').click()""")
    until("la marque de l'échange", lambda: '"synchro"' in vault("lire", backup()))
    with open("/tmp/nisshin-copie.json", "w") as f:
        f.write(vault("ajouter", backup(), "Venu de l'ordinateur"))
    # Par le même chemin que les applis, pour que sa date change aussi aux yeux d'Android.
    subprocess.run(["adb", "shell", f"cat > /sdcard/Download/{BACKUP}"], stdin=open("/tmp/nisshin-copie.json"), check=True)

    def arrived():
        ask_page("""[...document.querySelectorAll("button")].find(b => b.textContent == "Échanger maintenant")?.click()""")
        time.sleep(3)
        return ask_page("""localStorage["nisshin2.journal"].includes("Venu de l'ordinateur")""")

    until("ce que l'ordinateur a écrit", arrived)
    ask_page("""localStorage["nisshin2.aCopier"] = 1""")
    until("la réponse du téléphone", lambda: arrived() and '"essai":1' in vault("lire", backup()))
    assert "Venu de l'ordinateur" in vault("lire", backup()) and '"Joie"' in vault("lire", backup())
    shot("11-ordinateur")
    print("Échangé avec un ordinateur, toujours chiffré", flush=True)
    adb("uninstall", APP)
    adb("install", v2)
    launch()
    # Dès la bienvenue : retrouver son journal sur un téléphone tout neuf.
    tap(find("J'ai déjà une sauvegarde"))
    in_downloads()
    tap(find(BACKUP, foreign=True))
    back_in_app("Cette sauvegarde est chiffrée")
    for attempt, answer in (("pas-le-bon", "Ce n'est pas le bon mot de passe"), (SECRET, "Remplacer par la sauvegarde")):
        fill("Mot de passe de la copie", attempt)
        press("Ouvrir", answer)
    tap(find("Remplacer par la sauvegarde"))
    leave_welcome()
    tap(find("Commencer la journée"))
    tap(find("Mental"))
    find("Joie : pourquoi")
    print("Copie écrite, puis journal retrouvé après réinstallation", flush=True)
    tap(find("Accueil"))
    tap(find("Page d’accueil"))

    # Verrou : code du téléphone à l'ouverture et à l'entrée du Cercle.
    def asked():
        return any(label(n) == "Open Nisshin" and n.get("package") != APP for n in screen())


    def identity(code):
        """Répond à l'écran d'Android, qui n'appartient pas à l'app. Sans code, on annule."""
        for _ in range(40):
            if asked():
                break
            time.sleep(1)
        else:
            shot("echec")
            sys.exit(f"Android ne demande pas le code : {[label(n) for n in screen()]}")
        if code:
            adb("shell", "input", "text", code)
            adb("shell", "input", "keyevent", "ENTER")
        for _ in range(6):
            # Assez long pour que l'écran de code ait fini de se fermer : un Retour de trop quitterait l'app.
            time.sleep(6)
            if not asked():
                return
            # Un premier Retour ferme le clavier, le suivant l'écran de code.
            if not code:
                adb("shell", "input", "keyevent", "BACK")
        sys.exit("L'écran de code ne se ferme pas")


    adb("shell", "locksettings", "set-pin", "1234")
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Données"))
    tap(find("Verrou de l'app"))
    tap(find("Avec verrou"))
    identity("1234")
    shot("12-verrou")
    adb("shell", "am", "force-stop", APP)
    launch()
    identity(None)
    curtain = find("Unlock")
    assert not any(label(n).startswith("Commencer") for n in screen()), "Le journal est visible sous le verrou"
    shot("13-rideau")
    tap(curtain)
    identity("1234")
    tap(find("Commencer la journée"))
    tap(find("Cercle"))
    identity(None)
    # Un Retour de trop a pu mettre l'app en arrière-plan : elle redemande alors le code en revenant, et c'est voulu.
    if not any(n.get("package") == APP for n in screen()):
        launch()
        if asked():
            identity("1234")
    assert not any(label(n).startswith("+ Ajouter quelqu") for n in screen()), "Le Cercle s'ouvre sans le code"
    find("Sommeil et rêves")
    tap(find("Cercle"))
    identity("1234")
    find("+ Ajouter quelqu")
    print("Verrou demandé à l'ouverture et au Cercle", flush=True)
    # Code retiré du téléphone : l'app doit se rouvrir, sans enfermer la personne dehors.
    adb("shell", "locksettings", "clear", "--old", "1234")
    adb("shell", "am", "force-stop", APP)
    launch()
    find("Commencer la journée")

    # Les liens (playlist, œuvre, Letterboxd…) doivent partir vers le navigateur.
    adb("shell", "am", "force-stop", APP)
    adb("logcat", "-c")
    launch()
    find("En savoir plus")
    # L'accueil bouge encore un peu en arrivant : on laisse la page se poser, puis on laisse au navigateur le temps de venir.
    time.sleep(6)
    for _ in range(3):
        tap(find("En savoir plus"))
        for _ in range(10):
            log = adb("logcat", "-d").decode(errors="replace")
            opened = re.search(r"START u0 .*android.intent.action.VIEW dat=https://fr.wikipedia", log)
            if opened:
                break
            time.sleep(2)
        if opened:
            break
        launch()
    else:
        shot("echec")
        print("Visible :", [(label(n), n.get("bounds")) for n in screen() if label(n)])
        print("\n".join([l for l in log.splitlines() if "START u0" in l or "chromium" in l or "Nisshin" in l][-25:]))
        sys.exit("Le lien ne s'ouvre pas")
    print("Lien externe ouvert", flush=True)


def reminder():
    """Un rappel demandé pour 21 h arrive à 21 h, app fermée, sans rien dire du journal."""
    # Nous sommes le lendemain : l'app se recharge sur sa page d'accueil.
    launch()
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Rappels"))
    tap(find("Me rappeler de noter ma journée"))
    allow = find("Allow", seconds=20, required=False, foreign=True)
    if allow is not None:
        tap(allow)
    tap(find("Faire vibrer"))
    find("Certains téléphones")
    adb("shell", "input", "keyevent", "HOME")
    adb("shell", "am", "kill", APP)
    adb("root", check=False)
    time.sleep(5)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    adb("shell", "date $(date +%m%d)2059$(date +%Y).30")
    for _ in range(40):
        shown = adb("shell", "dumpsys", "notification", "--noredact").decode(errors="replace")
        if f"pkg={APP}" in shown:
            text = re.search(r"android.text=.*?\((.*?)\)\n", shown[shown.index(f"pkg={APP}"):])
            print("Rappel reçu :", text and text[1], flush=True)
            if "rappels-vibre" not in shown[shown.index(f"pkg={APP}"):]:
                sys.exit("Le rappel ne vibre pas")
            return
        time.sleep(5)
    print(adb("shell", "date").decode(), adb("shell", "dumpsys alarm | grep -A6 " + APP).decode()[:3000])
    sys.exit("Le rappel n'est pas arrivé")


def widget():
    """Un widget composé se pose, dit ce qu'il montre, ouvre l'app, et change tout seul de jour."""
    tap(find("Réglages"))
    # Les réglages se rouvrent sur l'onglet d'où l'on vient.
    tap(find("Moi"))
    tap(find("Mes widgets"))
    tap(find("Composer un widget"))
    # L'écran d'accueil d'un émulateur lent laisse parfois tomber l'ajout : on vérifie qu'il est posé, sinon on redemande.
    for _ in range(3):
        tap(find("Poser sur mon écran"))
        time.sleep(3)
        shot("w1-proposition")
        nodes = screen()
        print("Proposition :", [label(n) for n in nodes if label(n)][:20], flush=True)
        add = [n for n in nodes if label(n).lower() in ("add to home screen", "add automatically", "add")]
        if add:
            tap(add[0])
        time.sleep(6)
        placed = adb("shell", "dumpsys appwidget | sed -n '/^Widgets:/,/^Hosts:/p'").decode(errors="replace")
        if "fr.nisshin.widget.MienLarge" in placed:
            break
        # Si Android change la forme de sa réponse, la suite tranchera : le widget sera là, ou non.
        print("Pas encore posé ?", placed[:400], flush=True)
        print("Bouton :", [(label(n), n.get("bounds")) for n in nodes if label(n) in ("Poser sur mon écran", "Accueil", "Supprimer")])
        print("Suite :", [label(n) for n in nodes if label(n)][20:], flush=True)
        known = adb("shell", "dumpsys appwidget | grep -i -A3 nisshin").decode(errors="replace")
        print("Fournisseurs :", known[:1500], flush=True)
        log = adb("logcat", "-d").decode(errors="replace").splitlines()
        print("\n".join([l[:300] for l in log if re.search("chromium|AppWidget|Shortcut|" + APP, l)][-25:]), flush=True)
    adb("shell", "input", "keyevent", "HOME")
    moon = re.compile(r"(lune|quartier|croissant)", re.I)

    def on_home():
        """Le widget dit son adage, puis la phase de la lune."""
        for turn in range(20):
            # Faute de place, ou par caprice, l'écran d'accueil le range parfois sur la page suivante.
            if turn in (8, 14):
                adb("shell", "input", "swipe", "900", "1100", "150", "1100", "300")
                time.sleep(2)
            nodes = screen()
            # L'app est encore devant : la touche Accueil a été pressée trop tôt.
            if any(label(n) == "Bibliothèque" for n in nodes):
                adb("shell", "input", "keyevent", "HOME")
            for n in nodes:
                if n.get("package") == APP and moon.search(label(n)) and ", " in label(n):
                    return n
            time.sleep(2)
        shot("echec")
        print("Visible :", [(label(n), n.get("package")) for n in screen() if label(n)])
        print(adb("logcat", "-d").decode(errors="replace")[-6000:])
        sys.exit("Le widget n'est pas sur l'écran d'accueil")

    before = label(on_home())
    print("Widget :", before, flush=True)
    shot("w2-accueil")
    # Le micro, en bas à droite, mène droit à « Raconte ».
    mic = [n for n in screen() if label(n) in ("Tell my day", "Raconter ma journée")]
    assert mic, "Pas de micro sur le widget"
    tap(mic[0])
    find("Raconte-moi ta journée", 60)
    print("Le micro ouvre Raconte", flush=True)
    adb("shell", "input", "keyevent", "HOME")
    time.sleep(3)
    # App fermée : le toucher l'ouvre quand même.
    adb("shell", "am", "kill", APP)
    time.sleep(3)
    tap(on_home())
    find("Commencer la journée")
    print("Le widget ouvre l'app, même fermée", flush=True)
    # Le lendemain, sans ouvrir l'app : l'image suivante prend le relais.
    adb("shell", "input", "keyevent", "HOME")
    adb("root", check=False)
    time.sleep(5)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    adb("shell", "date $(date -d @$(($(date +%s)+86400)) +%m%d%H%M%Y.%S)")
    adb("shell", "am", "broadcast", "-a", "fr.nisshin.WIDGET", "-n", f"{APP}/fr.nisshin.widget.MienLarge")
    time.sleep(4)
    after = label(on_home())
    print("Demain :", after, flush=True)
    assert before != after, "Le widget ne change pas de jour"
    shot("w3-lendemain")
    # En dernier : la notification et le changement d'heure dérangent l'écran d'accueil.
    reminder()


def sounds():
    """Sons au toucher et musique : l'app reste devant, répond, et ne se ferme pas."""
    adb("shell", "cmd", "audio", "set-ringer-mode", "NORMAL")
    pid = lambda: adb("shell", "pidof", APP, check=False).split()[:1]
    before = pid()
    # La carte du monde se lit dans l'APK : la règle de sécurité d'Android doit le permettre.
    tap(find("Planner"))
    tap(find("Mes pays"))
    tap(find("Mes voyages et la carte"))
    find("Touche un pays pour l'ouvrir.")
    shot("carte-du-monde")
    for name in ("Cercle", "Bibliothèque", "Raconte", "Réglages", "Accueil") * 3:
        tap(find(name))
    find("Sommeil et rêves")
    tap(find("Musique"))
    find("Pause")
    time.sleep(25)
    log = adb("logcat", "-d").decode(errors="replace")
    print("\n".join([l for l in log.splitlines() if re.search("AAudio|AudioTrack|AudioContext|chromium", l)][-15:])[:3000])
    for name in ("Réglages", "Accueil", "Cercle", "Accueil"):
        tap(find(name))
    tap(find("Pause"))
    find("Musique")
    # Garder sa voix : Android demande le micro, la page enregistre, et le son se relit.
    tap(find("Raconte"))
    tap(find("Garder ma voix, sans l'écrire"))
    tap(find("Parler"))
    allow = find("While using the app", seconds=10, required=False, foreign=True)
    if allow is not None:
        tap(allow)
    # L'émulateur n'a pas de micro : Android peut couper l'enregistrement de lui-même au bout de quelques secondes.
    for _ in range(4):
        stop = find("Arrêter", seconds=8, required=False)
        if stop is not None:
            time.sleep(3)
            tap(stop)
        # Coupé avant d'avoir rien pris, l'app doit le dire, et laisser recommencer.
        if find("Rien n'a été enregistré", seconds=6, required=False) is None:
            break
        print("Micro coupé aussitôt : l'app le dit, on recommence", flush=True)
        tap(find("Parler"))
    find("C'est dans la boîte")
    shot("voix")
    with open(f"{shots}/voix.png", "rb") as f:
        print("IMAGE voix", base64.b64encode(f.read()).decode(), flush=True)
    log = adb("logcat", "-d").decode(errors="replace").splitlines()
    print("\n".join([l[:300] for l in log if re.search("CONSOLE|AudioRecord|MediaRecorder|cr_|AudioFlinger", l)][-40:]), flush=True)
    print([(label(n), n.get("bounds")) for n in screen() if label(n)], flush=True)
    tap(find("Garder"))
    tap(find("Écouter"))
    time.sleep(2)
    assert find("Illisible", seconds=3, required=False) is None, "La voix gardée ne se relit pas"
    print("Voix gardée et relue", flush=True)
    assert before and pid() == before, "L'app s'est fermée pendant les sons"
    print("Sons et musique joués, app toujours là", flush=True)


def notification():
    """Ce qu'Android montre de l'app, ou rien."""
    said = adb("shell", "dumpsys", "notification", "--noredact").decode(errors="replace").split("Notification List:")[-1]
    # Deux à la fois, Android les regroupe sous une ligne à lui, qui vient en premier : on lit toutes celles de l'app.
    return "\n".join(r for r in re.split(r"(?=NotificationRecord\()", said) if f"pkg={APP}" in r[:300])


def wait_for(text):
    for _ in range(40):
        if text in notification():
            return
        time.sleep(3)
    print(notification()[:3000], adb("shell", "dumpsys alarm | grep -A4 " + APP).decode(errors="replace")[:3000], flush=True)
    sys.exit(f"Aucune notification avec « {text} »")


def playful():
    """Une question arrive en notification, se répond d'un bouton sans ouvrir l'app, et le soir donne le résultat."""
    tap(find("Réglages"))
    tap(find("Notifications ludiques"))
    tap(find("Apprendre en passant"))
    allow = find("Allow", seconds=20, required=False, foreign=True)
    if allow is not None:
        tap(allow)
    # Celle avec une image si possible : c'est la plus fragile. On la met en tête, et Android la reçoit comme les autres.
    asked = json.loads(ask_page("""(async () => {
        const plan = JSON.parse(localStorage["nisshin2.ludiquePlan"]);
        plan[0].c = "peintre:vague";
        localStorage["nisshin2.ludiquePlan"] = JSON.stringify(plan);
        setTimeout(() => location.reload(), 200);
        return JSON.stringify(plan[0]);
    })()"""))
    # L'arbre des lecteurs d'écran ne suit pas ce rechargement : on demande à la page elle-même.
    for _ in range(40):
        time.sleep(3)
        try:
            if ask_page("""!!document.querySelector(".start") && localStorage["nisshin2.ludiquePlan"].includes("peintre:vague")"""):
                break
        except (AssertionError, OSError, StopIteration, ValueError) as e:
            print("La page se recharge :", type(e).__name__, flush=True)
    else:
        sys.exit("La page ne s'est pas rechargée")
    time.sleep(10)
    adb("shell", "input", "keyevent", "HOME")
    adb("root", check=False)
    time.sleep(5)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    adb("shell", "date", f"@{asked['t'] // 1000 - 25}")
    wait_for("Qui a peint ce tableau")
    shown = notification()
    assert "actions=3" in shown.replace(" ", "") or shown.count("PendingIntent") >= 4, shown[:3000]
    adb("shell", "cmd", "statusbar", "expand-notifications")
    time.sleep(6)
    shot("q-question")
    answer = find("Hokusai", seconds=30, required=False, foreign=True)
    if answer is None:
        # Repliée : on la déroule d'un geste à deux doigts, ou en tirant dessus.
        title = find("Qui a peint ce tableau ?", foreign=True)
        x, y = [int(v) for v in re.findall(r"\d+", title.get("bounds"))][:2]
        adb("shell", "input", "swipe", str(x + 60), str(y + 10), str(x + 60), str(y + 420), "700")
        time.sleep(3)
        answer = find("Hokusai", foreign=True)
    a, b, c, d = map(int, re.findall(r"\d+", answer.get("bounds")))
    adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2))
    time.sleep(4)
    assert "Qui a peint" not in notification(), "La notification reste après la réponse"
    kept = adb("shell", f"cat /data/data/{APP}/shared_prefs/ludique.xml").decode(errors="replace")
    assert str(asked["t"]) in kept.split('name="reponses"')[1][:200], kept[-600:]
    print("Répondu depuis la notification, l'app fermée", flush=True)
    adb("shell", "cmd", "statusbar", "collapse")

    # Le soir : le résultat, et la page qu'il ouvre.
    adb("shell", "date", f"@{asked['t'] // 1000 + 60}")
    adb("shell", "date $(date +%m%d)2059$(date +%Y).30")
    wait_for("1 sur 1 aujourd'hui")
    adb("shell", "cmd", "statusbar", "expand-notifications")
    time.sleep(6)
    shot("q-resultat")
    tap(find("1 sur 1 aujourd'hui", foreign=True))
    find("Ce que j'ai appris")
    find("Aujourd'hui · 1 sur 1")
    print("Résultat du soir reçu, et la réponse est dans l'app", flush=True)


def moments():
    """L'instant au hasard ouvre la caméra, une pastille NFC répond sans ouvrir l'app, et trop de questions laissées demandent si l'on arrête."""
    when = json.loads(ask_page("""(async () => {
        localStorage["nisshin2.ludique"] = JSON.stringify({ actifs: true, combien: 1, instant: "2", de: "10:00", a: "20:00" });
        localStorage["nisshin2.bienvenue"] = "vue";
        setTimeout(() => location.reload(), 200);
        return "true";
    })()"""))
    for _ in range(40):
        time.sleep(3)
        try:
            when = json.loads(ask_page("""(() => {
                const plan = JSON.parse(localStorage["nisshin2.ludiquePlan"] ?? "[]").filter(p => p.c == "instant" && p.t > Date.now());
                return document.querySelector(".start") && plan.length ? String(plan[0].t) : "0";
            })()"""))
            if when:
                break
        except (AssertionError, OSError, StopIteration, ValueError) as e:
            print("La page se recharge :", type(e).__name__, flush=True)
    assert when, "Aucun instant prévu"
    adb("shell", f"pm grant {APP} android.permission.POST_NOTIFICATIONS", check=False)
    time.sleep(5)
    adb("shell", "input", "keyevent", "HOME")
    adb("root", check=False)
    time.sleep(5)
    adb("shell", "settings", "put", "global", "auto_time", "0")
    adb("shell", "date", f"@{when // 1000 - 25}")
    wait_for("Maintenant.")
    adb("shell", "cmd", "statusbar", "expand-notifications")
    time.sleep(6)
    shot("i-instant")
    tap(find("Maintenant.", foreign=True))
    allow = find("While using the app", seconds=60, required=False, foreign=True)
    shot("i-permission")
    assert allow is not None, "Android ne demande pas la caméra"
    tap(allow)
    for _ in range(40):
        time.sleep(3)
        if ask_page("""(document.querySelector(".viseur video")?.videoWidth ?? 0) > 0"""):
            break
    else:
        shot("i-echec")
        sys.exit("La caméra ne s'ouvre pas")
    assert "Maintenant." not in notification(), "La notification reste une fois ouverte"
    shot("i-camera")
    ask_page("""document.querySelector(".declencheur").click()""")
    for _ in range(20):
        time.sleep(3)
        if ask_page("""[...document.querySelectorAll('[role="dialog"] .btn')].some(b => b.textContent == "Garder")"""):
            break
    press("Garder", "Habitudes")
    for _ in range(20):
        time.sleep(3)
        if ask_page("""!!document.querySelector(".case-du-jour img, .photo-du-jour img")"""):
            break
    else:
        sys.exit("La seconde n'est pas devenue la photo du jour")
    size = ask_page("""new Promise(r => { const o = indexedDB.open("nisshin2", 1); o.onsuccess = () => {
        const s = o.result.transaction("rayon").objectStore("rayon"), c = s.getAllKeys();
        c.onsuccess = () => { const v = s.get(c.result.find(x => String(x).startsWith("seconde:"))); v.onsuccess = () => r(v.result?.size ?? 0); }; }; })""")
    assert size > 1000, size
    print("Une seconde filmée par la notification :", size, "octets", flush=True)
    shot("i-gardee")

    # Une pastille : Android répond sans la page. Un émulateur n'a pas de lecteur NFC, on lui envoie ce qu'il aurait lu.
    ask_page("""window.Telephone.nfcPreparer(JSON.stringify({ inconnue: "Inconnue", pastilles: [
        { id: "etui", s: "chrono", debut: "Guitare, c'est parti", dit: "Guitare · # min, c'est noté" },
        { id: "lit", s: "coucher", dit: "Bonne nuit, c'est noté" }] }))""")
    adb("shell", "input", "keyevent", "HOME")
    time.sleep(3)
    touch = lambda tag: (adb("shell", "am", "start", "-a", "android.nfc.action.NDEF_DISCOVERED", "-d", f"nisshin://pastille/{tag}", APP), time.sleep(4))
    adb("shell", "am", "start", "-a", "android.nfc.action.NDEF_DISCOVERED", "-d", "nisshin://pastille/etui", APP)
    # Le mot d'Android ne reste que trois secondes et demie.
    said = ""
    for _ in range(6):
        said = adb("shell", "dumpsys window windows | grep -i toast", check=False).decode(errors="replace")
        if said:
            break
        time.sleep(0.4)
    shot("i-pastille")
    assert said, "La pastille ne dit rien à l'écran"
    time.sleep(4)
    assert ask_page("window.Telephone.nfcTouches()") == "[]", "Le chrono a compté avant la fin"
    touch("etui")
    touch("lit")
    touched = json.loads(ask_page("window.Telephone.nfcTouches()"))
    assert [t["id"] for t in touched] == ["etui", "lit"] and touched[0]["m"] >= 1, touched
    print("Pastilles :", touched, flush=True)

    # Trop de questions sans réponse : Android demande s'il faut continuer, et l'app suit.
    ask_page("""(() => {
        const base = { actif: true, son: false, canal: "Notifications ludiques", soir: "", resultat: "# / #" };
        window.Telephone.ludique(JSON.stringify({ ...base,
            lasse: { apres: 0, titre: "On continue les questions ?", texte: "Essai", choix: ["Continuer", "Une par jour", "Arrêter"] },
            questions: [{ t: Date.now() + 25000, titre: "Vrai ou faux ?", texte: "Essai", choix: ["Vrai", "Faux"], bonne: 0, nom: "", img: "" }] }));
        return true;
    })()""")
    wait_for("On continue les questions")
    adb("shell", "cmd", "statusbar", "expand-notifications")
    time.sleep(6)
    shot("i-lasse")
    stop = find("Arrêter", seconds=30, required=False, foreign=True)
    if stop is None:
        title = find("On continue les questions ?", foreign=True)
        x, y = [int(v) for v in re.findall(r"\d+", title.get("bounds"))][:2]
        adb("shell", "input", "swipe", str(x + 60), str(y + 10), str(x + 60), str(y + 420), "700")
        time.sleep(3)
        stop = find("Arrêter", foreign=True)
    a, b, c, d = map(int, re.findall(r"\d+", stop.get("bounds")))
    adb("shell", "input", "tap", str((a + c) // 2), str((b + d) // 2))
    time.sleep(4)
    adb("shell", "cmd", "statusbar", "collapse")
    launch()
    for _ in range(20):
        time.sleep(3)
        if ask_page("""JSON.parse(localStorage["nisshin2.ludique"]).actifs === false"""):
            break
    else:
        sys.exit("« Arrêter » n'a pas coupé les questions")
    print("Arrêtées depuis la notification", flush=True)


def speech():
    """Une voix se télécharge pour de vrai, parle sur le téléphone, même sans réseau, et s'efface."""
    def ask(voice, text):
        """Fait dire une phrase, et rend ce que la page a reçu : la durée du son, et le temps qu'il a fallu."""
        return json.loads(ask_page("""new Promise(fin => {
            const avant = window.parole, debut = performance.now(), n = 90000 + Math.floor(debut);
            window.parole = (type, valeur) => {
                const [numero, son = ""] = valeur.split(" ");
                if (+numero != n || (type != "son" && type != "rate")) return avant(type, valeur);
                window.parole = avant;
                const octets = son ? atob(son) : "", lire = o => octets.charCodeAt(o) | octets.charCodeAt(o + 1) << 8 | octets.charCodeAt(o + 2) << 16;
                let fort = 0;
                for (let i = 44; i < octets.length; i += 2) fort = Math.max(fort, Math.abs((octets.charCodeAt(i) | octets.charCodeAt(i + 1) << 8) << 16 >> 16));
                fin(JSON.stringify({ type, duree: son ? (octets.length - 44) / 2 / lire(24) : 0, fort, attente: Math.round(performance.now() - debut) }));
            };
            window.Telephone.paroleDire(n, %s, %s, 1, "fr");
        })""" % (json.dumps(text), json.dumps(voice))))


    text = "Bonjour. Le mot du jour : truculent, haut en couleur."
    ask_page("window.Telephone.paroleTelecharger('upmc')")
    for _ in range(60):
        if "upmc" in ask_page("window.Telephone.paroleVoix()"):
            break
        time.sleep(4)
    else:
        sys.exit("La voix ne s'est pas téléchargée")
    print("Voix téléchargée", flush=True)
    for state in ("disable", "disable"):
        adb("shell", "svc", "wifi", state)
        adb("shell", "svc", "data", state)
    for _ in range(2):
        said = ask("upmc", text)
        print("Sans réseau :", said, flush=True)
        assert said["type"] == "son" and 2 < said["duree"] < 9 and said["fort"] > 3000, said
    adb("shell", "svc", "wifi", "enable")
    adb("shell", "svc", "data", "enable")
    # Celle d'Android : l'émulateur n'en a pas toujours une française, mais il répond toujours.
    print("Celle du téléphone :", ask("", text), flush=True)
    # L'accueil se raconte : les panneaux s'éclairent.
    ask_page("""localStorage["nisshin2.voixLue"] = '{"fr":"pierre"}'""")
    ask_page("setTimeout(() => location.reload(), 200)")
    for _ in range(40):
        time.sleep(3)
        try:
            if ask_page("!!document.querySelector('.haut-parleur')"):
                break
        except (AssertionError, OSError, StopIteration, ValueError) as e:
            print("La page se recharge :", type(e).__name__, flush=True)
    time.sleep(8)
    ask_page("document.querySelector('.haut-parleur').click()")
    for _ in range(60):
        if ask_page("!!document.querySelector('.art.se-dit .frame img')?.style.transform"):
            break
        time.sleep(1)
    else:
        shot("v-echec")
        sys.exit("L'accueil ne se raconte pas")
    time.sleep(2)
    shot("v-accueil")
    ask_page("window.Telephone.paroleEffacer('upmc')")
    for _ in range(20):
        if not ask_page("window.Telephone.paroleVoix()"):
            break
        time.sleep(1)
    else:
        sys.exit("La voix ne s'efface pas")
    print("Voix effacée", flush=True)


def sante():
    """Health Connect, le vrai : une fausse montre y range une nuit et des pas, l'app demande l'accès et les lit."""
    for name in ("WRITE_SLEEP", "WRITE_STEPS", "WRITE_NUTRITION"):
        print(adb("shell", f"pm grant {APP} android.permission.health.{name} 2>&1", check=False).decode(), flush=True)
    adb("shell", "am", "force-stop", APP)
    launch()
    adb("logcat", "-c")
    adb("shell", "am", "startservice", "-n", f"{APP}/{CODE}.FausseMontre")
    for _ in range(30):
        said = adb("logcat", "-d", "-s", "FausseMontre:I").decode(errors="replace")
        if "RANGE" in said:
            break
        time.sleep(2)
    else:
        print(adb("logcat", "-d", check=False).decode(errors="replace")[-6000:])
        sys.exit(f"La fausse montre n'a rien rangé : {said}")
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Moi"))
    tap(find("Montre et santé"))
    tap(find("Connecter Health Connect"))
    # Les écrans d'Android : une présentation la première fois, puis « tout autoriser ».
    for _ in range(40):
        nodes = {label(n): n for n in screen()}
        if any(t.startswith("Remplir mon sommeil") for t in nodes):
            break
        shot("s1-autorisation")
        print("Écran :", [t for t in nodes if t][:14], flush=True)
        everything, allow = nodes.get("Allow all"), nodes.get("Allow")
        if "Get started" in nodes:
            tap(nodes["Get started"])
        elif allow is not None and allow.get("enabled") == "true":
            tap(allow)
        elif everything is not None:
            tap(everything)
        time.sleep(2)
    else:
        shot("echec")
        sys.exit("L'accès à la santé n'a pas été donné")
    find("Dernière nuit : 23:10 → 06:25")
    shot("s2-recu")
    # Les pas arrivent après une seconde lecture, quand Android ne sait pas en faire le total.
    for _ in range(15):
        found = [label(n) for n in screen() if "Dernière nuit" in label(n)]
        if found and "8" in found[0].split("Pas")[-1]:
            break
        time.sleep(2)
    assert re.search(r"8\D?431", found[0]), found
    print("Reçu :", found, flush=True)
    # Les repas ont leur propre interrupteur, et leur propre ligne.
    find("Dernier repas reçu")
    # Le temps d'écran : Android compte, une fois l'accès donné.
    adb("shell", "appops", "set", APP, "GET_USAGE_STATS", "allow")
    adb("shell", "am", "force-stop", APP)
    launch()
    tap(find("Commencer la journée"))
    tap(find("Réglages"))
    tap(find("Temps d'écran"))
    tap(find("Remplir mon temps d'écran"))
    for _ in range(15):
        minutes = [label(n) for n in screen() if re.match(r"^\d+ ?(min|h)", label(n))]
        if minutes:
            break
        time.sleep(2)
    assert minutes, "Aucune minute d'écran reçue"
    print("Écran :", minutes, flush=True)


# Écrit une phrase dans la page comme le ferait une main, et attend ce qu'en dit le traducteur.
WRITE = """(async () => {
  const wait = async (what, seconds) => {
    for (let i = 0; i < seconds * 5; i++) {
      const found = what();
      if (found) return found;
      await new Promise(r => setTimeout(r, 200));
    }
    throw Error("Rien : " + what);
  };
  const button = text => [...document.querySelectorAll("button")].find(b => b.textContent == text);
  const said = () => [...document.querySelectorAll("[role=status]")].map(p => p.textContent).find(t => /redit|pas réussi/.test(t));
  const before = said();
  const field = document.querySelector('[aria-label="Une nouvelle affirmation"]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "%s");
  field.dispatchEvent(new Event("input", { bubbles: true }));
  button("Ajouter").click();
  if (%s) (await wait(() => button("Les écrire en japonais"), 10)).click();
  const answer = await wait(() => said() != before && said(), 330);
  window.scrollTo(0, 0);
  return answer + " | " + [...document.querySelectorAll(".affirmations .calligraphie")].slice(0, 2)
    .map(c => [...c.querySelectorAll("[aria-label]")].map(x => x.getAttribute("aria-label")).join("/") || c.textContent).join(" ; ");
})()"""


def translation():
    """Le vrai traducteur de Google : ses langues se téléchargent, puis une phrase à soi s'écrit en japonais."""
    adb("shell", "am", "force-stop", APP)
    launch()
    tap(find("Commencer la journée"))
    tap(find("Planner"))
    tap(find("Mes affirmations"))
    time.sleep(4)
    adb("root", check=False)
    time.sleep(4)
    print("Vers Google :", adb("shell", "curl -sS -m 20 -o /dev/null -w '%{http_code} %{speed_download}' "
          "https://dl.google.com/android/repository/repository2-1.xml 2>&1", check=False).decode()[:300], flush=True)
    done = threading.Event()

    def follow():
        """Où en est chaque langue qui se télécharge."""
        while not done.wait(25):
            rows = adb("shell", "content query --uri content://downloads/all_downloads "
                       "--projection uri:status:current_bytes:total_bytes:lastmod 2>&1", check=False).decode()
            print("Téléchargements :", rows.replace("\n", " ; ")[:900], flush=True)

    threading.Thread(target=follow, daemon=True).start()
    said = ask_page(WRITE % ("Je vais au bout", "true"))
    done.set()
    log = adb("logcat", "-d", check=False).decode(errors="replace").splitlines()
    for l in [l for l in log if re.search("Traducteur|MlKit|mlkit|ranslat|DownloadManager", l)][-60:]:
        print("Journal :", l[:400], flush=True)
    print("Traduit :", said, flush=True)
    time.sleep(3)
    shot("t1-japonais")
    assert re.search("redit.*[぀-ヿ一-鿿]", said), said
    # Sans réseau, tout doit encore marcher : rien ne sort du téléphone.
    adb("shell", "svc wifi disable; svc data disable")
    time.sleep(5)
    said = ask_page(WRITE % ("Je crois en moi", "false"))
    print("Sans réseau :", said, flush=True)
    time.sleep(3)
    shot("t2-sans-reseau")
    assert re.search("redit.*[぀-ヿ一-鿿]", said), said


# Dans la page : ouvrir les réglages de style, choisir un univers, puis aller voir une autre page.
WORLD = """(async () => {
  const rest = ms => new Promise(r => setTimeout(r, ms));
  const wait = async what => {
    for (let i = 0; i < 100; i++, await rest(200)) if (what()) return what();
    throw Error("Rien : " + what);
  };
  const touch = async what => (await wait(what)).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const menu = name => () => document.querySelector(`nav [aria-label="${name}"]`);
  await touch(menu("Réglages"));
  await touch(() => [...document.querySelectorAll(".onglet")].find(b => b.textContent.trim() == "Style"));
  if (!document.querySelector(".cartes-d-univers"))
    await touch(() => [...document.querySelectorAll(".bascule")].find(b => /Changer d'univers/.test(b.textContent)));
  await touch(() => document.querySelector(".carte-%s"));
  await wait(() => document.body.dataset.u == "%s");
  await touch(menu("Accueil"));
  await wait(() => document.querySelector("[data-tuile]"));
  await document.fonts.ready;
  await rest(1500);
  // Combien d'images en une seconde : l'émulateur dessine sans carte graphique, un téléphone fera bien mieux.
  let frames = 0;
  const start = performance.now();
  while (performance.now() - start < 1000) await new Promise(r => requestAnimationFrame(r)), frames++;
  const missing = [...document.fonts].filter(f => f.status == "error").map(f => f.family);
  const broken = [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src);
  return JSON.stringify({ missing, broken, frames, wide: document.documentElement.scrollWidth - innerWidth });
})()"""


def worlds():
    """Les cinq univers dans le navigateur d'Android : leurs polices et leurs images sont là, rien ne déborde, et tout s'éteint."""
    tap(find("Réglages"))
    find("Style")
    for name in ("sumi", "veille", "generique", "courbes", "pedalier"):
        said = json.loads(ask_page(WORLD % (name, name)))
        print("Univers", name, said, flush=True)
        # L'écran d'un émulateur a plusieurs secondes de retard sur la page.
        time.sleep(5)
        shot("u-" + name)
        assert not said["missing"] and not said["broken"] and said["wide"] <= 0, said
    # Rouverte, l'app garde le sien, et son ouverture passe.
    adb("shell", "am", "force-stop", APP)
    launch()
    # Tuée juste après un changement, l'app le retrouve par le filet (la base), une seconde ou deux après son premier dessin.
    for _ in range(30):
        shown = ask_page("document.body.dataset.u ?? 'aucun'")
        print("Rouverte :", shown, flush=True)
        if shown == "pedalier":
            break
        time.sleep(2)
    assert shown == "pedalier", shown
    shot("u-ouverture")
    find("Commencer la journée")
    time.sleep(5)
    shot("u-ouverte")


time.sleep(8)
if part == "univers":
    worlds()
elif part == "traduction":
    translation()
elif part == "sons":
    sounds()
elif part == "ludique":
    playful()
elif part == "instant":
    moments()
elif part == "parole":
    speech()
elif part == "widget":
    widget()
elif part == "telephone":
    telephone()
elif part == "sante":
    sante()
elif part == "protection":
    adb("shell", "am", "force-stop", APP)
    launch()
    protection()

# Rien ne sort d'ici que par le journal : les images du widget y passent en texte.
PICTURES = {"ludique": ("q-question", "q-resultat"), "parole": ("v-accueil",), "instant": ("i-instant", "i-permission", "i-camera", "i-gardee", "i-pastille", "i-lasse"), "widget": ("w1-proposition", "w2-accueil", "w3-lendemain"), "traduction": ("t1-japonais", "t2-sans-reseau"),
            "univers": ("u-sumi", "u-veille", "u-generique", "u-courbes", "u-pedalier", "u-ouverture", "u-ouverte")}
for name in PICTURES.get(part, ()):
    picture(name)

report = exits()
assert "CRASH" not in report and report.count("(ANR)") <= freezes, report
print("OK : le retour fonctionne et les données survivent à la mise à jour.")
