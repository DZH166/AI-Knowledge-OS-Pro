from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def configured_versions() -> tuple[str, str]:
    python_version = (ROOT / ".python-version").read_text(encoding="utf-8").strip()
    node_version = (ROOT / ".nvmrc").read_text(encoding="utf-8").strip()
    if not re.fullmatch(r"3\.\d+", python_version):
        raise ValueError(".python-version must contain a major/minor Python version such as 3.12")
    if not re.fullmatch(r"\d+", node_version):
        raise ValueError(".nvmrc must contain a Node.js major version such as 20")
    return python_version, node_version


def actual_version(command: list[str]) -> str | None:
    try:
        completed = subprocess.run(command, text=True, capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return None
    return completed.stdout.strip() or completed.stderr.strip()


def main() -> int:
    parser = argparse.ArgumentParser(description="Check documented Python and Node.js runtime baselines.")
    parser.add_argument("--strict", action="store_true", help="Fail when the local runtime differs from the baseline.")
    args = parser.parse_args()

    configured_python, configured_node = configured_versions()
    actual_python = actual_version([sys.executable, "--version"])
    actual_node = actual_version(["node", "--version"])
    actual_python_major_minor = None
    if actual_python:
        match = re.search(r"Python\s+(\d+\.\d+)", actual_python)
        actual_python_major_minor = match.group(1) if match else None
    actual_node_major = None
    if actual_node:
        match = re.search(r"v(\d+)", actual_node)
        actual_node_major = match.group(1) if match else None

    python_match = actual_python_major_minor == configured_python
    node_match = actual_node_major == configured_node
    print(f"runtime_versions=checked configured_python={configured_python} configured_node={configured_node}")
    print(f"local_python={actual_python or 'unavailable'} match={str(python_match).lower()}")
    print(f"local_node={actual_node or 'unavailable'} match={str(node_match).lower()}")
    if args.strict and not (python_match and node_match):
        print("result=failed")
        return 1
    print("result=passed" if python_match and node_match else "result=reported")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
