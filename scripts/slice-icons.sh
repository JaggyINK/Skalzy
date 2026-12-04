#!/bin/sh
# Découpe les planches d'icônes 4 × 4 (assets/icons/sheets/sheetN.png, 2880²)
# en icônes individuelles assets/icons/<nom>.png (256², fond transparent).
# Usage : sh scripts/slice-icons.sh   (macOS : utilise sips)
set -e
cd "$(dirname "$0")/../assets/icons"

CELL=720   # 2880 / 4
SIZE=256

slice() { # planche, ligne, colonne, nom
  tmp="$(mktemp -t icon).png"
  # sips ignore un décalage horizontal nul (il recadre alors au centre) : 1 px pour la 1re colonne.
  x=$(( $3 * CELL )); [ "$x" -eq 0 ] && x=1
  sips --cropOffset $(( $2 * CELL )) "$x" -c $CELL $CELL "sheets/$1.png" --out "$tmp" >/dev/null
  sips -Z $SIZE "$tmp" --out "$4.png" >/dev/null
  rm -f "$tmp"
}

i=0
for name in gem bolt heart heart-broken flame ice-cube gift trophy medal-gold medal-silver medal-bronze badge star target lock unlock; do
  slice sheet1 $(( i / 4 )) $(( i % 4 )) "$name"; i=$(( i + 1 ))
done
i=0
for name in chest controller books bell mail gear sound-on sound-off moon shop-bag rocket lightbulb flask sparkles warning check; do
  slice sheet2 $(( i / 4 )) $(( i % 4 )) "$name"; i=$(( i + 1 ))
done
i=0
for name in _unused-plus hourglass refresh dumbbell chart calendar cloud tools puzzle party handshake thumbs-up crown search megaphone lifebuoy; do
  slice sheet3 $(( i / 4 )) $(( i % 4 )) "$name"; i=$(( i + 1 ))
done
rm -f _unused-plus.png
i=0
for name in league-1-bronze league-2-silver league-3-gold league-4-sapphire league-5-ruby league-6-emerald league-7-diamond sunglasses cap scarf blocks elephant offline sliders swipe stopwatch; do
  slice sheet4 $(( i / 4 )) $(( i % 4 )) "$name"; i=$(( i + 1 ))
done

# Icône seule (1024²) : croix « mauvaise réponse ».
[ -f sheets/cross.png ] && sips -Z $SIZE sheets/cross.png --out cross.png >/dev/null

echo "$(ls *.png | wc -l | tr -d ' ') icônes dans assets/icons/"
