#!/bin/sh
# Prépare les images et polices du site (macOS : sips). À relancer si la mascotte, les modules ou les captures changent.
# Usage : sh site/prepare-assets.sh [dossier des captures PNG du simulateur]
set -e
cd "$(dirname "$0")/.."
OUT=site/public
for t in menthe corail indigo lime; do sips -Z 480 "assets/mascot/puffy-$t.png" --out "$OUT/img/puffy/puffy-$t.png" >/dev/null; done
for p in bravo fete reflechit; do sips -Z 400 "assets/mascot/poses/puffy-menthe-$p.png" --out "$OUT/img/puffy/puffy-menthe-$p.png" >/dev/null; done
for o in glasses crown astronaut boss; do sips -Z 320 "assets/mascot/outfits/puffy-menthe-$o.png" --out "$OUT/img/puffy/outfit-$o.png" >/dev/null; done
for f in assets/modules/m*.png; do sips -Z 240 "$f" --out "$OUT/img/modules/$(basename "$f")" >/dev/null; done
for i in flame bolt heart gem trophy sparkles target books lock check gift controller; do sips -Z 128 "assets/icons/$i.png" --out "$OUT/img/icons/$i.png" >/dev/null; done
for w in 700Bold 800ExtraBold 900Black; do cp "mobile/node_modules/@expo-google-fonts/nunito/$w/Nunito_$w.ttf" "$OUT/fonts/"; done
if [ -n "$1" ]; then
  for s in "$1"/*.png; do
    n=$(basename "$s" .png)
    sips -Z 900 -s format jpeg -s formatOptions 82 "$s" --out "$OUT/img/shots/$n.jpg" >/dev/null
  done
fi
sips -Z 180 assets/mascot/puffy-menthe.png --out "$OUT/apple-touch-icon.png" >/dev/null
sips -Z 64 assets/mascot/puffy-menthe.png --out "$OUT/favicon.png" >/dev/null
echo "Assets du site prêts."
