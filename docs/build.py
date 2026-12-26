#!/usr/bin/env python3
"""Makes docs/index.html from docs/page.html, the README's tables and code, and web/bruit.js.
Needs blood, and web/bruit.js to be built first. The page loads nothing but the font beside it."""
import html, math, os, re, struct, subprocess, tempfile, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLOOD = os.environ.get("BLOOD", str(Path.home() / ".local/blood/blood"))
BARS, SPAN = 44, 1.1
# The pictures beside each moment, from Purpura: https://github.com/ouaickaka/venation. Kept in docs/icons.
ICONS = {
    "A message or command is sent": "send", "A key is typed": "quill", "The choice in a list or menu moves": "play", "A completion is accepted": "plus",
    "A setting is switched on or off": "settings", "A menu, panel or palette opens or closes": "book", "A dialog opens or closes": "chat", "Something is deleted": "trash",
    "Another tab, page or chat": "folder", "Undo, redo": "undo", "Copied, saved": "copy", "A build, test run or download starts": "build", "It finished": "check",
    "It was deployed, published or paid": "crown", "It finished with warnings, or is retrying": "warning", "It failed, or was refused": "skull", "What was typed is not valid": "close",
    "An agent has answered": "bot", "Long work finished while you were away": "moon", "An agent needs a yes or an answer": "bell", "A reminder is due": "clock",
    "Work is stopped by hand": "pause", "A new agent, person or connection": "user", "Several things were running, and all went well": "candle",
    "Each word of a reply, each line of a log, each command an agent runs": "mute",
}


def run(*args):
    subprocess.run([str(a) for a in args], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)


def ribs(path):
    """How loud the cue is over time, as bars. Every cue has the same time scale, so short ones look short."""
    with wave.open(str(path)) as w:
        x = struct.unpack(f"<{w.getnframes()}h", w.readframes(w.getnframes()))
        n = int(w.getframerate() * SPAN / BARS)
    loud = [math.sqrt(sum(v * v for v in x[k * n:(k + 1) * n]) / n) for k in range(BARS)]
    top = max(loud)
    return [round(math.sqrt(v / top), 2) for v in loud], round(len(x) / 48000, 2)


def cues(tmp):
    run(BLOOD, "build", "bruit_cli.main", "--release", "-o", tmp / "cli")
    run(BLOOD, "build", "midge_sounds.main", "--release", "-o", tmp / "midge")
    run(tmp / "cli", "write", tmp / "blood")
    run(tmp / "cli", "write", tmp / "chimes", "--chimes")
    run(tmp / "midge", "write", tmp / "midge-cues")
    listed = subprocess.run([tmp / "cli", "list"], capture_output=True, text=True, check=True).stdout
    out = [dict(zip(("name", "job"), l.split("\t"))) for l in listed.splitlines()]
    for c in out:
        c["sets"] = {s: ribs(tmp / f / f"{c['name']}.wav") for s, f in {"blood": "blood", "chimes": "chimes", "midge": "midge-cues"}.items()}
    return out


def engine():
    """web/bruit.js as part of the page, so the page also works opened straight from a folder."""
    text = (ROOT / "web/bruit.js").read_text()
    names = re.findall(r"^export (?:async )?(?:function|const) (\w+)", text, re.M)
    text = re.sub(r"^export ", "", text, flags=re.M)
    # The page also asks the engine for the samples themselves, to place and muffle them on the journey.
    return "const bruit = (() => {\n" + text + "\nreturn { " + ", ".join(names + ["samples"]) + " };\n})();"


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: f'<a href="{m[2]}">{m[1]}</a>' if m[2].startswith("http") else m[1], t)


def spoken(name):
    return re.sub(r"(?<!^)([A-Z])", r"-\1", name).lower()


def table(lines, title):
    rows = [[c.strip() for c in l.strip().strip("|").split("|")] for l in lines]
    head, body = rows[0], rows[2:]
    plays = title == "Which cue?"
    out = [f'<div class="table{" moments" if plays else ""}" role="region" tabindex="0" aria-label="{html.escape(title)}"><table><thead><tr>' + "".join(f"<th scope=\"col\">{inline(h)}</th>" for h in head) + "</tr></thead><tbody>"]
    for r in body:
        picture = re.sub(r' xmlns="[^"]*"', ' aria-hidden="true"', (ROOT / f"docs/icons/{ICONS[r[0]]}.svg").read_text().strip()) if plays else ""
        cells = [f'<th scope="row">{picture}<span>{inline(r[0])}</span></th>' if plays else f'<th scope="row">{inline(r[0])}</th>']
        for k, c in enumerate(r[1:], 1):
            text = inline(c)
            if plays and k == 1:
                weight = next((w for w in ("subtle", "strong") if f".{w.title()}" in r[2]), "normal")
                text = " ".join(button(n, weight) for n in re.findall(r"`(\w+)`", c)) or f"<span class=\"none\">{text}</span>"
            cells.append(f'<td data-label="{html.escape(head[k])}">{text}</td>' if c else "<td class=\"empty\"></td>")
        out.append("<tr>" + "".join(cells) + "</tr>")
    return "".join(out) + "</tbody></table></div>"


