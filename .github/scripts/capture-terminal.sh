#!/usr/bin/env bash
set -euo pipefail

logs=$1
images=$2
mkdir -p "$images"

for input in "$logs"/*.txt; do
  name=$(basename "$input" .txt)
  xvfb-run -a -s '-screen 0 1600x800x24' bash -c '
    set -euo pipefail
    xterm -title KR5-Evidence -geometry 94x26+0+0 -fa "DejaVu Sans Mono" -fs 12 \
      -bg "#14202b" -fg "#f6f8fa" -bc -e bash -c "cat \"\$1\"; sleep 15" bash "$1" &
    terminal=$!
    trap "kill $terminal 2>/dev/null || true" EXIT
    for attempt in {1..40}; do
      window=$(xwininfo -root -tree | awk '\''/\"KR5-Evidence\"/ {print $1; exit}'\'')
      if [ -n "$window" ]; then
        sleep 0.4
        import -window "$window" "$2"
        exit 0
      fi
      sleep 0.1
    done
    exit 1
  ' bash "$input" "$images/$name.png"
  convert "$images/$name.png" -trim +repage -bordercolor '#14202b' -border 8 "$images/$name.png"
done
