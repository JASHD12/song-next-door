#!/usr/bin/env python3
"""Drives the app on a pretend phone with adb, like a listener. drive.py <folder with the APKs> <folder for pictures>
Every step makes a picture and one line. A step that fails does not stop the next ones."""
import json, os, re, subprocess, sys, time
from PIL import Image, ImageChops
import xml.etree.ElementTree as ET
APK, OUT = sys.argv[1:3]; APP = "com.songnextdoor.app"; os.makedirs(OUT, exist_ok=True)
count = 0; results = []; notes = {}

def adb(*args, time_limit=60, raw=False):
    try: r = subprocess.run(["adb", *args], capture_output=True, timeout=time_limit)
    except subprocess.TimeoutExpired: return b"" if raw else "TIMEOUT"
    return r.stdout if raw else (r.stdout + r.stderr).decode("utf8", "replace").replace("\r", "")
def sh(cmd, **k): return adb("shell", cmd, **k)
API = int(sh("getprop ro.build.version.sdk").strip() or 0)

def shot(name):
    global count; count += 1
    data = adb("exec-out", "screencap", "-p", raw=True)
    path = f"{OUT}/{count:02d}-{re.sub(r'[^a-z0-9]+', '-', name.lower())}.png"
    open(path, "wb").write(data); return path

class Thing:
    def __init__(s, n):
        s.text, s.desc = n.get("text") or "", n.get("content-desc") or ""
        s.box = list(map(int, re.findall(r"-?\d+", n.get("bounds") or "[0,0][0,0]"))); s.click = n.get("clickable") == "true"
        s.kind, s.on, s.focus, s.pack = n.get("class"), n.get("checked") == "true" or n.get("selected") == "true", n.get("focused") == "true", n.get("package")
    def says(s): return s.desc or s.text
    @property
    def mid(s): return (s.box[0] + s.box[2]) // 2, (s.box[1] + s.box[3]) // 2
def dump():
    for _ in range(6):
        sh("rm -f /sdcard/d.xml; uiautomator dump /sdcard/d.xml", time_limit=40)
        text = adb("exec-out", "cat", "/sdcard/d.xml", raw=True).decode("utf8", "replace")
        try: return [Thing(n) for n in ET.fromstring(text[text.index("<?xml"):]).iter("node")]
        except (ValueError, ET.ParseError): time.sleep(1)
    return []
def all_of(pattern, things=None):
    p = re.compile(pattern)
    return [t for t in (dump() if things is None else things) if (p.search(t.text) or p.search(t.desc)) and t.box[2] > t.box[0] and t.box[3] > t.box[1]]
def find(pattern, wait=20):
    end = time.time() + wait
    while True:
        got = all_of(pattern)
        if got: return sorted(got, key=lambda t: not t.click)[0]
        if time.time() > end: raise AssertionError(f"not on screen: {pattern}")
        time.sleep(0.5)
def point(x, y): sh(f"input tap {x} {y}"); time.sleep(1.2)
def tap(pattern, wait=20): t = find(pattern, wait); point(*t.mid); return t
def size():
    w, h = re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1]; return int(w), int(h)
W, H = size()
def swipe(up=0.5): sh(f"input swipe {W//2} {int(H*0.72)} {W//2} {int(H*(0.72-up))} 600"); time.sleep(1)
def scroll_to(pattern, most=14, up=0.4):
    for _ in range(most):
        for t in all_of(pattern):
            if H * 0.12 < t.mid[1] < H * 0.86: return t
        swipe(up)
    raise AssertionError(f"not found by scrolling: {pattern}")
def write(text): sh("input text '" + text.replace(" ", "%s") + "'"); time.sleep(1.5)
def back(): sh("input keyevent 4"); time.sleep(1.2)
def pid(): return sh(f"pidof {APP}").strip()
def front(): return re.findall(r"(?:mResumedActivity|topResumedActivity|mFocusedActivity).*?u0 (\S+)", sh("dumpsys activity activities"))
def start(): 
    out = sh(f"am start -W -n {APP}/.MainActivity"); return (re.findall(r"TotalTime: (\d+)", out) or [out.strip()[-80:]])[0]
