import { Image } from "expo-image";
import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { MODULE_IMAGES } from "../content/images";
import { useColors } from "../theme/useTheme";
import type { Module } from "../types/content";
import { Icon } from "./Icon";

interface ModuleArtProps {
  module: Pick<Module, "id">;
  size: number;
  dimmed?: boolean;
}

/** Illustration 3D du module, ou une icône de livres sur un disque teinté si l'image n'existe pas encore. */
export const ModuleArt = memo(function ModuleArt({ module, size, dimmed }: ModuleArtProps) {
  const c = useColors();
  const source = MODULE_IMAGES[module.id];
  if (source) {
    return (
      <Image
        source={source}
        style={{ width: size, height: size, opacity: dimmed ? 0.45 : 1 }}
        contentFit="contain"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.tint }]}>
      <Icon name="books" size={size * 0.56} style={{ opacity: dimmed ? 0.45 : 1 }} />
    </View>
  );
});

const styles = StyleSheet.create({
  disc: { alignItems: "center", justifyContent: "center" },
});
