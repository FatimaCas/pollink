import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { Button, Text, TouchableRipple, useTheme } from "react-native-paper";

import { useSnackbar } from "@/src/core/feedback/SnackbarProvider";
import { messageOf } from "@/src/core/utils/formatters";
import { pickImage } from "@/src/features/files/presentation/pickImage";
import { EmptyState } from "@/src/core/components/EmptyState";
import { useSession } from "@/src/features/auth/presentation/context/SessionContext";
import { spacing } from "@/src/theme/tokens";
import { PersonAvatar } from "@/src/core/components/PersonAvatar";
import { ProfileFormFields } from "../components/ProfileFormFields";
import { useEditProfileViewModel } from "../viewmodels/useEditProfileViewModel";

// Editar perfil (B2): carrera, institución, «Sobre mí» y habilidades, con el
// avatar y el nombre arriba, igual que en el perfil (Figma de Pollink). Al guardar vuelve a la pantalla anterior.
export default function EditProfileScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { displayName } = useSession();
  const vm = useEditProfileViewModel();
  const show = useSnackbar();

  if (vm.loading) return <ActivityIndicator style={styles.flex} testID={EditProfileScreen.loadingKey} />;

  if (vm.loadError) {
    return (
      <EmptyState
        icon="alert-circle-outline"
        title="No pudimos cargar tu perfil"
        message={vm.loadError}
        action={
          <Button mode="contained" onPress={vm.reload} testID={EditProfileScreen.retryKey}>
            Reintentar
          </Button>
        }
      />
    );
  }

  const choosePhoto = async () => {
    try {
      const picked = await pickImage("avatars", [1, 1]);
      if (picked) vm.setPhoto(picked);
    } catch (e) {
      show(`No se pudo abrir la galería. ${messageOf(e)}`, { error: true });
    }
  };

  const submit = async () => {
    if (await vm.save()) navigation.goBack();
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <TouchableRipple
            onPress={choosePhoto}
            disabled={vm.saving}
            borderless
            style={styles.avatar}
            accessibilityRole="button"
            accessibilityLabel={vm.photoUri || vm.shownPhoto ? "Cambiar foto" : "Elegir foto"}
            testID={EditProfileScreen.photoKey}
          >
            <PersonAvatar name={displayName} photo={vm.shownPhoto} localUri={vm.photoUri} />
          </TouchableRipple>
          <View style={styles.identity}>
            <Text variant="headlineSmall" style={styles.name} testID={EditProfileScreen.nameKey}>
              {displayName}
            </Text>
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Cuéntale al resto de la gente quién eres.
            </Text>
            <Button compact onPress={choosePhoto} disabled={vm.saving} style={styles.photoButton}>
              {vm.photoUri || vm.shownPhoto ? "Cambiar foto" : "Elegir foto"}
            </Button>
            {vm.photoUri || vm.shownPhoto ? (
              <Button compact onPress={vm.removePhoto} disabled={vm.saving} style={styles.photoButton} testID={`${EditProfileScreen.photoKey}.remove`}>
                Quitar foto
              </Button>
            ) : null}
          </View>
        </View>
        <ProfileFormFields vm={vm} idPrefix="editProfile" />
        <Button mode="contained" onPress={submit} loading={vm.saving} disabled={vm.saving} contentStyle={styles.cta} testID={EditProfileScreen.saveKey}>
          Guardar
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

EditProfileScreen.nameKey = "editProfile.name";
EditProfileScreen.loadingKey = "editProfile.loading";
EditProfileScreen.retryKey = "editProfile.retry";
EditProfileScreen.programKey = "editProfile.program";
EditProfileScreen.institutionKey = "editProfile.institution";
EditProfileScreen.bioKey = "editProfile.bio";
EditProfileScreen.skillsKey = "editProfile.skills";
EditProfileScreen.errorKey = "editProfile.error";
EditProfileScreen.saveKey = "editProfile.save";
EditProfileScreen.photoKey = "editProfile.photo";

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.gutter, gap: spacing.lg },
  hero: { flexDirection: "row", alignItems: "center", gap: spacing.lg, marginBottom: spacing.md },
  identity: { flex: 1, gap: spacing.xs },
  name: { fontWeight: "700" },
  avatar: { borderRadius: 48 },
  photoButton: { alignSelf: "flex-start" },
  cta: { height: 48 },
});