def tab(name): 
    got = [t for t in all_of(f"^{name}") if t.mid[1] > H * 0.88]
    assert got, f"no tab {name}"; point(*got[0].mid)
def stop(): sh(f"am force-stop {APP}"); time.sleep(1)
def seen(things): return " | ".join(dict.fromkeys(t.says().replace("\n", " ") for t in things if t.says()))

def step(name):
    def run(job):
        begin = time.time(); before = pid()
        try: note = job() or ""; how = "ok "
        except Exception as e: note = f"{type(e).__name__}: {e}"; how = "BAD"
        now = pid() or (time.sleep(2), pid())[1] # pidof sometimes says nothing once
        if before and now != before and "start" not in name: note = f"{note} [the process changed: {before} -> {now or 'gone'}]"; how = "BAD"
        if "device" not in adb("get-state") or "error" in adb("get-state"):
            print(f"BAD {name}: THE EMULATOR IS GONE. {note}\n--- stopped", flush=True); os._exit(3)
        path = shot(name)
        if how == "BAD": note += " || SEEN: " + seen(dump())[:700]
        results.append((how, name, note)); print(f"{how} {name} ({time.time()-begin:.0f}s): {note}", flush=True)
        return job
    return run

def put(file):
    """Installs a file, over an older one if there is one. Android 7 sometimes hangs the first time"""
    for _ in range(3):
        adb("push", file, "/data/local/tmp/x.apk", time_limit=120); out = sh("pm install -r /data/local/tmp/x.apk", time_limit=200).strip(); print("install", os.path.basename(file), out, flush=True)
        if "Success" in out: return
        if "TIMEOUT" not in out: break
        time.sleep(5)
    raise AssertionError(out)
def to_home():
    """Through the rest of the welcome pages: how to open full songs, and the question, with a no"""
    tap("^Ask me each time$"); tap("^Next$"); find("May the app tell us", 15); shot("welcome question"); tap("^No, keep it on my phone$"); find("Try one of these", 60)
def panel(name):
    """The panel "Open in app". Without a connection, so that a wrong tap calls nobody either"""
    web(False); point(*scroll_to("^Open in app|^Open the full song").mid); find("Each app opens with a search", 10); time.sleep(0.5); n = seen(dump())[:400]; shot(name + " open"); return n
def make_list(name):
    """Types the name of a new list and keeps it. The list has to be there afterwards"""
    for _ in range(3):
        f = [t for t in dump() if t.kind == "android.widget.EditText"]; assert f, "no field"
        if name not in f[-1].text: point(*f[-1].mid); write(name)
        shot("the name while typing")
        if all_of("^Save$"): tap("^Save$")
        else: sh("input keyevent 66")
        time.sleep(2); now = dump()
        if [t for t in all_of("^" + name, now) if t.kind != "android.widget.EditText"]: return
        shot("the name is not kept yet"); print("not kept yet:", seen(now)[:300]); sh("input keyevent 66"); time.sleep(2)
        if [t for t in all_of("^" + name) if t.kind != "android.widget.EditText"]: return
    raise AssertionError("the list was not made")
def web(on):
    """The phone's connection. Off before another music app opens: a test never calls the real one"""
    if API >= 30: sh(f"cmd connectivity airplane-mode {'disable' if on else 'enable'}")
    else: sh(f"settings put global airplane_mode_on {int(not on)}; am broadcast -a android.intent.action.AIRPLANE_MODE --ez state {str(not on).lower()}")
    word = "enable" if on else "disable"; sh(f"svc wifi {word}; svc data {word}"); time.sleep(8 if on else 5)
def night(on):
    if API >= 29: sh(f"cmd uimode night {'yes' if on else 'no'}")
    else: print("night on Android 7, by its service:", sh(f"service call uimode 4 i32 {2 if on else 1}").strip(), sh("dumpsys uimode | grep -i night").strip()[:200]); stop(); start(); print(sh("am get-config | head -1").strip()[:200])
    time.sleep(4)
