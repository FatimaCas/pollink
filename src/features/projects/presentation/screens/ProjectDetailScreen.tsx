import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React, { useEffect, useLayoutEffect, useRef } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Button, IconButton, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/core/components/EmptyState";
import { RemoteImage } from "@/src/features/files/presentation/components/RemoteImage";
import { ApplyToProject } from "@/src/features/requests/presentation/components/ApplyToProject";
import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { isOpen } from "../../domain/entities/Project";
import { ProjectRelation } from "../../domain/entities/ProjectRelation";
import { ClosedProjectBanner } from "../components/ClosedProjectBanner";
import { LabelChips } from "../components/LabelChips";
import { ProjectStatusLabel } from "../components/ProjectStatusLabel";
import { useProjectDetailViewModel } from "../viewmodels/useProjectDetailViewModel";

// Lo que se le dice a la persona según su relación con el proyecto. `null`:
// nada que decir (puede postularse).
const RELATION_NOTES: Record<ProjectRelation, string | null> = {
  owner: "Eres el creador de este proyecto.",
  active: "Ya colaboras en este proyecto.",
  invited: "Te invitaron a este proyecto. Respóndela en tus invitaciones.",
  pending: "Te postulaste: el creador aún no responde tu solicitud.",
  saved: null,
  none: null,
};

const RELATION_ICONS: Record<ProjectRelation, React.ComponentProps<typeof MaterialCommunityIcons>["name"]> = {
  owner: "star-outline",
  active: "check-circle-outline",
  invited: "email-outline",
  pending: "clock-outline",
  saved: "information-outline",
  none: "information-outline",
};

