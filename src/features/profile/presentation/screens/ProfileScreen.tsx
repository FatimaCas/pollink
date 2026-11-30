import { useNavigation } from "@react-navigation/native";
import React, { useCallback } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Button, useTheme } from "react-native-paper";

import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";
import { EmptyState } from "@/src/core/components/EmptyState";
import { TabHeader } from "@/src/core/components/TabHeader";
import { AccountPanel } from "@/src/features/auth/presentation/components/AccountPanel";
import { TrustPill } from "@/src/features/trust/presentation/components/TrustPill";
import { TrustSection } from "@/src/features/trust/presentation/components/TrustSection";
import { useTrustMetrics } from "@/src/features/trust/presentation/hooks/useTrustMetrics";
import { spacing } from "@/src/theme/tokens";
import { CompleteProfileCard } from "../components/CompleteProfileCard";
import { ProfilePill } from "../components/ProfilePill";
import { ProfileProjects } from "../components/ProfileProjects";
import { ProfileView } from "../components/ProfileView";
import { useMyProfileViewModel } from "../viewmodels/useMyProfileViewModel";

// La pestaña Perfil (B2): tu perfil, la tarjeta «Completa tu perfil» si falta
// algo, tus indicadores de confianza (debajo de «Sobre mí») y tus proyectos. Sin cuenta (sin sesión o invitado) muestra el panel de
// `auth` para entrar o guardar la cuenta. La cabecera común (con Ajustes) va
// siempre arriba.
export default function ProfileScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useMyProfileViewModel();
  const { reload } = vm;
  const trust = useTrustMetrics(vm.profile?.userId ?? "");
  const { reload: reloadTrust } = trust;

  // Al volver a la pestaña (p. ej. de editar el perfil o de terminar una
  // tarea) se vuelven a leer el perfil y los indicadores.
  const refresh = useCallback(() => {
    reload();
    reloadTrust();
  }, [reload, reloadTrust]);
  useRefreshOnFocus(refresh);

  const shell = (body: React.ReactNode) => (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <TabHeader title="Perfil" />
      {body}
    </View>
  );

  if (vm.needsAccount) return shell(<AccountPanel />);

  if (vm.loading && !vm.profile) return shell(<ActivityIndicator style={styles.loading} testID={ProfileScreen.loadingKey} />);

  if (!vm.profile) {
    return shell(
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar tu perfil"
        message={vm.error ?? undefined}
        action={
          <Button mode="contained" onPress={vm.reload} testID={ProfileScreen.retryKey}>
            Reintentar
          </Button>
        }
      />,
    );
  }

  const edit = () => navigation.navigate("EditProfile");

  return shell(
    <ScrollView contentContainerStyle={styles.content} testID={ProfileScreen.scrollKey}>
      {vm.incomplete ? <CompleteProfileCard onPress={edit} testID={ProfileScreen.completeKey} /> : null}
      <ProfileView
        profile={vm.profile}
        name={vm.sessionName}
        emptyBio="Cuéntanos algo sobre ti."
        actions={
          <>
            <ProfilePill label="Editar perfil" onPress={edit} testID={ProfileScreen.editKey} />
            <TrustPill score={trust.metrics?.commitment ?? null} testID={ProfileScreen.trustKey} />
          </>
        }
        afterBio={<TrustSection metrics={trust.metrics} loading={trust.loading} error={trust.error} onRetry={reloadTrust} own />}
      >
        <ProfileProjects userId={vm.profile.userId} emptyText="Todavía no participas en ningún proyecto." onOpenProject={(projectId) => navigation.navigate("ProjectInfo", { projectId })} />
      </ProfileView>
    </ScrollView>,
  );
}

ProfileScreen.loadingKey = "profile.loading";
ProfileScreen.retryKey = "profile.retry";
ProfileScreen.scrollKey = "profile.scroll";
ProfileScreen.settingsKey = TabHeader.settingsKey;
ProfileScreen.completeKey = "profile.complete";
ProfileScreen.editKey = "profile.edit";
ProfileScreen.trustKey = "profile.trust";

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1 },
  content: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
});
