"""Instrument only the temporary Pygbag build used by the paired browser test."""
from pathlib import Path
import sys

source = Path(__file__).resolve().parents[2] / "visual" / "main.py"
target = Path(sys.argv[1]).resolve()
if target.samefile(source) or target.read_bytes() != source.read_bytes():
    raise SystemExit("Expected a separate, unmodified copy of visual/main.py")

code = target.read_text(encoding="utf-8")
marker = "        clock.tick(60)\n"
if code.count(marker) != 1:
    raise SystemExit("Cannot locate the legacy game loop")
probe = """        if IS_WEB:
            import platform
            if platform.window.pqLegacyTick:
                platform.window.pqLegacyTick(game_state)
"""
target.write_text(code.replace(marker, probe + marker), encoding="utf-8")
