import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { EmptyState } from "@/src/core/components/EmptyState";
import { SegmentedTabs } from "@/src/core/components/SegmentedTabs";
import type { RootStackParamList } from "@/src/navigation/types";
import { spacing } from "@/src/theme/tokens";
import { RequestCard } from "../components/RequestCard";
import { useJoinRequestsViewModel } from "../viewmodels/useJoinRequestsViewModel";

type Tab = "pending" | "resolved";

// Las solicitudes de un proyecto (la vista del creador). Arriba el proyecto y
// cuántas esperan respuesta; debajo, «Pendientes» y «Resueltas» por separado.
// Cada tarjeta dice quién es la persona, su carrera, sus habilidades y su
// índice de compromiso; tocarla abre su perfil, donde se acepta o se rechaza.
export default function CollaborationRequestsScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "CollaborationRequests">>();
  const vm = useJoinRequestsViewModel(params.projectId);
  const { reload } = vm;
  const [tab, setTab] = useState<Tab>("pending");

  // Al volver de resolver una, la lista se vuelve a leer.
  useRefreshOnFocus(reload);

  if (vm.loading) return <ActivityIndicator style={styles.center} testID={CollaborationRequestsScreen.loadingKey} />;

  if (vm.error && vm.requests.length === 0) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar las solicitudes"
        message={vm.error}
        action={
          <Button mode="contained" onPress={vm.reload} testID={CollaborationRequestsScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  const shown = tab === "pending" ? vm.pending : vm.resolved;
  const pendingCount = vm.pending.length;
  const muted = { color: theme.colors.onSurfaceVariant };

  const header = (
    <View style={styles.header}>
      <View style={styles.intro}>
        {vm.projectTitle ? (
          <Text variant="labelLarge" style={muted} numberOfLines={1} testID={CollaborationRequestsScreen.projectKey}>
            {vm.projectTitle}
          </Text>
        ) : null}
        <Text variant="headlineSmall" style={styles.bold} testID={CollaborationRequestsScreen.countKey}>
          {pendingCount === 0
            ? "Nada pendiente"
            : pendingCount === 1
              ? "1 solicitud pendiente"
              : `${pendingCount} solicitudes pendientes`}
        </Text>
        <Text variant="bodyMedium" style={muted}>
          Revisa el perfil de cada persona antes de decidir.
        </Text>
      </View>
      <SegmentedTabs<Tab>
        options={[
          { value: "pending", label: `Pendientes (${vm.pending.length})` },
          { value: "resolved", label: `Resueltas (${vm.resolved.length})` },
        ]}
        selected={tab}
        onSelect={setTab}
        testID={CollaborationRequestsScreen.tabsKey}
      />
    </View>
  );

  const empty =
    vm.requests.length === 0 ? (
      <EmptyState icon="email-outline" title="Aún no hay solicitudes" message="Cuando alguien quiera unirse a tu proyecto, lo verás aquí." />
    ) : tab === "pending" ? (
      <EmptyState icon="check-all" title="Estás al día" message="No hay solicitudes esperando respuesta." />
    ) : (
      <EmptyState icon="history" title="Aún no has resuelto ninguna" message="Las solicitudes que aceptes o rechaces aparecerán aquí." />
    );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={shown}
        keyExtractor={(request) => request.id}
        contentContainerStyle={styles.list}
        refreshing={vm.refreshing}
        onRefresh={vm.reload}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <RequestCard
            testID={`requests.row.${item.id}`}
            request={item}
            name={vm.nameOf(item)}
            summary={vm.summaryOf(item)}
            onPress={() => navigation.navigate("ApplicantDetail", { requestId: item.id })}
          />
        )}
      />
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

CollaborationRequestsScreen.loadingKey = "requests.loading";
CollaborationRequestsScreen.retryKey = "requests.retry";
CollaborationRequestsScreen.countKey = "requests.count";
CollaborationRequestsScreen.projectKey = "requests.project";
CollaborationRequestsScreen.tabsKey = "requests.tabs";

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { marginTop: spacing.xl },
  list: { padding: spacing.gutter, paddingBottom: spacing.xl, flexGrow: 1 },
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  intro: { gap: spacing.xs },
  bold: { fontWeight: "700" },
  separator: { height: spacing.md },
});