if API < 30: print(adb("root").strip()); time.sleep(3); adb("wait-for-device"); time.sleep(20)
for key in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"): sh(f"settings put global {key} 0")
sh("settings put global package_verifier_enable 0; settings put global verifier_verify_adb_installs 0"); sh("settings put system screen_off_timeout 1800000; svc power stayon true; input keyevent 82; settings put secure immersive_mode_confirmations confirmed")
adb("logcat", "-c"); adb("logcat", "-G", "8M")

def grab():
    """One picture of the screen, small, without the bar with the clock"""
    raw = adb("exec-out", "screencap", raw=True)
    w, h = int.from_bytes(raw[:4], "little"), int.from_bytes(raw[4:8], "little"); head = len(raw) - w * h * 4
    if head not in (12, 16): return None
    return Image.frombytes("RGBA", (w, h), raw[head:]).convert("RGB").crop((0, int(h * 0.05), w, int(h * 0.94))).resize((90, 170), Image.BILINEAR)
def differs(a, b):
    return sum(max(p) > 24 for p in zip(*[iter(ImageChops.difference(a, b).tobytes())] * 3)) / (90 * 170)
LONG = 9 if API >= 30 else 16 # Android 7 needs about 9 seconds here
def times(name, rounds=6):
    """From the tap to the first picture (Android's own number), and to the finished page: the first picture of the screen that is like the last one"""
    first, whole, gaps = [], [], []
    for i in range(rounds):
        stop(); sh("input keyevent 3"); time.sleep(2.5); begin = time.time()
        job = subprocess.Popen(["adb", "shell", f"am start -W -n {APP}/.MainActivity"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL); frames = []
        while time.time() - begin < LONG:
            at = time.time() - begin; g = grab()
            if g: frames.append((at, g))
        out = job.communicate()[0].decode(); ms = re.findall(r"TotalTime: (\d+)", out)
        end = frames[-1][1]; done = len(frames) - 1
        while done and differs(frames[done - 1][1], end) < 0.02: done -= 1
        if i: first.append(int(ms[0]) if ms else -1); whole.append(round(frames[done][0], 1)); gaps.append(LONG / len(frames)) # the first round after an install is slower
    notes[name] = (sorted(first)[len(first) // 2], sorted(whole)[len(whole) // 2]); return f"first picture {first} ms, finished page {whole} s (one look each {max(gaps):.2f} s), in the middle {notes[name]}"
def smooth():
    """How many pictures come late while a long list and Home are pushed"""
    told = []
    for what in ("home", "list"):
        if what == "home": stop(); start(); time.sleep(6)
        else: sh(f"am start -W -a android.intent.action.VIEW -d 'songnextdoor:///list?singer=Arijit%20Singh' {APP}"); time.sleep(4)
        sh(f"dumpsys gfxinfo {APP} reset")
        for up in (1, 1, 1, 1, -1, -1): sh(f"input swipe {W//2} {int(H*(0.7 if up > 0 else 0.3))} {W//2} {int(H*(0.3 if up > 0 else 0.7))} 250"); time.sleep(0.7)
        g = sh(f"dumpsys gfxinfo {APP}"); told.append(f"{what}: " + ", ".join(re.findall(r"(?:Total frames rendered|Janky frames|50th percentile|90th percentile): [^\n]*", g)))
    return " / ".join(told)
def saved():
    """What the library holds, page by page, as the screen says it"""
    def rows(): return sorted({t.says() for t in dump() if t.click and ", " in t.says() and t.mid[1] < H * 0.88})
    tab("(Library|Your songs)(,|$)"); tab("(Library|Your songs)(,|$)"); time.sleep(1); has = {}
    has["number of likes"] = re.findall(r"\d+ songs?", find("^Liked songs,").says()); tap("^Liked songs,"); time.sleep(2); has["likes"] = rows(); back()
    point(*scroll_to("^Before the update").mid); time.sleep(2); has["list"] = rows(); back(); tap("^History"); time.sleep(2); has["history"] = [r for r in rows() if not r.startswith("Clear")]; back()
    return has
def version(): return re.findall(r"versionCode=(\d+)", sh(f"dumpsys package {APP}"))[0]
def update(old, new, short=False):
    """An older file with likes and a list, and the new one over it"""
    @step(f"{old} first start")
    def _():
        adb("uninstall", APP); put(f"{APK}/{old}.apk"); ms = start(); find("Which languages", 120); assert version() == "2", version()
        tap("^Hindi$"); tap("^Next$"); to_home(); time.sleep(8); return f"build {version()}, {ms} ms"
    for number, title in ((1073359419, "Tum Hi Ho"), (1732271402, "Mahiya")):
        @step(f"{old} like {title} start")
        def _(): sh(f"am start -W -a android.intent.action.VIEW -d songnextdoor:///song/{number} {APP}"); tap(f"^Like {title}", 60); return find(f"^Liked {title}", 10).says()
    @step(f"{old} a list")
    def _():
        tap("^Add to playlist: "); time.sleep(1)
        if not all_of("Name of the new playlist"): tap("^New playlist$")
        make_list("Before the update")
        if all_of("^Close$"): tap("^Close$")
        return seen(dump())[:200]
    @step(f"{old} what the library holds")
    def _(): notes["before"] = saved(); return json.dumps(notes["before"], ensure_ascii=False)
    if not short:
        @step(f"{old} times start")
        def _(): return times(old)
        @step(f"{old} how smooth start")
        def _(): return smooth()
    @step(f"{new} over {old} start")
    def _():
        put(f"{APK}/{new}.apk"); assert version() == "3", version(); ms = start(); find("^Next after|^Your next songs|Try one of these", 90); time.sleep(6); return f"build {version()}, {ms} ms, {seen(dump())[:300]}"
    @step(f"{new} over {old} everything is kept")
    def _():
        now = saved(); shot(f"{new} over {old} the library"); assert now["number of likes"] == ["2 songs"] and now["likes"] and now["list"] and now["history"], now
        same = {k: now[k] == notes["before"][k] for k in now}; assert all(same.values()), (same, notes["before"], now); return json.dumps(now, ensure_ascii=False)
    if not short:
        @step(f"{new} times start")
        def _(): return times(new)
        @step(f"{new} how smooth start")
        def _(): return smooth()
    adb("uninstall", APP)

FULL = sys.argv[3:] != ["arm"]
def everything():
    global W, H
    @step("first start")
    def _():
        put(f"{APK}/normal.apk")
        ms = start(); find("Which languages", 90); return f"{ms} ms until the first picture"
    @step("welcome languages")
    def _(): 
        tap("^Hindi$"); tap("^Tamil$"); return seen(dump())[:400]
    @step("welcome app")
    def _(): tap("^Next$"); find("Where do you listen"); return seen(dump())[:400]
    @step("home at the first start")
    def _():
        to_home()
        end = time.time() + 60
        while all_of("Loading songs") and time.time() < end: time.sleep(1)
        assert not all_of("Loading songs"), "still loading"; time.sleep(2); return seen(dump())[:700]
    for i in range(1, 5):
        @step(f"home further down {i}")
        def _(): swipe(0.6); return seen(dump())[:350]
    @step("home the end")
    def _():
        for _ in range(4): swipe(0.6)
        return seen(dump())[:500]
    @step("search page")
    def _(): tab("Search"); find("Search for a song|Song, film or singer"); return seen(dump())[:500]
    @step("search tum hi ho")
    def _():
        tap("Search for a song|Song, film or singer"); write("tum hi ho"); t = find("^Tum Hi Ho,"); return t.says()
    @step("song page")
    def _():
        tap("^Tum Hi Ho,"); find("^Next songs|Loading the next", 30); find("^Skip ", 40); time.sleep(1); return seen(dump())[:900]
    @step("like the song")
    def _(): tap("^Like Tum Hi Ho"); find("^Liked Tum Hi Ho", 5)
    @step("next songs")
    def _(): scroll_to("^Next songs"); swipe(0.45); return seen(dump())[:900]
    @step("full song panel")
    def _():
        return panel("the panel of a song")
    @step("full song opens another app start")
    def _():
        web(False); find("Each app opens", 3); tap("^YouTube Music$"); time.sleep(6); top = front(); links = re.findall(r"act=android.intent.action.VIEW[^\n]*dat=(\S+)", sh("logcat -d -s ActivityManager:I ActivityTaskManager:I"))
        return f"in front: {top[:1]}, address: {links[-1:]}"
    @step("back in the app start")
    def _():
        sh("am force-stop com.google.android.apps.youtube.music; am force-stop com.google.android.youtube; am force-stop com.android.chrome; am force-stop com.android.browser")
        for _ in range(5):
            if APP in "".join(front()[:1]): break
            back()
        if APP not in "".join(front()[:1]): start()
        things = dump()
        if all_of("^Close$", things): tap("^Close$")
        find("^Like |^Liked |^Skip ", 15); return seen(dump())[:300]
    web(True)
    @step("five likes")
    def _():
        done = []
        for _ in range(16):
            likes = [t for t in all_of("^Like ") if H * 0.1 < t.mid[1] < H * 0.88]
            if likes: done.append(likes[0].says()); point(*likes[0].mid)
            else: swipe(0.4)
            if len(done) >= 5: break
        assert len(done) >= 4, done; return done
    @step("skip one and five more")
    def _():
        t = scroll_to("^Five more$"); s = all_of("^Skip "); note = s[0].says() if s else "no card in sight"
        if s: point(*s[0].mid)
        point(*scroll_to("^Five more$").mid); time.sleep(2); return note + " | " + seen(dump())[:500]
    @step("an old number leads to the repaired song")
    def _(): sh(f"am start -W -a android.intent.action.VIEW -d songnextdoor:///song/1732271402 {APP}"); find("^Mahiya$", 30); time.sleep(3); return seen(dump())[:400]
    @step("menu of a song")
    def _(): 
        tab("Search"); time.sleep(1)
        if not all_of("^More for "): tab("Search")
        t = find("^More for "); point(*t.mid); time.sleep(1); return seen(dump())[:400]
    @step("add to a new playlist from the menu")
    def _():
        tap("^Add to playlist"); time.sleep(1)
        if not all_of("Name of the new playlist"): tap("^New playlist$")
        make_list("Rain at night"); return seen(dump())[:400]
    @step("library")
    def _():
        for _ in range(2):
            if all_of("^Close$"): tap("^Close$")
        tab("Your songs(,|$)"); find("Liked songs"); find("Rain at night"); return seen(dump())[:600]
    @step("a second playlist in the library")
    def _():
        point(*scroll_to("^New playlist$").mid); f = [t for t in dump() if t.kind == "android.widget.EditText"]; assert f, "no field"
        if not f[-1].focus: point(*f[-1].mid)
        write("Wedding"); shot("library while typing"); tap("^Save$"); time.sleep(2); return seen(dump())[:600]
    @step("liked songs")
    def _():
        if not all_of("Liked songs"): tab("Your songs(,|$)")
        if not all_of("^Liked songs,"): tab("Your songs(,|$)")
        tap("^Liked songs,"); time.sleep(1.5); n = find(r"\d+ songs?").says(); notes["likes"] = re.findall(r"\d+ songs?", n)[0]; return n + " | " + seen(dump())[:600]
    @step("home after five likes")
    def _():
        tab("Home"); time.sleep(2)
        if not all_of("^Next after|^Your next songs|Mixes for you"): tab("Home")
        return seen(dump())[:700]
    @step("mixes for you")
    def _(): scroll_to("^Mixes for you"); swipe(0.2); return seen(dump())[:600]
    @step("a mix")
    def _():
        t = [t for t in all_of("^(Around|More like|New for you|Your|From|.*singers)") if t.click]
        tap("^Around") if all_of("^Around") else point(*t[0].mid); time.sleep(3); return seen(dump())[:600]
    @step("settings")
    def _(): tab("Your songs(,|$)"); tab("Your songs(,|$)"); tap("^Settings$"); find("Your languages"); return seen(dump())[:600]
    @step("settings further down")
    def _(): scroll_to("^Save my library"); return seen(dump())[:600]
    @step("save my library start")
    def _(): tap("^Save my library"); time.sleep(5); note = str(front()[:1]) + seen(dump())[:400]; return note
    @step("about")
    def _():
        for _ in range(4):
            if all_of("^About"): break
            back()
        if not all_of("^About"): start(); tab("Your songs(,|$)"); tap("^Settings$")
        point(*scroll_to("^About").mid); time.sleep(1.5); return seen(dump())[:700]
    @step("licences")
    def _():
        back(); point(*scroll_to("^Licences").mid); time.sleep(2); return seen(dump())[:300]
    @step("numbers with a few songs")
    def _():
        tab("Your songs(,|$)"); tab("Your songs(,|$)"); point(*scroll_to("^Your songs in numbers").mid); time.sleep(1.5); return seen(dump())[:500]
    def look_round(what):
        @step(f"{what} library")
        def _(): tab("Your songs(,|$)"); tab("Your songs(,|$)"); time.sleep(1); return seen(dump())[:250]
        @step(f"{what} home")
        def _(): tab("Home"); tab("Home"); time.sleep(1.5); return seen(dump())[:250]
        @step(f"{what} home further down")
        def _(): swipe(0.6); swipe(0.6); time.sleep(1); return seen(dump())[:250]
        @step(f"{what} search")
        def _(): tab("Search"); tab("Search"); time.sleep(1); [tap("^Clear$") for _ in all_of("^Clear$")[:1]]; sh("dumpsys input_method | grep -q mInputShown=true && input keyevent 111"); time.sleep(1); find("^Choose a language$", 10); return seen(dump())[:250]
        @step(f"{what} search further down")
        def _(): swipe(0.6); time.sleep(1); return seen(dump())[:250]
        @step(f"{what} song")
        def _():
            sh(f"am start -W -a android.intent.action.VIEW -d songnextdoor:///song/1073359419 {APP}"); find("^Next songs|^Skip |^Add to playlist: ", 30); time.sleep(1)
            for _ in range(4): sh(f"input swipe {W//2} {int(H*0.35)} {W//2} {int(H*0.8)} 200"); time.sleep(0.6)
            find("^Add to playlist: Tum Hi Ho", 10); return seen(dump())[:300]
        @step(f"{what} cards")
        def _(): swipe(0.6); time.sleep(0.5); return seen(dump())[:300]
        @step(f"{what} panel")
        def _():
            n = panel(f"{what} panel"); tap("^Close$"); web(True); return n
        @step(f"{what} playlist")
        def _(): tab("Your songs(,|$)"); tab("Your songs(,|$)"); point(*scroll_to("^Rain at night").mid); time.sleep(1.5); return seen(dump())[:300]
        @step(f"{what} liked songs")
        def _(): tab("Your songs(,|$)"); tab("Your songs(,|$)"); tap("^Liked songs,"); time.sleep(1.5); return seen(dump())[:300]
        @step(f"{what} list")
        def _(): sh(f"am start -W -a android.intent.action.VIEW -d 'songnextdoor:///list?singer=Arijit%20Singh' {APP}"); time.sleep(4); return seen(dump())[:300]
        @step(f"{what} settings")
        def _(): tab("Your songs(,|$)"); tab("Your songs(,|$)"); tap("^Settings$"); time.sleep(1.5); return seen(dump())[:300]
        @step(f"{what} settings further down")
        def _(): swipe(0.6); return seen(dump())[:300]
    look_round("light")
    night(True); look_round("dark"); night(False)
    sh(f"settings put system font_scale {2.0 if API >= 34 else 1.3}"); time.sleep(4); look_round("large letters"); sh("settings put system font_scale 1.0"); time.sleep(4)
    @step("Back closes the panel, then the page, then the app start")
    def _():
        def where(): t = dump(); return "panel" if all_of("^New playlist$|Name of the new playlist", t) and all_of("^Close$", t) else (([x.says() for x in t if x.says().startswith("Add to playlist: ")] or [seen(t)[:60]])[0] if t else "?")
        stop(); start(); time.sleep(5); tab("Search"); tap("Search for a song|Song, film or singer"); write("tum hi ho"); tap("^Tum Hi Ho,"); find("^Skip ", 40); way = [where()]
        point(*scroll_to("^Next songs").mid); time.sleep(1); swipe(0.2); c = [t for t in all_of(", ") if t.click and H * 0.2 < t.mid[1] < H * 0.85]; point(*c[0].mid); find("^Skip ", 30); time.sleep(1); way.append(where())
        tap("^Add to playlist: "); time.sleep(1); way.append(where())
        for _ in range(7):
            back()
            if APP not in "".join(front()[:1]): way.append("out of the app"); break
            way.append(where())
        assert way[2] == "panel" and way[3] == way[1] and way[4] == way[0] and way[-1] == "out of the app", way
        start(); return " > ".join(way)
    @step("a rotated phone")
    def _():
        sh("settings put system accelerometer_rotation 0; settings put system user_rotation 1"); time.sleep(4); r = re.findall(r"mCurrentRotation=\S+|mRotation=\S+", sh("dumpsys window displays") + sh("dumpsys display"))[:2]
        note = seen(dump())[:300]; shot("on its side"); sh("settings put system user_rotation 0"); time.sleep(3); return f"{r} {note}"
    @step("airplane mode")
    def _():
        web(False); ping = sh("ping -c 1 -W 3 8.8.8.8")[-120:].strip().replace("\n", " "); tab("Search"); return f"airplane {sh('settings get global airplane_mode_on').strip()}, {ping}"
    @step("without a connection search")
    def _():
        f = [t for t in dump() if t.kind == "android.widget.EditText"]
        if not f: tab("Search"); f = [t for t in dump() if t.kind == "android.widget.EditText"]
        if all_of("^Clear$"): tap("^Clear$")
        point(*f[0].mid); write("munbe vaa"); t = find("^Munbe Vaa,"); point(*t.mid); find("^Skip ", 30); return seen(dump())[:600]
    @step("without a connection next song")
    def _(): scroll_to("^Next songs"); t = [t for t in all_of(", ") if t.click and t.mid[1] > H*0.3]; n = t[0].says(); point(*t[0].mid); find("^Skip ", 30); return n + " -> " + seen(dump())[:300]
    @step("start again without a connection")
    def _():
        stop(); ms = start(); find("^Next after|Try one of these|Your next songs", 60); time.sleep(6); return f"{ms} ms. {seen(dump())[:500]}"
    @step("likes are still there")
    def _():
        tab("Your songs(,|$)"); t = find("^Liked songs,"); find("Rain at night"); find("Wedding"); assert notes.get("likes", "?") in t.says(), (notes, t.says()); return t.says()
    @step("playlist is still there")
    def _(): tap("^Rain at night"); time.sleep(1.5); return seen(dump())[:400]
    web(True)
    @step("on the page of a song one tap on Save makes the list")
    def _():
        sh(f"am start -W -a android.intent.action.VIEW -d songnextdoor:///song/1732271402 {APP}"); tap("^Add to playlist: ", 30); tap("^New playlist$"); time.sleep(1)
        f = [t for t in dump() if t.kind == "android.widget.EditText"]; point(*f[-1].mid); write("One tap"); time.sleep(1); keys = "mInputShown=true" in sh("dumpsys input_method")
        shot("one tap on Save, before"); tap("^Save$"); time.sleep(2); now = dump(); assert keys, "the keyboard was not open"
        assert not [t for t in now if t.kind == "android.widget.EditText"] and all_of("^One tap", now), seen(now)[:300]; tap("^Close$"); return "made, with the keyboard open"
    @step("memory and package")
    def _():
        m = re.findall(r"TOTAL(?: PSS)?:?\s+(\d+)", sh(f"dumpsys meminfo {APP}"))[:1]; p = sh(f"dumpsys package {APP}")
        return f"PSS {m} kB, {re.findall(r'primaryCpuAbi=.*|versionName=.*|versionCode=.*', p)}, {sorted(set(re.findall(r'android.permission.[A-Z_]+', p)))}"
    open(f"{OUT}/logcat-normal.txt", "w").write(adb("logcat", "-d", time_limit=120))
    @step("self-check start")
    def _():
        put(f"{APK}/test.apk"); stop()
        sh(f"am start -W -a android.intent.action.VIEW -d songnextdoor:///selfcheck {APP}"); find("wrong of|Stopped", 400); lines = [t.text for t in dump() if t.text]
        print("SELF-CHECK:\n" + "\n".join(lines)); return lines[-1]
    @step("over it the normal build again start")
    def _():
        put(f"{APK}/normal.apk"); start(); find("^Next after|Try one of these|Your next songs", 60); tab("Your songs(,|$)"); return find("^Liked songs,").says()
if FULL: update("old", "normal"); everything()
if API >= 31 and "arm64-v8a" in sh("getprop ro.product.cpu.abilist"): # this Android can translate the code of real phones
    update("oldarm", "arm", short=True)
    @step("the file for real phones start")
    def _():
        adb("uninstall", APP); put(f"{APK}/arm.apk"); ms = start(); find("Which languages", 120)
        [tap("^Skip this question$") for _ in range(3)]; find("Try one of these", 60); time.sleep(8); return f"{ms} ms, {re.findall(r'primaryCpuAbi=.*', sh(f'dumpsys package {APP}'))}"
    @step("the file for real phones finds a song")
    def _(): tab("Search"); tap("Search for a song|Song, film or singer"); write("mahiya"); t = find("^Mahiya,"); point(*t.mid); find("^Skip ", 60); time.sleep(2); return seen(dump())[:400]
    @step("the file for real phones keeps a like after a new start")
    def _(): tap("^Like Mahiya"); find("^Liked Mahiya"); panel("the file for real phones panel"); tap("^Close$"); scroll_to("^Five more$"); shot("the file for real phones cards"); stop(); start(); time.sleep(6); tab("Your songs(,|$)"); return find("^Liked songs, 1 song", 40).says()
log = adb("logcat", "-d", time_limit=120); open(f"{OUT}/logcat-all.txt", "w").write(log)
both = (open(f"{OUT}/logcat-normal.txt").read() if FULL else "") + log
bad = [l for l in dict.fromkeys(both.split("\n")) if re.search(r"FATAL EXCEPTION|ReactNativeJS|SoLoader.*(fail|error)|ANR in|Fatal signal|Cleartext|E AndroidRuntime", l)]
print("--- LOG: %d lines" % len(bad)); print("\n".join(l[:260] for l in bad[:50]))
try:
    from PIL import Image
    for name in sorted(os.listdir(OUT)):
        if name.endswith(".png"):
            try: Image.open(f"{OUT}/{name}").convert("RGB").resize((720, round(720 * H / W)) if Image.open(f"{OUT}/{name}").width < Image.open(f"{OUT}/{name}").height else (960, 540)).save(f"{OUT}/{name[:-4]}.jpg", quality=80); os.remove(f"{OUT}/{name}")
            except Exception as e: print("picture", name, e)
except ImportError: pass
print("--- %d steps, %d BAD" % (len(results), sum(how == "BAD" for how, *_ in results)))
sys.exit(1 if any(how == "BAD" for how, *_ in results) else 0)
