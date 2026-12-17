#!/usr/bin/env bash
# Linux on a Wayland desktop (KDE and others): play inside gamescope, which holds the mouse for the
# game (a plain Wayland window gets no real mouse lock there). Runs at your primary monitor's size and
# refresh rate. Override with BLEEDOUT_W / BLEEDOUT_H / BLEEDOUT_HZ, e.g.  BLEEDOUT_HZ=144 ./bleedout-gamescope.sh
here="$(cd "$(dirname "$0")" && pwd)"
# works from the install folder, or from resources/app/desktop inside it
exe="$here/BLEEDOUT"; [ -x "$exe" ] || exe="$here/../../../BLEEDOUT"
if [ ! -x "$exe" ]; then echo "can't find the BLEEDOUT executable next to this script" >&2; exit 1; fi
if ! command -v gamescope >/dev/null; then
  echo "gamescope isn't installed (Fedora: sudo dnf install gamescope); starting the game normally" >&2
  exec "$exe" "$@"
fi
# the primary monitor's mode, e.g. "3440x1440 164.90*"
mode="$(xrandr --current 2>/dev/null | awk '/ primary /{p=1; next} p && /\*/{print $1, $0; exit} /^[^ ]/{p=0}')"
[ -n "$mode" ] || mode="$(xrandr --current 2>/dev/null | awk '/\*/{print $1, $0; exit}')"
res="${mode%% *}"
hz="$(echo "$mode" | grep -o '[0-9.]*\*' | head -1 | tr -d '*')"
W="${BLEEDOUT_W:-${res%x*}}"; H="${BLEEDOUT_H:-${res#*x}}"; HZ="${BLEEDOUT_HZ:-${hz%.*}}"
case "$W" in ''|*[!0-9]*) W=1920;; esac
case "$H" in ''|*[!0-9]*) H=1080;; esac
case "$HZ" in ''|*[!0-9]*) HZ=60;; esac
[ "$HZ" -ge 60 ] || HZ=60
# (164.90 rounds down to 164: take the next whole number so the game isn't held just under it)
[ -z "$BLEEDOUT_HZ" ] && [ -n "$hz" ] && [ "${hz#*.}" != "$hz" ] && [ "${hz#*.}" != "00" ] && HZ=$((HZ + 1))
echo "gamescope ${W}x${H} @ ${HZ} Hz"
exec gamescope -f -W "$W" -H "$H" -r "$HZ" --force-grab-cursor -- "$exe" --ozone-platform=x11 "$@"
