import { StackActions, useNavigation } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from "react-native";
import { Button, HelperText, Text, TextInput } from "react-native-paper";

import { BrandHeader } from "@/src/core/components/BrandHeader";
import { closeAuthFlow, loginIsBelow } from "@/src/navigation/authFlow";
import { goToOnboarding } from "@/src/navigation/navigationRef";
import { spacing } from "@/src/theme/tokens";
import { useAuthForm, useSession } from "../context/SessionContext";

// Crear una cuenta con nombre, correo y contraseña.
export default function RegisterScreen() {
  const navigation = useNavigation();
  const session = useSession();
  const authForm = useAuthForm();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmation: "" });
  const set = (field: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [field]: value }));
  const { clearError } = authForm;

  useEffect(() => {
    clearError();
  }, [clearError]);

  const submit = async () => {
    // Se cierra el flujo de auth (solo Register, o Register sobre Login según
    // desde dónde se abrió). Después, los primeros datos del perfil (se pueden
    // omitir).
    if (await session.register(form)) {
      closeAuthFlow(navigation);
      goToOnboarding();
    }
  };

  // Si se llegó desde Login, basta con volver; si se llegó directo (desde el
  // diálogo de «necesitas una cuenta»), volver dejaría el flujo sin Login.
  const haveAccount = () => {
    if (loginIsBelow(navigation.getState()?.routes)) navigation.goBack();
    else navigation.dispatch(StackActions.replace("Login"));
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <BrandHeader />
        <Text variant="headlineSmall" style={styles.center}>
          Crea tu cuenta
        </Text>
        <TextInput testID={RegisterScreen.nameFieldKey} mode="outlined" label="Nombre" autoCapitalize="words" value={form.name} onChangeText={set("name")} />
        <TextInput testID={RegisterScreen.emailFieldKey} mode="outlined" label="Correo" autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={set("email")} />
        <TextInput testID={RegisterScreen.passwordFieldKey} mode="outlined" label="Contraseña" secureTextEntry value={form.password} onChangeText={set("password")} />
        <TextInput
          testID={RegisterScreen.confirmationFieldKey}
          mode="outlined"
          label="Repite la contraseña"
          secureTextEntry
          value={form.confirmation}
          onChangeText={set("confirmation")}
          onSubmitEditing={submit}
        />
        {authForm.error ? (
          <HelperText type="error" testID={RegisterScreen.errorKey}>
            {authForm.error}
          </HelperText>
        ) : null}
        <Button testID={RegisterScreen.submitButtonKey} mode="contained" onPress={submit} loading={authForm.busy} disabled={authForm.busy} contentStyle={styles.cta}>
          Crear cuenta
        </Button>
        <Button testID={RegisterScreen.haveAccountButtonKey} onPress={haveAccount}>
          Ya tengo cuenta
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

RegisterScreen.nameFieldKey = "register.name";
RegisterScreen.emailFieldKey = "register.email";
RegisterScreen.passwordFieldKey = "register.password";
RegisterScreen.confirmationFieldKey = "register.confirmation";
RegisterScreen.submitButtonKey = "register.submit";
RegisterScreen.errorKey = "register.error";
RegisterScreen.haveAccountButtonKey = "register.haveAccount";

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: spacing.xl, gap: spacing.md },
  center: { textAlign: "center" },
  cta: { height: 48 },
});
