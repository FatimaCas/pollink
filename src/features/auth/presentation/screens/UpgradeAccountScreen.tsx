import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StackActions, useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Dialog, HelperText, Portal, Text, TextInput, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandHeader } from "@/src/core/components/BrandHeader";
import { radius, spacing } from "@/src/theme/tokens";
import { useAuthForm, useSession } from "../context/SessionContext";

// Lo que se conserva al guardar la cuenta: Roble muta el usuario invitado y
// mantiene su id, así que nada de lo hecho se pierde.
const KEPT = [
  { icon: "bookmark-outline", text: "Conservas tus proyectos guardados" },
  { icon: "comment-outline", text: "Conservas lo que comentaste en las tareas" },
  { icon: "cellphone-lock", text: "Podrás entrar desde otro teléfono" },
] as const;

// Guardar la cuenta de invitado (la `upgrade_account_page` de Imker): nombre,
// correo y contraseña para que lo hecho como invitado no se pierda. No es
// registrarse: la sesión ya existe y se conserva. Los datos del perfil
// (carrera, habilidades) son del onboarding, al que se pasa después.
export default function UpgradeAccountScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const session = useSession();
  const authForm = useAuthForm();
  const { clearError } = authForm;
  const [form, setForm] = useState({ name: session.guestName ?? "", email: "", password: "", confirmation: "" });
  const [emailTaken, setEmailTaken] = useState(false);
  const set = (field: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  useEffect(() => {
    clearError();
  }, [clearError]);

  // Quien ya tiene cuenta no tiene nada que guardar.
  const alreadySaved = session.hasAccount;

  const submit = async () => {
    if (await session.upgrade(form)) {
      // Ya tiene cuenta: los primeros datos del perfil (se pueden omitir).
      navigation.dispatch(StackActions.replace("Onboarding"));
      return;
    }
    // Roble no fusiona cuentas: si el correo ya existe, se dice y se ofrece entrar.
    if (session.lastFailureCode() === "ANON_UPGRADE_EMAIL_TAKEN") setEmailTaken(true);
  };

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: theme.colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHeader />
        <View style={styles.heading}>
          <Text variant="headlineSmall" style={styles.bold}>
            Guarda tu cuenta
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Estás como invitado: lo que haces vive solo en este teléfono. Con un correo y una contraseña lo conservas.
          </Text>
        </View>

        <View style={[styles.kept, { backgroundColor: theme.colors.primaryContainer }]} testID={UpgradeAccountScreen.keptKey}>
          <Text variant="titleSmall" style={styles.bold}>
            Al guardarla
          </Text>
          {KEPT.map((item) => (
            <View key={item.text} style={styles.keptRow}>
              <MaterialCommunityIcons name={item.icon} size={18} color={theme.colors.onSurface} />
              <Text variant="bodyMedium">{item.text}</Text>
            </View>
          ))}
        </View>

        {alreadySaved ? (
          <Text variant="bodyLarge" testID={UpgradeAccountScreen.doneKey}>
            Tu cuenta ya está guardada.
          </Text>
        ) : (
          <>
            <TextInput
              mode="outlined"
              label="Tu nombre"
              autoCapitalize="words"
              value={form.name}
              onChangeText={set("name")}
              disabled={authForm.busy}
              testID={UpgradeAccountScreen.nameKey}
            />
            <TextInput
              mode="outlined"
              label="Correo"
              autoCapitalize="none"
              keyboardType="email-address"
              value={form.email}
              onChangeText={set("email")}
              disabled={authForm.busy}
              testID={UpgradeAccountScreen.emailKey}
            />
            <TextInput
              mode="outlined"
              label="Contraseña"
              secureTextEntry
              value={form.password}
              onChangeText={set("password")}
              disabled={authForm.busy}
              testID={UpgradeAccountScreen.passwordKey}
            />
            <TextInput
              mode="outlined"
              label="Repite la contraseña"
              secureTextEntry
              value={form.confirmation}
              onChangeText={set("confirmation")}
              onSubmitEditing={submit}
              disabled={authForm.busy}
              testID={UpgradeAccountScreen.confirmationKey}
            />
            {authForm.error && !emailTaken ? (
              <HelperText type="error" padding="none" testID={UpgradeAccountScreen.errorKey}>
                {authForm.error}
              </HelperText>
            ) : null}
            <Button
              mode="contained"
              icon="content-save-outline"
              onPress={submit}
              loading={authForm.busy}
              disabled={authForm.busy}
              contentStyle={styles.cta}
              testID={UpgradeAccountScreen.submitKey}
            >
              Guardar mi cuenta
            </Button>
          </>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={emailTaken} onDismiss={() => setEmailTaken(false)} testID={UpgradeAccountScreen.emailTakenKey}>
          <Dialog.Title>Ese correo ya tiene cuenta</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Puedes entrar con ella, pero lo que hiciste como invitado se queda en esta sesión: no se pasa a la otra cuenta.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button textColor={theme.colors.onSurface} onPress={() => setEmailTaken(false)}>
              Usar otro correo
            </Button>
            <Button
              onPress={() => {
                setEmailTaken(false);
                navigation.navigate("Login");
              }}
            >
              Entrar con esa cuenta
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </KeyboardAvoidingView>
  );
}

UpgradeAccountScreen.keptKey = "upgradeAccount.kept";
UpgradeAccountScreen.doneKey = "upgradeAccount.done";
UpgradeAccountScreen.nameKey = "upgradeAccount.name";
UpgradeAccountScreen.emailKey = "upgradeAccount.email";
UpgradeAccountScreen.passwordKey = "upgradeAccount.password";
UpgradeAccountScreen.confirmationKey = "upgradeAccount.confirmation";
UpgradeAccountScreen.errorKey = "upgradeAccount.error";
UpgradeAccountScreen.submitKey = "upgradeAccount.submit";
UpgradeAccountScreen.emailTakenKey = "upgradeAccount.emailTaken";

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.xl, paddingTop: spacing.sm, gap: spacing.md },
  heading: { gap: spacing.xs },
  bold: { fontWeight: "700" },
  kept: { borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  keptRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cta: { height: 48 },
});
