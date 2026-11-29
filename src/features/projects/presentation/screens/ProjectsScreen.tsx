import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandHeader } from "@/src/core/components/BrandHeader";
import { EmptyState } from "@/src/core/components/EmptyState";
import { SegmentedTabs } from "@/src/core/components/SegmentedTabs";
import { spacing } from "@/src/theme/tokens";
import { Project } from "../../domain/entities/Project";
import { CoCreatedProjectsView } from "../components/CoCreatedProjectsView";
import { OtherProjectsView } from "../components/OtherProjectsView";
import { useMyProjectsViewModel } from "../viewmodels/useMyProjectsViewModel";

type Section = "mine" | "others";

const SECTIONS: { value: Section; label: string }[] = [
  { value: "mine", label: "Mis proyectos" },
  { value: "others", label: "Otros proyectos" },
];

// La pestaña Proyectos del Figma: «Mis proyectos» (los que creaste) y «Otros
// proyectos» (guardados, postulaciones pendientes, donde colaboras e
// invitaciones).
export default function ProjectsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [section, setSection] = useState<Section>("mine");
  const vm = useMyProjectsViewModel();
  const { reload } = vm;

  // Al volver (de crear un proyecto, de postularse, de una invitación) se vuelve a leer.
  useEffect(() => navigation.addListener("focus", reload), [navigation, reload]);

  const openInfo = (project: Project) => navigation.navigate("ProjectInfo", { projectId: project.id });
  const openDetail = (project: Project) => navigation.navigate("ProjectDetail", { projectId: project.id });
  const explore = () => navigation.navigate("Tabs", { screen: "Explore" });

  const body = () => {
    if (section === "others" && (vm.needsAccount || !vm.loading)) {
      return (
        <OtherProjectsView
          needsAccount={vm.needsAccount}
          joined={vm.joined}
          applied={vm.applied}
          invitationCount={vm.invitationCount}
          onOpenProject={openInfo}
          onOpenDetail={openDetail}
          onExplore={explore}
          onSignIn={vm.signIn}
          onRefresh={vm.reload}
        />
      );
    }
    if (vm.needsAccount) {
      return (
        <EmptyState
          icon="account-lock-outline"
          title="Necesitas una cuenta"
          message="Con una cuenta puedes crear proyectos e invitar a quienes quieras que colaboren."
          action={
            <Button mode="contained" onPress={vm.signIn} testID={ProjectsScreen.signInKey}>
              Entrar o crear cuenta
            </Button>
          }
        />
      );
    }
    if (vm.loading) return <ActivityIndicator style={styles.loading} testID={ProjectsScreen.loadingKey} />;
    if (vm.error && vm.owned.length === 0) {
      return (
        <EmptyState
          icon="alert-circle-outline"
          title="No pudimos cargar tus proyectos"
          message={vm.error}
          action={
            <Button mode="contained" onPress={vm.reload} testID={ProjectsScreen.retryKey}>
              Reintentar
            </Button>
          }
        />
      );
    }
    return (
      <CoCreatedProjectsView
        projects={vm.owned}
        requestCounts={vm.requestCounts}
        onOpen={openInfo}
        onCreate={() => navigation.navigate("CreateProject")}
        onRefresh={vm.reload}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <BrandHeader />
      <SegmentedTabs options={SECTIONS} selected={section} onSelect={setSection} style={styles.tabs} testID={ProjectsScreen.tabsKey} />
      {body()}
    </View>
  );
}

ProjectsScreen.tabsKey = "projects.tabs";
ProjectsScreen.loadingKey = "projects.loading";
ProjectsScreen.retryKey = "projects.retry";
ProjectsScreen.signInKey = "projects.signIn";

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabs: { marginHorizontal: spacing.gutter, marginBottom: spacing.md },
  loading: { marginTop: spacing.xl },
});
