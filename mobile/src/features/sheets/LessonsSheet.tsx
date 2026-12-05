import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { MODULES } from "../../lib/content";
import { useProgress } from "../../store/progressStore";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Module } from "../../types/content";
import { closeSheet, SheetCard, SheetScaffold, SheetSection } from "./SheetScaffold";

interface ModuleLessons {
  module: Module;
  done: number;
  total: number;
}

/** Ferme la feuille puis ouvre le module (sinon il s'ouvrirait sous la feuille). */
function openModule(id: string) {
  closeSheet();
  router.push({ pathname: "/module/[id]", params: { id } });
}

/** Feuille « Tes leçons » : total, modules en cours (avec leur avancée) et modules terminés. */
export function LessonsSheet() {
  const completed = useProgress((s) => s.completedLessons);
  const { inProgress, finished, totalDone, totalLessons } = useMemo(() => {
    const rows: ModuleLessons[] = MODULES.map((module) => ({
      module,
      done: module.lessons.filter((l) => l.id in completed).length,
      total: module.lessons.length,
    }));
    return {
      inProgress: rows.filter((r) => r.done > 0 && r.done < r.total),
      finished: rows.filter((r) => r.total > 0 && r.done === r.total),
      totalDone: rows.reduce((sum, r) => sum + r.done, 0),
      totalLessons: rows.reduce((sum, r) => sum + r.total, 0),
    };
  }, [completed]);

  return (
    <SheetScaffold title="Tes leçons" icon="books">
      <SheetSection title="Ton avancée" icon="chart">
        <SheetCard tinted>
          <View style={styles.head}>
            <Txt style={styles.big}>{totalDone}</Txt>
            <Txt variant="caption" muted style={styles.flex}>
              leçon{totalDone > 1 ? "s" : ""} terminée{totalDone > 1 ? "s" : ""} sur {totalLessons}
            </Txt>
          </View>
          <ProgressBar value={totalLessons ? totalDone / totalLessons : 0} accessibilityLabel={`${totalDone} leçons sur ${totalLessons}`} />
          <Txt variant="caption" muted>
            {finished.length} module{finished.length > 1 ? "s" : ""} terminé{finished.length > 1 ? "s" : ""} · {inProgress.length} en cours
          </Txt>
        </SheetCard>
      </SheetSection>

      <SheetSection title="En cours" icon="refresh">
        {inProgress.length === 0 ? (
          <SheetCard>
            <Txt variant="caption" muted center>
              Aucun module en cours. Lance-toi depuis l&apos;onglet Modules !
            </Txt>
            <Button label="Voir les modules" variant="secondary" onPress={() => { closeSheet(); router.push("/modules"); }} />
          </SheetCard>
        ) : (
          inProgress.map((row) => <ModuleRow key={row.module.id} row={row} />)
        )}
      </SheetSection>

      {finished.length > 0 && (
        <SheetSection title="Terminés" icon="check">
          {finished.map((row) => (
            <ModuleRow key={row.module.id} row={row} />
          ))}
        </SheetSection>
      )}

      <Txt variant="caption" muted center>
        Touche un module pour l&apos;ouvrir.
      </Txt>
    </SheetScaffold>
  );
}

function ModuleRow({ row }: { row: ModuleLessons }) {
  const c = useColors();
  const { module, done, total } = row;
  const finished = done === total;
  return (
    <Pressable
      onPress={() => openModule(module.id)}
      accessibilityRole="button"
      accessibilityLabel={`Module ${module.order} : ${module.title}, ${done} leçon${done > 1 ? "s" : ""} sur ${total}`}
      accessibilityHint="Ouvre le module"
      style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
    >
      <ModuleArt module={module} size={44} />
      <View style={styles.flex}>
        <Txt variant="bodyBold" numberOfLines={2}>
          {module.title}
        </Txt>
        <ProgressBar value={done / total} color={finished ? c.success : undefined} accessibilityLabel={`${done} sur ${total}`} />
        <Txt variant="caption" muted>
          {finished ? `Terminé · ${total} leçons` : `${done} / ${total} leçons`}
        </Txt>
      </View>
      <Txt variant="bodyBold" muted>
        ›
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  big: { fontFamily: fonts.black, fontSize: 36, lineHeight: 44, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md },
});
