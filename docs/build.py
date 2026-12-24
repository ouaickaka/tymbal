#!/usr/bin/env python3
"""Makes docs/index.html from docs/page.html, the README's tables and code, and the sounds tymbal makes.
Needs blood and ffmpeg. The page loads nothing but the font beside it."""
import base64, html, json, math, os, re, struct, subprocess, tempfile, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLOOD = os.environ.get("BLOOD", str(Path.home() / ".local/blood/blood"))
BENDS = {"select", "toggle", "navigate"}
BARS, SPAN = 44, 1.1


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


def packed(path):
    out = path.with_suffix(".mp3")
    run("ffmpeg", "-v", "error", "-y", "-i", path, "-b:a", "56k", out)
    return base64.b64encode(out.read_bytes()).decode()


def sounds(tmp):
    run(BLOOD, "build", "tymbal_cli.main", "--release", "-o", tmp / "cli")
    run(BLOOD, "build", "midge_sounds.main", "--release", "-o", tmp / "midge")
    listed = subprocess.run([tmp / "cli", "list"], capture_output=True, text=True, check=True).stdout
    cues = [dict(zip(("name", "job"), l.split("\t"))) for l in listed.splitlines()]
    data = {}
    for weight in ("subtle", "normal", "strong"):
        for way in ("", "back"):
            folder = tmp / f"{weight}{way}"
            run(tmp / "cli", "write", folder, *([f"--{weight}"] if weight != "normal" else []), *(["--back"] if way else []))
            for c in cues:
                if way and c["name"] not in BENDS:
                    continue
                f = folder / f"{c['name']}.wav"
                data[f"{c['name']}-{weight}{'-back' if way else ''}"] = packed(f)
                if weight == "normal" and not way:
                    c["ribs"], c["long"] = ribs(f)
    run(tmp / "midge", "write", tmp / "wings")
    for c in cues:
        data[f"{c['name']}-midge"] = packed(tmp / "wings" / f"{c['name']}.wav")
    return cues, data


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
    out = [f'<div class="table" role="region" tabindex="0" aria-label="{html.escape(title)}"><table><thead><tr>' + "".join(f"<th scope=\"col\">{inline(h)}</th>" for h in head) + "</tr></thead><tbody>"]
    for r in body:
        cells = [f'<th scope="row">{inline(r[0])}</th>']
        for k, c in enumerate(r[1:], 1):
            text = inline(c)
            if plays and k == 1:
                weight = next((w for w in ("subtle", "strong") if f".{w.title()}" in r[2]), "normal")
                text = " ".join(button(n, weight) for n in re.findall(r"`(\w+)`", c)) or f"<span class=\"none\">{text}</span>"
            cells.append(f'<td data-label="{html.escape(head[k])}">{text}</td>' if c else "<td class=\"empty\"></td>")
        out.append("<tr>" + "".join(cells) + "</tr>")
    return "".join(out) + "</tbody></table></div>"


def button(name, weight):
    return f'<button type="button" class="mini" data-play="{spoken(name)}-{weight}" aria-label="Play {spoken(name)}, {weight}">{name}</button>'


def coloured(text, lang):
    """Blood Mono colours Blood by itself. Shell comments are ours to mark."""
    text = html.escape(text, quote=False)
    if lang == "blood":
        return text
    return '<span class="sh">' + re.sub(r"(#.*)", r'<span class="c">\1</span>', text) + "</span>"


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
    bars = "".join(f'<rect x="{k * 5}" y="{round(24 - 22 * v, 1)}" width="2.5" height="{round(max(44 * v, 2), 1)}" rx="1.25"/>' for k, v in enumerate(c["ribs"]) if v > 0.04)
    return (f'<li><button type="button" class="cue" data-cue="{c["name"]}" style="--long:{c["long"]}s;--part:{min(c["long"] / SPAN, 1):.2f}">'
            f'<svg viewBox="0 0 {BARS * 5} 48" preserveAspectRatio="none" aria-hidden="true"><g class="rest">{bars}</g><g class="lit">{bars}</g></svg>'
            f'<span class="name">{c["name"]}</span><span class="job">{c["job"]}</span></button></li>')


def main():
    with tempfile.TemporaryDirectory() as t:
        cues, data = sounds(Path(t))
    parts = sections()
    order = ["Install", "Quick start", "Which cue?", "How it was called for", "Speaker", "Your own sounds", "What it takes care of", "Where it works", "Thanks", "License"]
    slug = lambda s: re.sub(r"[^a-z]+", "-", s.lower()).strip("-")
    midge = '<ul class="chips" aria-label="The midge set">' + "".join(f'<li><button type="button" class="mini" data-play="{c["name"]}-midge">{c["name"]}</button></li>' for c in cues) + "</ul>"
    body = ""
    for s in order:
        extra = "<h3>Hear the midge set</h3>" + midge if s == "Your own sounds" else ""
        # The first words go beside the rest, under the heading.
        first = re.search(r"<p>.*?</p>", parts[s]) if "<div" in parts[s] or "<ul" in parts[s] else None
        side = first[0] if first else ""
        rest = parts[s].replace(side, "", 1) if side else parts[s]
        body += f'<section id="{slug(s)}"><div class="side"><h2>{html.escape(s)}</h2>{side}</div><div class="main">{rest}{extra}</div></section>\n'
    nav = "".join(f'<li><a href="#{slug(s)}">{html.escape(s)}</a></li>' for s in ["Install", "Which cue?", "Speaker", "Your own sounds"])
    page = (ROOT / "docs/page.html").read_text()
    for mark, value in {"NAV": nav, "CUES": "".join(card(c) for c in cues), "BODY": body, "SOUNDS": json.dumps(data)}.items():
        page = page.replace(f"<!--{mark}-->", value)
    (ROOT / "docs/index.html").write_text(page)
    print(f"docs/index.html, {len(page) // 1024} KB, {len(data)} sounds")


main()
