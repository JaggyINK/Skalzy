# Palette d'icônes Skalzy

Icônes maison qui remplacent tous les emojis Apple de l'app. Même univers que Puffy :
3D douce, formes rondes et généreuses, matière « plastique soft-touch » légèrement brillante,
lumière de studio en haut à gauche, couleurs franches mais propres, fond transparent.

## Couleurs de référence

| Rôle | Couleur |
|---|---|
| Menthe (Puffy, succès) | `#2ED48A` |
| Corail (vies illimitées, alerte douce) | `#FF7A59` |
| Indigo (savoir, réglages) | `#5B5BD6` |
| Or (récompenses, XP) | `#FFC43D` |
| Ciel (gemmes, froid) | `#3BA9FF` |
| Rouge (vies, erreur) | `#FF4B4B` |
| Neutres | blanc cassé `#F6F8F7`, gris `#C9D2CE`, encre `#12302A` |

## Prompt de base (à réutiliser tel quel pour toute nouvelle icône)

> A sheet of app icons in one consistent style: Skalzy 3D icon style, matching a cute glossy 3D
> pufferfish mascot. Soft rounded chunky shapes, soft-touch slightly glossy plastic material,
> gentle studio light from the top-left, subtle ambient occlusion, clean vibrant colors from this
> palette only: mint #2ED48A, coral #FF7A59, indigo #5B5BD6, gold #FFC43D, sky blue #3BA9FF,
> red #FF4B4B, off-white #F6F8F7. No text, no letters, no numbers, no outlines, no cast shadow,
> fully transparent background. Each icon is centered in its own cell with generous empty space
> around it, never touching another icon.

- Modèle : `openai/gpt-image-2.6`, `background: transparent`, `resolution: 4K`, `quality: high`.
- Planche de 4 × 4 icônes (16 par image), décrites ligne par ligne, puis découpées par
  `scripts/slice-icons.mjs` en `assets/icons/<nom>.png`.
- Pour **une** nouvelle icône : même prompt, « a single icon » au lieu de « a sheet », 1K suffit.

## Inventaire

Voir `assets/icons/README.md` (nom de fichier → usage dans l'app → emoji remplacé).
