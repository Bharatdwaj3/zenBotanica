#!/usr/bin/env bash
f="$HOME/.zshrc"; D="$HOME/.cache/botany-tilt"; mkdir -p "$D"
[ -f "$f" ] || { echo "no ~/.zshrc found"; exit 1; }
grep -q 'botany-tilt/autostart.log' "$f" && { echo "already installed, nothing changed"; exit 0; }
cp -p "$f" "$D/zshrc.$(date +%Y%m%d-%H%M%S).bak"
cat >> "$f" <<'EOF'

# start Tilt in the background once per WSL boot (kam-bomsai); log: ~/.cache/botany-tilt/autostart.log
if [ -z "$(pgrep -f '^tilt up')" ] && timeout 5 docker info >/dev/null 2>&1; then
  ( bash "$HOME/zb-up.sh" >> "$HOME/.cache/botany-tilt/autostart.log" 2>&1 & )
fi
EOF
zsh -n "$f" && echo "installed, syntax OK (backup in $D)" || echo "SYNTAX ERROR: restore the newest zshrc.*.bak from $D"
