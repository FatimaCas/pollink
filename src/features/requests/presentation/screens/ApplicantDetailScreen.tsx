import { StackActions, useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React, { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Button, Dialog, HelperText, Icon, Portal, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState } from "@/src/core/components/EmptyState";
import { ProfileProjects } from "@/src/features/profile/presentation/components/ProfileProjects";
import { ProfileView } from "@/src/features/profile/presentation/components/ProfileView";
import { TrustPill } from "@/src/features/trust/presentation/components/TrustPill";
import { TrustSection } from "@/src/features/trust/presentation/components/TrustSection";
import { useTrustMetrics } from "@/src/features/trust/presentation/hooks/useTrustMetrics";
import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { appliedWhen, isPending } from "../../domain/entities/JoinRequest";
import { RequestStateBadge } from "../components/RequestStateBadge";
import { useApplicantViewModel } from "../viewmodels/useApplicantViewModel";

// El perfil de quien pidió unirse, abierto desde la lista de solicitudes: un
// aviso con la solicitud (a qué proyecto, cuándo y en qué estado), su perfil
// completo con los indicadores de confianza bajo «Sobre mí», sus proyectos y,
// al final, su historial de colaboración. Si la solicitud sigue pendiente,
// «Rechazar» y «Aceptar» quedan fijos abajo.
export default function ApplicantDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "ApplicantDetail">>();
  const vm = useApplicantViewModel(params.requestId);
  const trust = useTrustMetrics(vm.request?.userId ?? "");
  const [confirmingReject, setConfirmingReject] = useState(false);

  if (vm.loading && !(vm.request && vm.profile)) return <ActivityIndicator style={styles.center} testID={ApplicantDetailScreen.loadingKey} />;

  const { request, profile } = vm;
  if (!request || !profile) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar la solicitud"
        message={vm.error ?? undefined}
        action={
          <Button mode="contained" onPress={vm.reload} testID={ApplicantDetailScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  const decide = async (accepted: boolean) => {
    setConfirmingReject(false);
    if (await vm.decide(accepted)) {
      navigation.dispatch(StackActions.replace("RequestDecision", { requestId: request.id, projectId: request.projectId, name: vm.profile?.name ?? "", accepted }));
    }
  };

  const pending = isPending(request);
  const when = appliedWhen(request);
  const muted = { color: theme.colors.onSurfaceVariant };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, !pending && { paddingBottom: spacing.xl + insets.bottom }]} testID={ApplicantDetailScreen.scrollKey}>
        <View style={[styles.banner, { backgroundColor: theme.colors.elevation.level2, borderColor: theme.colors.outlineVariant }]}>
          <Icon source="account-plus-outline" size={24} color={theme.colors.onSurface} />
          <View style={styles.bannerText}>
            <Text variant="titleSmall" style={styles.bold} numberOfLines={2}>
              {vm.projectTitle ? `Quiere unirse a «${vm.projectTitle}»` : "Quiere unirse a tu proyecto"}
            </Text>
            {when ? (
              <Text variant="bodySmall" style={muted}>
                {when}
              </Text>
            ) : null}
          </View>
          <RequestStateBadge state={request.state} testID="applicant.state" />
        </View>

        <ProfileView
          profile={profile}
          name={vm.name}
          actions={<TrustPill score={trust.metrics?.commitment ?? null} testID={ApplicantDetailScreen.trustKey} />}
          afterBio={<TrustSection metrics={trust.metrics} loading={trust.loading} error={trust.error} onRetry={trust.reload} own={false} />}
        >
          <ProfileProjects
            userId={request.userId}
            title="En qué anda"
            emptyText="Todavía no participa en ningún proyecto."
            onOpenProject={(projectId) => navigation.navigate("ProjectInfo", { projectId })}
          />
          <Button
            mode="outlined"
            icon="history"
            onPress={() => navigation.navigate("CollaborationHistory", { userId: request.userId, onlyPrevious: true })}
            testID={ApplicantDetailScreen.historyKey}
          >
            Ver historial de colaboración
          </Button>
        </ProfileView>
      </ScrollView>

      {pending ? (
        <View
          style={[
            styles.bar,
            { backgroundColor: theme.colors.background, borderTopColor: theme.colors.outlineVariant, paddingBottom: insets.bottom + spacing.sm },
          ]}
        >
          {vm.error ? (
            <HelperText type="error" style={styles.error} testID={ApplicantDetailScreen.errorKey}>
              {vm.error}
            </HelperText>
          ) : null}
          <View style={styles.actions}>
            <Button
              mode="outlined"
              icon="close"
              onPress={() => setConfirmingReject(true)}
              disabled={vm.busy}
              style={styles.reject}
              contentStyle={styles.cta}
              testID={ApplicantDetailScreen.rejectKey}
            >
              Rechazar
            </Button>
            <Button
              mode="contained"
              icon="check"
              onPress={() => decide(true)}
              loading={vm.busy}
              disabled={vm.busy}
              style={styles.accept}
              contentStyle={styles.cta}
              testID={ApplicantDetailScreen.acceptKey}
            >
              Aceptar solicitud
            </Button>
          </View>
        </View>
      ) : null}

      <Portal>
        <Dialog visible={confirmingReject} onDismiss={() => setConfirmingReject(false)}>
          <Dialog.Title>¿Rechazar la solicitud?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{vm.name} no podrá volver a postularse con esta solicitud.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmingReject(false)}>Cancelar</Button>
            <Button mode="contained" onPress={() => decide(false)} testID={ApplicantDetailScreen.confirmRejectKey}>
              Rechazar
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

ApplicantDetailScreen.loadingKey = "applicant.loading";
ApplicantDetailScreen.retryKey = "applicant.retry";
ApplicantDetailScreen.scrollKey = "applicant.scroll";
ApplicantDetailScreen.trustKey = "applicant.trust";
ApplicantDetailScreen.historyKey = "applicant.history";
ApplicantDetailScreen.errorKey = "applicant.error";
ApplicantDetailScreen.acceptKey = "applicant.accept";
ApplicantDetailScreen.rejectKey = "applicant.reject";
ApplicantDetailScreen.confirmRejectKey = "applicant.confirmReject";

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Ocupa lo que deja la barra (base 0, no la altura del contenido): así
  // desplaza en cualquier alto de pantalla, también en la web.
  scroll: { flex: 1 },
  center: { marginTop: spacing.xl },
  content: { gap: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.gutter,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  bannerText: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  // Nunca se encoge ni crece: siempre al pie, con su alto justo.
  bar: { flexShrink: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  error: { paddingHorizontal: 0, paddingVertical: 0 },
  actions: { flexDirection: "row", gap: spacing.md },
  reject: { flex: 1 },
  accept: { flex: 2 },
  cta: { height: 44 },
});
