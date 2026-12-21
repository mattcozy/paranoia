#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "You need Node.js first. Get the LTS version from https://nodejs.org, then open this again."; read -r; exit; }
node host.js
