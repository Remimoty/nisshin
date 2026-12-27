"""Temporaire : quitte et rouvre l'app en boucle, compte les gels et montre où l'app était bloquée."""
import re, subprocess, sys, time
APP = "fr.nisshin.app"
def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True, timeout=180).stdout.decode(errors="replace")
def anrs():
    return adb("shell", "dumpsys", "activity", "exit-info", APP).count("(ANR)")
adb("root"); time.sleep(4)
adb("shell", "settings put global hide_error_dialogs 1; wm size 540x1200; wm density 210")
time.sleep(10)
adb("install", sys.argv[1])
adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity"); time.sleep(30)
print("GEL au premier démarrage :", anrs(), flush=True)
total = 0
for i in range(6):
    before = anrs()
    if i % 2 == 0:  # comme dans l'essai : app relancée, page des tuiles, puis lecteur démarré
        adb("shell", "am", "force-stop", APP); adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity"); time.sleep(8)
        adb("shell", "input tap 270 1090"); time.sleep(3)
        adb("shell", "am", "startservice", "-n", f"{APP}/.FausseMusique"); time.sleep(2)
    adb("shell", "input keyevent HOME"); time.sleep(2)
    t = re.search(r"TotalTime: (\d+)", adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")); time.sleep(9)
    n = anrs() - before; total += n
    print(f"GEL tour {i} : {n}, ouverture {t and t[1]} ms", flush=True)
    if n and total < 3:
        tr = adb("shell", "cat $(ls -t /data/anr/anr_* | head -1)")
        print("\n".join(re.findall(r"^Subject:.*", tr, re.M)))
        m = re.search(r"Cmd line: " + re.escape(APP) + r"\n.*?(\"main\" prio.*?)\n\n", tr, re.S)
        print(m[1][:900] if m else "pas de trace")
        r = re.search(r'"RenderThread" .*?\n\n', tr[m.start():] if m else tr, re.S)
        print(r[0][:3000] if r else "pas de RenderThread")
        print("\n".join(re.findall(r"^.*(?:Load:|CPU usage from|TOTAL).*$", tr, re.M)[:6]), flush=True)
print("GEL TOTAL", total)