// El detalle público de un proyecto (C4), al que se llega desde Descubrir y
// Guardados: descripción, integrantes, carreras y conocimientos, guardar, y la
// acción que corresponde a la relación de la persona con el proyecto.
export default function ProjectDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "ProjectDetail">>();
  const vm = useProjectDetailViewModel(params.projectId);
  const { reload, project, saved } = vm;
  // El marcador vive en el header: llama siempre a la versión más nueva sin
  // volver a montar las opciones en cada render.
  const toggleSaved = useRef(vm.toggleSaved);
  useEffect(() => {
    toggleSaved.current = vm.toggleSaved;
  });
  const hasProject = project !== null;

  // Al volver (de «Solicitud enviada», de responder una invitación) la relación cambia.
  useEffect(() => navigation.addListener("focus", reload), [navigation, reload]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: hasProject
        ? () => (
            <IconButton
              icon={saved ? "bookmark" : "bookmark-outline"}
              onPress={() => toggleSaved.current()}
              accessibilityLabel={saved ? "Quitar de guardados" : "Guardar proyecto"}
              testID={ProjectDetailScreen.saveKey}
            />
          )
        : undefined,
    });
  }, [navigation, hasProject, saved]);

  if (vm.loading) return <ActivityIndicator style={styles.loading} testID={ProjectDetailScreen.loadingKey} />;
  if (vm.error || !project) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos abrir el proyecto"
        message={vm.error ?? undefined}
        action={
          <Button mode="contained" onPress={vm.reload} testID={ProjectDetailScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  const note = RELATION_NOTES[vm.relation];
  const canApply = (vm.relation === "none" || vm.relation === "saved") && isOpen(project);
  const members = `${project.memberCount} ${project.memberCount === 1 ? "integrante" : "integrantes"}`;
  // Sobre el amarillo, el gris del tema no se lee: el dato secundario es negro con menos opacidad.
  const soft = [styles.soft, { color: theme.colors.onPrimaryContainer }];

  let action: React.ReactNode = null;
  if (vm.relation === "owner" || vm.relation === "active") {
    action = (
      <Button
        mode="contained"
        contentStyle={styles.cta}
        onPress={() => navigation.navigate("ProjectInfo", { projectId: project.id })}
        testID={ProjectDetailScreen.openKey}
      >
        Abrir proyecto
      </Button>
    );
  } else if (vm.relation === "invited") {
    action = (
      <Button mode="contained" contentStyle={styles.cta} onPress={() => navigation.navigate("Invitations")} testID={ProjectDetailScreen.invitationsKey}>
        Ver mis invitaciones
      </Button>
    );
  } else if (canApply) {
    action = (
      <ApplyToProject projectId={project.id} projectTitle={project.title}>
        {({ start, busy }) => (
          <Button
            mode="contained"
            buttonColor={theme.colors.tertiary}
            textColor={theme.colors.onTertiary}
            contentStyle={styles.cta}
            onPress={start}
            disabled={busy}
            testID={ProjectDetailScreen.applyKey}
          >
            Solicitar unirme
          </Button>
        )}
      </ApplyToProject>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, !note && !action && { paddingBottom: spacing.xl + insets.bottom }]}>
        <View style={[styles.hero, { backgroundColor: theme.colors.primaryContainer }]}>
          {project.imageUrl ? (
            <View style={styles.photo}>
              <RemoteImage fileRef={project.imageUrl} style={StyleSheet.absoluteFill} testID={ProjectDetailScreen.photoKey} />
            </View>
          ) : null}
          <Text variant="headlineSmall" style={[styles.bold, { color: theme.colors.onPrimaryContainer }]} testID={ProjectDetailScreen.titleKey}>
            {project.title}
          </Text>
          <View style={styles.membersRow}>
            <MaterialCommunityIcons name="account-group-outline" size={18} color={theme.colors.onPrimaryContainer} style={styles.soft} />
            <Text variant="labelLarge" style={soft} testID={ProjectDetailScreen.membersKey}>
              {members}
            </Text>
            <Text variant="labelLarge" style={soft}>
              ·
            </Text>
            <ProjectStatusLabel status={project.status} testID={ProjectDetailScreen.statusKey} />
          </View>
        </View>

        {!isOpen(project) ? <ClosedProjectBanner /> : null}

        <Section title="Descripción">
          <Text variant="bodyLarge">{project.description}</Text>
        </Section>
        <Section title="Carreras relacionadas">
          <LabelChips labels={project.jobs} emptyText="El proyecto no indicó carreras." />
        </Section>
        <Section title="Conocimientos requeridos">
          <LabelChips labels={project.skills} tone="neutral" emptyText="El proyecto no indicó conocimientos." />
        </Section>
      </ScrollView>

      {/* La acción queda siempre a mano, al pie, con el aviso de la relación encima. */}
      {note || action ? (
        <View
          style={[
            styles.footer,
            { backgroundColor: theme.colors.background, borderTopColor: theme.colors.outlineVariant, paddingBottom: spacing.md + insets.bottom },
          ]}
        >
          {note ? (
            <View style={[styles.note, { backgroundColor: theme.colors.primaryContainer }]}>
              <MaterialCommunityIcons name={RELATION_ICONS[vm.relation]} size={20} color={theme.colors.onPrimaryContainer} />
              <Text variant="bodyMedium" style={[styles.noteText, { color: theme.colors.onPrimaryContainer }]} testID={ProjectDetailScreen.relationKey}>
                {note}
              </Text>
            </View>
          ) : null}
          {action}
        </View>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="titleMedium" style={styles.bold}>
        {title}
      </Text>
      {children}
    </View>
  );
}

ProjectDetailScreen.loadingKey = "projectDetail.loading";
ProjectDetailScreen.retryKey = "projectDetail.retry";
ProjectDetailScreen.photoKey = "projectDetail.photo";
ProjectDetailScreen.titleKey = "projectDetail.title";
ProjectDetailScreen.membersKey = "projectDetail.members";
ProjectDetailScreen.statusKey = "projectDetail.status";
ProjectDetailScreen.saveKey = "projectDetail.save";
ProjectDetailScreen.relationKey = "projectDetail.relation";
ProjectDetailScreen.openKey = "projectDetail.open";
ProjectDetailScreen.invitationsKey = "projectDetail.invitations";
ProjectDetailScreen.applyKey = "projectDetail.apply";

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { marginTop: spacing.xl },
  content: { padding: spacing.gutter, gap: spacing.xl },
  photo: { aspectRatio: 16 / 9, borderRadius: radius.md, overflow: "hidden" },
  hero: { borderRadius: radius.md * 2, padding: spacing.lg, gap: spacing.sm },
  bold: { fontWeight: "700" },
  soft: { opacity: 0.7 },
  membersRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  section: { gap: spacing.sm },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  note: { flexDirection: "row", alignItems: "center", gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
  noteText: { flex: 1 },
  cta: { height: 48 },
});
