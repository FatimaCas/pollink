import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useNavigation } from "@react-navigation/native";
import { Image } from "expo-image";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

import { EmptyState } from "@/src/core/components/EmptyState";
import { TabHeader } from "@/src/core/components/TabHeader";
import { spacing } from "@/src/theme/tokens";
import { FilterButton, SEARCH_ROW_HEIGHT, SEARCH_ROW_RADIUS } from "../components/FilterButton";
import { FilterSheet } from "../components/FilterSheet";
import { ProjectCard } from "../components/ProjectCard";
import { useExploreViewModel } from "../viewmodels/useExploreViewModel";

const LOGO = require("../../../../../assets/images/pollink-logo.svg");

// La pestaña Explorar (Figma `5:14`): la barra de búsqueda por texto y, en la
// misma fila, el botón que abre la hoja de filtros (carreras, habilidades y
// solo abiertos). Sin texto ni filtros, la abeja grande en tenue.
export default function ExploreScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useExploreViewModel();
  const [sheetOpen, setSheetOpen] = useState(false);

  let body: React.ReactNode = null;
  if (vm.idle) {
    body = (
      <View style={styles.idle} testID={ExploreScreen.idleKey}>
        <Image source={LOGO} style={styles.bigBee} contentFit="contain" tintColor={theme.colors.primary} />
        <Text style={[styles.brand, { color: theme.colors.primary }]}>POLLINK</Text>
      </View>
    );
  } else if (vm.loading) {
    body = <ActivityIndicator style={styles.center} testID={ExploreScreen.loadingKey} />;
  } else if (vm.error) {
    body = (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos buscar"
        message={vm.error}
        action={
          <Button mode="contained" onPress={vm.retry} testID={ExploreScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  } else if (vm.projects.length === 0) {
    body = <EmptyState icon="magnify-close" title="Ningún proyecto coincide" message="Prueba con otras palabras o quita algún filtro." />;
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <TabHeader title="Explorar" />
      <View style={styles.header}>
        <Text variant="bodyLarge">¿Qué quieres hacer hoy?</Text>
        <View style={styles.searchRow}>
          <View style={[styles.search, { borderColor: theme.colors.primary }]}>
            <MaterialCommunityIcons name="magnify" size={22} color={theme.colors.primary} />
            <TextInput
              value={vm.text}
              onChangeText={vm.setText}
              placeholder="Buscar proyectos"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={[styles.input, { color: theme.colors.onSurface }]}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Buscar proyectos"
              testID={ExploreScreen.searchKey}
            />
            {vm.text ? (
              <Pressable onPress={() => vm.setText("")} accessibilityLabel="Borrar búsqueda" hitSlop={8} testID={ExploreScreen.clearKey}>
                <MaterialCommunityIcons name="close" size={20} color={theme.colors.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </View>
          <FilterButton filter={vm.filter} onPress={() => setSheetOpen(true)} />
        </View>
      </View>
      <FlatList
        data={vm.idle || vm.loading || vm.error ? [] : vm.projects}
        keyExtractor={(project) => project.id}
        ListEmptyComponent={body}
        ListFooterComponent={vm.loadingMore ? <ActivityIndicator style={styles.footer} testID="explore.loadingMore" /> : null}
        onEndReached={vm.loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ProjectCard
            project={item}
            saved={vm.savedIds.has(item.id)}
            onPress={() => navigation.navigate("ProjectDetail", { projectId: item.id })}
            onToggleSaved={() => vm.toggleSaved(item)}
            style={styles.card}
          />
        )}
      />
      <FilterSheet
        visible={sheetOpen}
        applied={vm.filter}
        text={vm.text}
        onApply={(next) => {
          setSheetOpen(false);
          vm.setFilter(next);
        }}
        onDismiss={() => setSheetOpen(false)}
      />
    </View>
  );
}

ExploreScreen.searchKey = "explore.search";
ExploreScreen.clearKey = "explore.search.clear";
ExploreScreen.idleKey = "explore.idle";
ExploreScreen.loadingKey = "explore.loading";
ExploreScreen.retryKey = "explore.retry";

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.lg },
  searchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: SEARCH_ROW_HEIGHT,
    borderWidth: 1,
    borderRadius: SEARCH_ROW_RADIUS,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 0 },
  list: { flexGrow: 1, paddingBottom: spacing.xl },
  // Cada tarjeta separada de la siguiente y con el margen de la pantalla.
  card: { marginHorizontal: spacing.gutter, marginBottom: spacing.lg },
  center: { marginTop: spacing.xl },
  footer: { marginVertical: spacing.lg },
  idle: { flexGrow: 1, alignItems: "center", justifyContent: "center", opacity: 0.35, paddingBottom: spacing.xl },
  bigBee: { width: 260, height: 210 },
  brand: { marginTop: spacing.lg, fontSize: 56, fontWeight: "800", letterSpacing: 2 },
});
