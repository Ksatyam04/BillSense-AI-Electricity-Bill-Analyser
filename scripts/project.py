from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
for command in [["node", "--test"], ["node", "scripts/check-demo.mjs"]]:
    subprocess.run(command, cwd=root, check=True)
