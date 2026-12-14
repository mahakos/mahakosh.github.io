#!/usr/bin/env bash
# BugSeed installer for Ubuntu / Debian and Windows WSL (Ubuntu).
#
#   bash install_bugseed.sh
#
# Safe to run again (it updates BugSeed in place). What it does:
#   1. installs Python venv support, Icarus Verilog and Yosys with apt (asks for your password)
#   2. puts BugSeed in its own Python environment, ~/bugseed-env
#   3. makes the `bugseed` command available in every new terminal
#   4. runs `bugseed doctor` to show which tools it found
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
wheel="$(ls -1 "$here"/bugseed-*-py3-none-any.whl 2>/dev/null | sort -V | tail -n 1 || true)"
if [ -z "$wheel" ]; then
  echo "No bugseed-*.whl file next to this script ($here). Put the installer file there and run again."
  exit 1
fi
echo "== Installing $(basename "$wheel")"

if command -v apt-get >/dev/null 2>&1; then
  echo "== Installing Python venv support, Icarus Verilog and Yosys (your password may be asked)"
  sudo apt-get update -qq
  sudo apt-get install -y -qq python3 python3-venv iverilog yosys
else
  echo "== No apt-get here: install Python 3.10+, Icarus Verilog and Yosys yourself, then run again."
fi

py="$(command -v python3 || true)"
if [ -z "$py" ] || ! "$py" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
  echo "BugSeed needs Python 3.10 or newer. Found: $("$py" --version 2>&1 || echo none)"
  exit 1
fi

env="$HOME/bugseed-env"
if [ ! -x "$env/bin/python" ]; then
  echo "== Creating $env"
  "$py" -m venv "$env"
fi
"$env/bin/pip" install -q --no-index --force-reinstall "$wheel"

line='source "$HOME/bugseed-env/bin/activate"'
if ! grep -qF 'bugseed-env/bin/activate' "$HOME/.bashrc" 2>/dev/null; then
  echo "$line" >> "$HOME/.bashrc"
fi

echo
"$env/bin/bugseed" --version
"$env/bin/bugseed" doctor | head -n 12
echo
echo "Done. Close this terminal and open a new one (or type: source ~/.bashrc), then:"
echo "  cd <the folder that holds your rtl/ and tb/ folders>"
echo "  bugseed run"
