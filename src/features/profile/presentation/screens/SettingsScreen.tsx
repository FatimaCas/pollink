import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Dialog, List, Portal, Text, useTheme } from "react-native-paper";

import { AccountPanel } from "@/src/features/auth/presentation/components/AccountPanel";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { radius, spacing } from "@/src/theme/tokens";

// Ajustes (como en Imker): «Detalles» con el correo de la cuenta y «Ajustes»
// con editar el perfil y cerrar sesión (pide confirmación). Quien no tiene
// cuenta (sin sesión o invitado) ve el panel de `auth` para entrar o guardarla.
export default function SettingsScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const session = useSession();
  const [confirming, setConfirming] = useState(false);

  if (!session.user || !session.hasAccount) return <AccountPanel />;

  const logout = async () => {
    setConfirming(false);
    // Si no se pudo cerrar, la sesión sigue y se queda en Ajustes.
    if (await session.logout()) navigation.goBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant="titleSmall" style={styles.section}>
        Detalles
      </Text>
      <View style={[styles.group, { backgroundColor: theme.colors.surfaceVariant }]}>
        <List.Item
          title="Correo electrónico"
          description={session.user.email}
          left={(p) => <List.Icon {...p} icon="email-outline" />}
          testID={SettingsScreen.emailKey}
        />
      </View>

      <Text variant="titleSmall" style={styles.section}>
        Ajustes
      </Text>
      <View style={[styles.group, { backgroundColor: theme.colors.surfaceVariant }]}>
        <List.Item
          title="Editar perfil"
          left={(p) => <List.Icon {...p} icon="account-edit-outline" />}
          right={(p) => <List.Icon {...p} icon="chevron-right" />}
          onPress={() => navigation.navigate("EditProfile")}
          testID={SettingsScreen.editKey}
        />
        <List.Item
          title="Cerrar sesión"
          titleStyle={{ color: theme.colors.error }}
          left={(p) => <List.Icon {...p} icon="logout" color={theme.colors.error} />}
          onPress={() => setConfirming(true)}
          testID={SettingsScreen.logoutKey}
        />
      </View>

      <Portal>
        <Dialog visible={confirming} onDismiss={() => setConfirming(false)}>
          <Dialog.Title>Cerrar sesión</Dialog.Title>
          <Dialog.Content>
            <Text>¿Seguro que quieres cerrar sesión?</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirming(false)} testID={SettingsScreen.cancelKey}>
              Cancelar
            </Button>
            <Button onPress={logout} testID={SettingsScreen.confirmKey}>
              Cerrar sesión
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

SettingsScreen.emailKey = "settings.email";
SettingsScreen.editKey = "settings.edit";
SettingsScreen.logoutKey = "settings.logout";
SettingsScreen.cancelKey = "settings.cancel";
SettingsScreen.confirmKey = "settings.confirmLogout";

const styles = StyleSheet.create({
  content: { padding: spacing.gutter, gap: spacing.sm },
  section: { marginTop: spacing.lg, marginBottom: spacing.xs, fontWeight: "700" },
  group: { borderRadius: radius.md, overflow: "hidden" },
});
