---
name: ayf:ayf-brain
description: |
  Search the project's accumulated knowledge (learnings, decisions, handoffs)
  with SQLite full-text search and return the top 5 most relevant entries.
allowed-tools:
  - Bash
  - Read
  - Grep
---

# /ayf-brain -- Knowledge Search

Learnings, decisions, and handoffs pile up in `.ay/` but nothing searches them, so
agents keep re-learning the same lessons. `/ayf-brain <query>` builds a throwaway
SQLite FTS5 index from those files at query time and returns the top 5 relevant
entries, ranked by bm25.

## Input

The human provides a free-text query:

- `/ayf-brain webhook signature validation`
- `/ayf-brain lock path`
- `/ayf-brain "redis connection leak"`

If no query is given, ask: "What do you want to search the project brain for?"

## Sources indexed

| Source     | File                            | Unit indexed                          |
|------------|---------------------------------|---------------------------------------|
| `learning` | `.ay/learnings.jsonl`           | one JSON line (topic + insight + tags)|
| `decision` | `.ay/tracking/DECISIONS.md`     | one section per `#`..`######` heading |
| `handoff`  | `.ay/tracking/HANDOFFS.md`      | one block per `---` separator         |

Missing files are skipped silently -- a project with only handoffs still works.

## Run

Run the query through the embedded engine. Pass the human's query words after the
`-` (they become the search terms); the script locates `.ay/` by walking up from the
current directory, so it works from anywhere in the repo.

```bash
python3 - <QUERY WORDS HERE> <<'AYF_BRAIN_PY'
import json
import os
import re
import sqlite3
import sys


def find_ay(start="."):
    d = os.path.abspath(start)
    while True:
        if os.path.isdir(os.path.join(d, ".ay")):
            return os.path.join(d, ".ay")
        parent = os.path.dirname(d)
        if parent == d:
            return None
        d = parent


def load_learnings(path):
    rows = []
    if not os.path.exists(path):
        return rows
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            topic = str(obj.get("topic", "")).strip()
            ts = str(obj.get("timestamp", "")).strip()
            ref = " · ".join(p for p in (ts, topic) if p) or "learning"
            tags = obj.get("tags", [])
            tags = " ".join(map(str, tags)) if isinstance(tags, list) else str(tags)
            body = " ".join(str(obj.get(k, "")) for k in ("topic", "insight", "source"))
            rows.append(("learning", ref, (body + " " + tags).strip()))
    return rows


def split_sections(path, source, pattern):
    """Split a markdown file into (source, ref, body) rows on a heading/separator regex."""
    rows = []
    if not os.path.exists(path):
        return rows
    text = open(path, encoding="utf-8").read()
    chunks = re.split(pattern, text, flags=re.MULTILINE)
    # re.split with a capturing group yields: [pre, cap1, body1, cap2, body2, ...]
    if len(chunks) == 1:
        return rows
    it = iter(chunks[1:])
    for ref_line, body in zip(it, it):
        body = body.strip()
        ref = re.sub(r"^[#\s>-]+", "", ref_line).strip()
        if not ref:
            # Separator-delimited block (e.g. handoffs): use its first real line.
            for ln in body.splitlines():
                if ln.strip():
                    ref = ln.strip()
                    break
        ref = ref or source
        if not body:
            continue
        rows.append((source, ref[:80], (ref + " " + body).strip()))
    return rows


def build_query(raw):
    """Turn free text into a forgiving FTS5 MATCH expression (OR of quoted terms)."""
    terms = re.findall(r"[A-Za-z0-9_]+", raw)
    if not terms:
        return None
    return " OR ".join('"%s"' % t for t in terms)


def main(argv):
    query = " ".join(argv[1:]).strip()
    if not query:
        print("usage: ayf-brain <query>", file=sys.stderr)
        return 2

    ay = find_ay()
    if not ay:
        print("No .ay/ directory found. Is the AY Framework installed here?", file=sys.stderr)
        return 1

    rows = []
    rows += load_learnings(os.path.join(ay, "learnings.jsonl"))
    rows += split_sections(os.path.join(ay, "tracking", "DECISIONS.md"), "decision", r"^(#{1,6}\s.*)$")
    rows += split_sections(os.path.join(ay, "tracking", "HANDOFFS.md"), "handoff", r"^(-{3,})$")

    if not rows:
        print(f"🧠 ayf-brain: no knowledge sources found under {ay}")
        return 0

    db = sqlite3.connect(":memory:")
    db.execute("CREATE VIRTUAL TABLE brain USING fts5(source, ref, body, tokenize='porter unicode61')")
    db.executemany("INSERT INTO brain(source, ref, body) VALUES (?,?,?)", rows)

    match = build_query(query)
    if not match:
        print("Query has no searchable terms.", file=sys.stderr)
        return 2

    try:
        cur = db.execute(
            "SELECT source, ref, snippet(brain, 2, '[', ']', '…', 12) AS snip, bm25(brain) AS score "
            "FROM brain WHERE brain MATCH ? ORDER BY score LIMIT 5",
            (match,),
        )
        results = cur.fetchall()
    except sqlite3.OperationalError as exc:
        print(f"FTS query error: {exc}", file=sys.stderr)
        return 1

    total = db.execute("SELECT count(*) FROM brain WHERE brain MATCH ?", (match,)).fetchone()[0]

    if not results:
        print(f'🧠 ayf-brain: no matches for "{query}" across {len(rows)} entries.')
        return 0

    icon = {"learning": "📘", "decision": "⚖️", "handoff": "🤝"}
    print(f'🧠 ayf-brain: "{query}" — top {len(results)} of {total} matches\n')
    for i, (source, ref, snip, score) in enumerate(results, 1):
        snip = re.sub(r"\s+", " ", snip).strip()
        print(f"{i}. {icon.get(source, '•')} [{source}] {ref}")
        print(f"   {snip}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
AYF_BRAIN_PY
```

## Output

Present the script's output verbatim -- it is already formatted for the terminal.
Each hit shows its source (`📘 learning`, `⚖️ decision`, `🤝 handoff`), a reference
label, and a snippet with matched terms wrapped in `[brackets]`:

```
🧠 ayf-brain: "lock path" — top 2 of 4 matches

1. ⚖️ [decision] ADR-001: Lock path is .ay/locks
   …[Lock] [path] is .ay/[locks] The pre-commit hook checks `.ay/[locks]…

2. 🤝 [handoff] [2026-07-11 16:00] framework-builder > all
   …[lock] [path] fixed: .ay/tracking/[locks]/ not .ay/[locks]/…
```

After showing the results, offer a one-line takeaway if the hits answer the human's
underlying question (e.g. "So the canonical lock path is `.ay/locks/`.").

## Notes

- **Ranking:** bm25 (lower score = more relevant). The index is rebuilt every run, so
  results always reflect the current files -- there is no stale index to maintain.
- **Query matching:** terms are OR'd and stemmed (`porter`), so `signatures` matches
  `signature`. Punctuation and FTS operators in the query are stripped, so an arbitrary
  phrase can never produce a MATCH syntax error.
- **Requirements:** `python3` with the standard-library `sqlite3` module built with
  FTS5 (default on macOS and most Linux distros). If FTS5 is unavailable the script
  prints an FTS query error -- fall back to `grep -ri "<query>" .ay/`.
- **No matches:** the script reports how many entries it searched so the human knows
  the brain was consulted and simply had nothing relevant.
