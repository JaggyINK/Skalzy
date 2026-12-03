import { Image } from "expo-image";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { PuffyOutfit } from "../../components/PuffyOutfit";
import type { OutfitId } from "../../lib/motivation/shop";
import { getPuffy } from "../../mascot/getPuffy";
import { getTheme, type ThemeId } from "../../theme/themes";
import { useColorSchemeSetting } from "../../theme/useTheme";

/** Avatar d'un joueur : son Puffy, à la couleur de son thème, avec sa tenue (statique, pour les listes). */
export const PuffyAvatar = memo(function PuffyAvatar({ theme, outfit, size = 40 }: { theme: ThemeId; outfit: OutfitId | null; size?: number }) {
  const scheme = useColorSchemeSetting();
  const tint = getTheme(theme, scheme).colors.tint;
  const inner = size * 0.92;
  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ width: inner, height: inner }}>
        <Image source={getPuffy(theme)} style={{ width: inner, height: inner }} contentFit="contain" />
        {outfit && <PuffyOutfit outfit={outfit} pose="base" size={inner} />}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
