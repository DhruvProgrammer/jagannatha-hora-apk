# Decompiles Jagannatha Hora's WinHelp manual to plain text for study.
# Local analysis only - the help text is copyrighted and is never committed.
import sys
from winhlp.lib.hlp import HelpFile

src = r"C:\Program Files (x86)\Jagannatha Hora\bin\jhora.hlp"
out = r"D:\hora\research\jhora-help.txt"

hlp = HelpFile(filepath=src)
text = hlp.extract_all_text()
with open(out, "w", encoding="utf-8") as f:
    f.write(text)
print(f"{len(text)} chars -> {out}")
print("parse errors:", len(hlp.parse_errors or []))
