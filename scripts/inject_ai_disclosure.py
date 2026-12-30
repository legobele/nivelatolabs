#!/usr/bin/env python3
"""Inject /assets/ai-disclosure.js into every HTML page (idempotent)."""
import pathlib, re

TAG = '<script src="/assets/assemble.js" defer></script><script src="/assets/track.js" defer></script><script src="/assets/social-graph.js" defer></script><script src="/assets/proximity.js" defer></script>'
ROOT = pathlib.Path(__file__).resolve().parent.parent

def main() -> None:
    for p in sorted(ROOT.rglob("*.html")):
        if ".git" in p.parts or "worker" in p.parts:
            continue
        text = p.read_text(encoding="utf-8")
        if TAG in text:
            continue
        assert "</head>" in text, p
        p.write_text(text.replace("</head>", f"{TAG}\n</head>", 1), encoding="utf-8")
        print("injected:", p.relative_to(ROOT))

if __name__ == "__main__":
    main()