def button(name, weight):
    return f'<button type="button" class="mini" data-play="{spoken(name)}" data-weight="{weight}" aria-label="Play {spoken(name)}, {weight}">{name}</button>'


def coloured(text, lang):
    """Blood Mono colours Blood by itself. Shell comments are ours to mark."""
    text = html.escape(text, quote=False)
    if lang == "blood":
        return text
    if lang == "sh":
        text = re.sub(r"(#.*)", r'<span class="c">\1</span>', text)
    return f'<span class="sh">{text}</span>'


def code(lines, lang, n):
    label = "command" if lang == "sh" else "code"
    return (f'<div class="code"><pre tabindex="0"><code id="code-{n}">{coloured(chr(10).join(lines), lang)}</code></pre>'
            f'<span class="copy"><button type="button" class="copy-button" command="--copy" commandfor="code-{n}" aria-label="Copy {label} {n}">copy</button><span class="tip" role="status"></span></span></div>')


def sections():
    """The README's sections as HTML, by title."""
    out, title, buf, lines, k, n = {}, None, [], (ROOT / "README.md").read_text().splitlines(), 0, 0
    while k < len(lines):
        l = lines[k]
        if l.startswith("## "):
            if title: out[title] = "\n".join(buf)
            title, buf = l[3:], []
        elif l.startswith("```"):
            end = lines.index("```", k + 1); n += 1
            buf.append(code(lines[k + 1:end], l[3:], n)); k = end
        elif l.startswith("|"):
            end = k
            while end < len(lines) and lines[end].startswith("|"): end += 1
            buf.append(table(lines[k:end], title)); k = end - 1
        elif l.startswith("- "):
            end = k
            while end < len(lines) and lines[end].startswith("- "): end += 1
            buf.append("<ul>" + "".join(f"<li>{inline(x[2:])}</li>" for x in lines[k:end]) + "</ul>"); k = end - 1
        elif l.strip() and title:
            buf.append(f"<p>{inline(l)}</p>")
        k += 1
    out[title] = "\n".join(buf)
    return out


def card(c):
    def drawing(name, bars, long):
        path = "".join(f"M{k * 5 + 1.25} {24 - max(22 * v, 1):.1f}V{24 + max(22 * v, 1):.1f}" for k, v in enumerate(bars) if v > 0.04)
        return (f'<svg data-set="{name}" style="--long:{long}s;--part:{min(long / SPAN, 1):.2f}" viewBox="0 0 {BARS * 5} 48" preserveAspectRatio="none" aria-hidden="true">'
                f'<path class="rest" d="{path}"/><path class="lit" d="{path}"/></svg>')
    drawings = "".join(drawing(s, *v) for s, v in c["sets"].items())
    return f'<li><button type="button" class="cue" data-cue="{c["name"]}">{drawings}<span class="name">{c["name"]}</span><span class="job">{c["job"]}</span></button></li>'


def main():
    with tempfile.TemporaryDirectory() as t:
        all_cues = cues(Path(t))
    parts = sections()
    order = ["With an agent", "Install", "Quick start", "On the web", "Which cue?", "How it was called for", "Speaker", "The sounds", "Your own sounds", "What it takes care of", "Where it works", "Thanks", "License"]
    slug = lambda s: re.sub(r"[^a-z]+", "-", s.lower()).strip("-")
    body = ""
    for s in order:
        # The first words go beside the rest, under the heading.
        first = re.search(r"<p>.*?</p>", parts[s]) if "<div" in parts[s] or "<ul" in parts[s] else None
        side = first[0] if first else ""
        rest = parts[s].replace(side, "", 1) if side else parts[s]
        body += f'<section id="{slug(s)}"><div class="side"><h2>{html.escape(s)}</h2>{side}</div><div class="main">{rest}</div></section>\n'
    nav = "".join(f'<li><a href="#{slug(s)}">{html.escape(s)}</a></li>' for s in ["With an agent", "On the web", "Which cue?", "Your own sounds"])
    page = (ROOT / "docs/page.html").read_text()
    for mark, value in {"NAV": nav, "CUES": "".join(card(c) for c in all_cues), "BODY": body, "ENGINE": engine(), "JOURNEY": "".join((ROOT / f"docs/{f}.js").read_text() for f in ("deep", "score", "going"))}.items():
        page = page.replace(f"<!--{mark}-->", value)
    (ROOT / "docs/index.html").write_text(page)
    print(f"docs/index.html, {len(page) // 1024} KB")


main()
