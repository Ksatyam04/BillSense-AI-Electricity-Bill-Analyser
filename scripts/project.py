from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
for command in [["node", "--test"], ["node", "scripts/check-demo.mjs"], ["node", "scripts/check-review.mjs"]]:
    subprocess.run(command, cwd=root, check=True)
