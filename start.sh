#!/bin/sh
# Mac: installs Electron on the first run, then starts the companion in the background.
# Quit from its menu bar icon. If something looks wrong, clawd.log in this folder has the details.
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install || exit 1
nohup npx electron . > clawd.log 2>&1 &
echo "Clawd Companion is starting. Quit it from the menu bar icon."
