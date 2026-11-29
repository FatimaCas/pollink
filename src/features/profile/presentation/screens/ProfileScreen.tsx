import { useNavigation } from "@react-navigation/native";
import React, { useEffect } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Button, IconButton, useTheme } from "react-native-paper";

import { EmptyState } from "@/src/core/components/EmptyState";
import { TabHeader } from "@/src/core/components/TabHeader";
import { AccountPanel } from "@/src/features/auth/presentation/components/AccountPanel";
import { TrustPill } from "@/src/features/trust/presentation/components/TrustPill";
import { spacing } from "@/src/theme/tokens";
import { CompleteProfileCard } from "../components/CompleteProfileCard";
import { ProfilePill } from "../components/ProfilePill";
import { ProfileProjects } from "../components/ProfileProjects";
import { ProfileView } from "../components/ProfileView";
import { useMyProfileViewModel } from "../viewmodels/useMyProfileViewModel";

// La pestaña Perfil (B2): tu perfil, la tarjeta «Completa tu perfil» si falta
// algo y tus proyectos. Sin cuenta (sin sesión o invitado) muestra el panel de
// `auth` para entrar o guardar la cuenta. La cabecera común va siempre arriba;
// Ajustes, a su derecha, solo con el perfil cargado.
export default function ProfileScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const vm = useMyProfileViewModel();
  const { reload } = vm;

  // Al volver de editar el perfil se vuelve a leer.
  useEffect(() => navigation.addListener("focus", reload), [navigation, reload]);

  const shell = (body: React.ReactNode, right?: React.ReactNode) => (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <TabHeader title="Perfil" right={right} />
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

  const settings = (
    <IconButton
      icon="cog-outline"
      onPress={() => navigation.navigate("Settings")}
      accessibilityLabel="Ajustes"
      style={styles.settings}
      testID={ProfileScreen.settingsKey}
    />
  );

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
            <TrustPill userId={vm.profile.userId} onPress={() => navigation.navigate("TrustIndicators", { userId: vm.profile!.userId })} testID={ProfileScreen.trustKey} />
          </>
        }
      >
        <ProfileProjects userId={vm.profile.userId} emptyText="Todavía no participas en ningún proyecto." onOpenProject={(projectId) => navigation.navigate("ProjectInfo", { projectId })} />
      </ProfileView>
    </ScrollView>,
    settings,
  );
}

ProfileScreen.loadingKey = "profile.loading";
ProfileScreen.retryKey = "profile.retry";
ProfileScreen.scrollKey = "profile.scroll";
ProfileScreen.settingsKey = "profile.settings";
ProfileScreen.completeKey = "profile.complete";
ProfileScreen.editKey = "profile.edit";
ProfileScreen.trustKey = "profile.trust";

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1 },
  content: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  // El ícono queda alineado con el margen de la pantalla, no con su caja táctil.
  settings: { marginRight: -spacing.sm },
});
