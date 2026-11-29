import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useRef } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Button, useTheme } from "react-native-paper";
import { EmptyState } from "@/src/core/components/EmptyState";
import { TabHeader } from "@/src/core/components/TabHeader";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { spacing } from "@/src/theme/tokens";
import { DiscoverProject } from "../../domain/entities/DiscoverProject";
import { FeedModePicker } from "../components/FeedModePicker";
import { FeedPager } from "../components/FeedPager";
import { ProjectCard } from "../components/ProjectCard";
import { useDiscoverViewModel } from "../viewmodels/useDiscoverViewModel";

// La pestaña Descubrir: la cabecera común y el selector de modo («Para ti»,
// «Destacados», «Comunidad») fijos arriba, y debajo el feed de proyectos como
// páginas verticales (una tarjeta por deslizamiento, como en Imker). Buscar y
// filtrar es de Explorar. Cada estado tiene su pantalla: cargando, error con
// reintento y feed vacío.
export default function DiscoverScreen() {
  const session = useSession();
  // Con `key`, cambiar de sesión remonta el feed: el modo vuelve al principio.
  return <DiscoverFeed key={session.user?.userId ?? "sin-sesion"} />;
}

function DiscoverFeed() {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useDiscoverViewModel();
  const pager = useRef<FlatList<DiscoverProject>>(null);

  const hasProjects = vm.projects.length > 0;

  // Cambiar el modo reordena el feed: se vuelve a la primera tarjeta.
  useEffect(() => {
    pager.current?.scrollToOffset({ offset: 0, animated: false });
  }, [vm.mode]);

  let body: React.ReactNode;
  if (vm.loading) {
    body = <ActivityIndicator style={styles.center} testID={DiscoverScreen.loadingKey} />;
  } else if (vm.error && !hasProjects) {
    body = (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar los proyectos"
        message={vm.error}
        action={
          <Button mode="contained" onPress={vm.retry} testID={DiscoverScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  } else if (!hasProjects) {
    body = (
      <EmptyState
        icon="beehive-outline"
        title="No hay proyectos disponibles"
        message="Cuando alguien publique uno, lo verás aquí."
        action={
          <Button mode="outlined" icon="refresh" onPress={vm.retry} textColor={theme.colors.onSurface} testID={DiscoverScreen.reloadKey}>
            Recargar
          </Button>
        }
      />
    );
  } else {
    body = (
      <FeedPager
        listRef={pager}
        data={vm.projects}
        keyExtractor={(project) => project.id}
        onPageShown={vm.pageShown}
        refreshing={vm.refreshing}
        onRefresh={vm.reload}
        testID={DiscoverScreen.feedKey}
        renderPage={(item) => (
          <ProjectCard
            project={item}
            saved={vm.savedIds.has(item.id)}
            onPress={() => navigation.navigate("ProjectDetail", { projectId: item.id })}
            onToggleSaved={() => vm.toggleSaved(item)}
            style={styles.card}
          />
        )}
      />
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <TabHeader title="Descubrir" />
      <View style={styles.header}>
        <FeedModePicker mode={vm.mode} onSelect={vm.setMode} />
      </View>
      <View style={styles.body}>{body}</View>
    </View>
  );
}

DiscoverScreen.loadingKey = "discover.loading";
DiscoverScreen.retryKey = "discover.retry";
DiscoverScreen.reloadKey = "discover.reload";
DiscoverScreen.feedKey = "discover.feed";

const styles = StyleSheet.create({
  root: { flex: 1 },
  // El selector no se estira: queda a la izquierda, con su ancho.
  header: { paddingHorizontal: spacing.gutter, alignItems: "flex-start" },
  body: { flex: 1 },
  center: { marginTop: spacing.xl },
  card: { flex: 1 },
});
