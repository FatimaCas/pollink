import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import React from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Button, Icon, Text, useTheme } from "react-native-paper";

import { EmptyState } from "@/src/core/components/EmptyState";
import { Project } from "@/src/features/projects/domain/entities/Project";
import { MemberReview } from "@/src/features/reviews/domain/entities/MemberReview";
import { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { usePersonName } from "../hooks/usePersonName";
import { HistoryProjectCard } from "../components/HistoryProjectCard";
import { useCollaborationHistoryViewModel } from "../viewmodels/useCollaborationHistoryViewModel";

type SectionKey = "collaborating" | "created" | "previous";

const SECTIONS: Record<SectionKey, { title: string; icon: string; empty: string }> = {
  collaborating: { title: "Colaborando ahora", icon: "account-multiple-check-outline", empty: "No colabora en ningún proyecto ahora." },
  created: { title: "Proyectos creados", icon: "lightbulb-on-outline", empty: "No ha creado proyectos abiertos." },
  previous: { title: "Proyectos anteriores", icon: "archive-outline", empty: "Aquí aparecerán los proyectos que ya cerraron." },
};

// Historial de colaboración (B7), como el de Imker: «Colaborando ahora»,
// «Proyectos creados» y «Proyectos anteriores», con un resumen arriba. La
// pantalla trata de la persona: cada tarjeta lleva solo el título del proyecto
// y, en los anteriores, la reseña que le dejó su creador, firmada. Tocarla abre
// el detalle del proyecto. Con `onlyPrevious` (desde el perfil de un
// aplicante) solo los anteriores.
export default function CollaborationHistoryScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "CollaborationHistory">>();
  const onlyPrevious = params.onlyPrevious === true;
  const vm = useCollaborationHistoryViewModel(params.userId, onlyPrevious);
  const name = usePersonName(params.userId, "");

  if (vm.loading && vm.total === 0) return <ActivityIndicator style={styles.loading} testID={CollaborationHistoryScreen.loadingKey} />;

  if (vm.error && vm.total === 0) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar el historial"
        message={vm.error}
        action={
          <Button mode="contained" onPress={vm.reload} testID={CollaborationHistoryScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  // El detalle público: de qué va el proyecto, sin importar si quien mira es miembro.
  const open = (project: Project) => navigation.navigate("ProjectDetail", { projectId: project.id });
  const muted = { color: theme.colors.onSurfaceVariant };
  const card = (project: Project, review: MemberReview | null = null) => (
    <HistoryProjectCard key={project.id} title={project.title} review={review} onPress={() => open(project)} testID={`history.${project.id}`} />
  );

  const section = (key: SectionKey, count: number, cards: React.ReactNode) => (
    <View style={styles.section} testID={`history.section.${key}`}>
      <View style={styles.sectionHeader}>
        <Icon source={SECTIONS[key].icon} size={20} color={theme.colors.onSurface} />
        <Text variant="titleMedium" style={[styles.bold, styles.flex]}>
          {SECTIONS[key].title}
        </Text>
        <View style={[styles.count, { backgroundColor: theme.colors.surfaceVariant }]}>
          <Text variant="labelMedium" testID={`history.section.${key}.count`}>
            {count}
          </Text>
        </View>
      </View>
      {count === 0 ? (
        <Text variant="bodyMedium" style={[styles.empty, muted]}>
          {SECTIONS[key].empty}
        </Text>
      ) : (
        cards
      )}
    </View>
  );

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={vm.loading} onRefresh={vm.reload} />}
      testID={CollaborationHistoryScreen.listKey}
    >
      <View style={styles.intro}>
        {name ? (
          <Text variant="labelLarge" style={muted} numberOfLines={1}>
            {name}
          </Text>
        ) : null}
        <Text variant="headlineSmall" style={styles.bold} testID={CollaborationHistoryScreen.totalKey}>
          {vm.total === 0
            ? onlyPrevious
              ? "Sin proyectos anteriores"
              : "Sin historial todavía"
            : vm.total === 1
              ? "1 proyecto"
              : `${vm.total} proyectos`}
        </Text>
        <Text variant="bodyMedium" style={muted}>
          {onlyPrevious
            ? "Los proyectos que ya cerraron o de los que salió."
            : "En qué colabora, qué creó y en qué estuvo antes."}
        </Text>
      </View>

      {!onlyPrevious ? (
        <View style={styles.stats}>
          <Stat value={vm.collaborating.length} label="Colaborando" icon={SECTIONS.collaborating.icon} />
          <Stat value={vm.created.length} label="Creados" icon={SECTIONS.created.icon} />
          <Stat value={vm.previous.length} label="Anteriores" icon={SECTIONS.previous.icon} />
        </View>
      ) : null}

      {!onlyPrevious
        ? section(
            "collaborating",
            vm.collaborating.length,
            vm.collaborating.map((p) => card(p)),
          )
        : null}
      {!onlyPrevious
        ? section(
            "created",
            vm.created.length,
            vm.created.map((p) => card(p)),
          )
        : null}
      {section(
        "previous",
        vm.previous.length,
        vm.previous.map((p) => card(p.project, p.review)),
      )}
    </ScrollView>
  );
}

function Stat({ value, label, icon }: { value: number; label: string; icon: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]} accessibilityLabel={`${label}: ${value}`}>
      <Icon source={icon} size={18} color={theme.colors.onSurfaceVariant} />
      <Text variant="headlineSmall" style={styles.bold}>
        {value}
      </Text>
      <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

CollaborationHistoryScreen.loadingKey = "history.loading";
CollaborationHistoryScreen.retryKey = "history.retry";
CollaborationHistoryScreen.listKey = "history.list";
CollaborationHistoryScreen.totalKey = "history.total";

const styles = StyleSheet.create({
  loading: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  intro: { gap: spacing.xs, paddingHorizontal: spacing.gutter },
  bold: { fontWeight: "700" },
  stats: { flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.gutter },
  stat: { flex: 1, alignItems: "center", gap: 2, borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.md },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.gutter },
  count: { minWidth: 28, alignItems: "center", borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  empty: { paddingHorizontal: spacing.gutter },
});
