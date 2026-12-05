import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "../../components/Icon";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { MODULES } from "../../lib/content";
import { useProgress } from "../../store/progressStore";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Module } from "../../types/content";
import { closeSheet, InfoRow, SheetCard, SheetScaffold, SheetSection } from "./SheetScaffold";

function openModule(id: string) {
  closeSheet();
  router.push({ pathname: "/module/[id]", params: { id } });
}

/** Feuille « Tes badges » : badges gagnés (un par module, au quiz final) et ceux qui restent à gagner. */
export function BadgesSheet() {
  const passed = useProgress((s) => s.passedQuizzes);
  const { earned, toEarn } = useMemo(
    () => ({ earned: MODULES.filter((m) => m.id in passed), toEarn: MODULES.filter((m) => !(m.id in passed)) }),
    [passed],
  );

  return (
    <SheetScaffold title="Tes badges" icon="badge">
      <SheetSection title="Ta collection" icon="chart">
        <SheetCard tinted>
          <View style={styles.head}>
            <Txt style={styles.big}>{earned.length}</Txt>
            <Txt variant="caption" muted style={styles.flex}>
              badge{earned.length > 1 ? "s" : ""} sur {MODULES.length}
            </Txt>
          </View>
          <ProgressBar value={earned.length / MODULES.length} accessibilityLabel={`${earned.length} badges sur ${MODULES.length}`} />
        </SheetCard>
        <SheetCard>
          <InfoRow icon="cap" title="Comment en gagner" detail="Réussis le quiz final d'un module : son badge est à toi, pour toujours." />
        </SheetCard>
      </SheetSection>

      {earned.length > 0 && (
        <SheetSection title="Gagnés" icon="sparkles">
          {earned.map((m) => (
            <BadgeRow key={m.id} module={m} earned />
          ))}
        </SheetSection>
      )}

      <SheetSection title="À gagner" icon="target">
        {toEarn.length === 0 ? (
          <SheetCard>
            <Txt variant="caption" muted center>
              Tu as tous les badges. Chapeau !
            </Txt>
          </SheetCard>
        ) : (
          toEarn.map((m) => <BadgeRow key={m.id} module={m} earned={false} />)
        )}
      </SheetSection>
    </SheetScaffold>
  );
}

function BadgeRow({ module, earned }: { module: Module; earned: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => openModule(module.id)}
      accessibilityRole="button"
      accessibilityLabel={`Badge ${module.badge.name}, ${earned ? "gagné" : "à gagner"}, module ${module.order} : ${module.title}`}
      accessibilityHint="Ouvre le module"
      style={({ pressed }) => [
        styles.row,
        { borderColor: c.line, backgroundColor: earned ? c.tint : c.bg },
        pressed && { backgroundColor: c.surface },
      ]}
    >
      <View style={!earned && styles.dim}>
        <ModuleArt module={module} size={44} />
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyBold" numberOfLines={1}>
          {module.badge.name}
        </Txt>
        <Txt variant="caption" muted numberOfLines={2}>
          {earned ? module.badge.description : `Quiz final du module ${module.order} : ${module.title}`}
        </Txt>
      </View>
      <Icon name={earned ? "check" : "lock"} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dim: { opacity: 0.4 },
  head: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  big: { fontFamily: fonts.black, fontSize: 36, lineHeight: 44, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md },
});
