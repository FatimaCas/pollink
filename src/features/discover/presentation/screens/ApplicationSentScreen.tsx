import { Image } from "expo-image";
import { StackActions, useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Surface, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { RootStackParamList } from "@/src/navigation/types";
import { radius, spacing } from "@/src/theme/tokens";
import { useApplicationSentViewModel } from "../viewmodels/useApplicationSentViewModel";

const NEXT_STEPS = [
  "El equipo revisará tu perfil",
  "Recibirás una notificación",
  "Podrás ver el estado en «Mis solicitudes»",
];

// «¡Solicitud enviada!» (Figma): la mascota, el nombre del proyecto y lo que
// sigue, con salida a «Ver proyecto» o «Ir al inicio» al pie de la pantalla.
export default function ApplicationSentScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, "ApplicationSent">>();
  const vm = useApplicationSentViewModel(params.projectId);

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={[styles.container, { paddingBottom: spacing.lg + insets.bottom }]}
    >
      <View style={styles.top}>
        <Image source={require("../../../../../assets/images/pollink-logo.svg")} style={styles.mascot} contentFit="contain" accessibilityLabel="Pollink" />
        <Text variant="headlineMedium" style={styles.center} testID="applicationSent.title">
          ¡Solicitud enviada!
        </Text>
        <Text variant="bodyLarge" style={[styles.center, { color: theme.colors.onSurfaceVariant }]} testID="applicationSent.message">
          {`Tu solicitud para unirte al proyecto ${vm.title ?? "el proyecto"} ha sido enviada.`}
        </Text>
        <Surface elevation={0} style={[styles.next, { backgroundColor: theme.colors.primaryContainer }]}>
          <Text variant="titleMedium" style={{ color: theme.colors.onPrimaryContainer }}>
            ¿Qué sigue?
          </Text>
          {NEXT_STEPS.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={[styles.bullet, { backgroundColor: theme.colors.secondary }]}>
                <Text variant="labelSmall" style={{ color: theme.colors.onSecondary }}>
                  {i + 1}
                </Text>
              </View>
              <Text variant="bodyMedium" style={[styles.stepText, { color: theme.colors.onPrimaryContainer }]}>
                {step}
              </Text>
            </View>
          ))}
        </Surface>
      </View>
      <View style={styles.actions}>
        <Button
          mode="contained"
          contentStyle={styles.cta}
          onPress={() => navigation.dispatch(StackActions.replace("ProjectDetail", { projectId: params.projectId }))}
          testID={ApplicationSentScreen.viewProjectKey}
        >
          Ver proyecto
        </Button>
        <Button
          mode="text"
          textColor={theme.colors.onSurface}
          contentStyle={styles.cta}
          onPress={() => navigation.navigate("Tabs", { screen: "Discover" })}
          testID={ApplicationSentScreen.homeKey}
        >
          Ir al inicio
        </Button>
      </View>
    </ScrollView>
  );
}

ApplicationSentScreen.viewProjectKey = "applicationSent.viewProject";
ApplicationSentScreen.homeKey = "applicationSent.home";

const styles = StyleSheet.create({
  // Contenido arriba y botones al pie; con poco alto, todo se desplaza junto.
  container: { flexGrow: 1, justifyContent: "space-between", padding: spacing.gutter, gap: spacing.xl },
  top: { gap: spacing.md },
  mascot: { height: 128, marginTop: spacing.xl, marginBottom: spacing.sm },
  center: { textAlign: "center" },
  next: { borderRadius: radius.md * 2, padding: spacing.lg, gap: spacing.md, marginTop: spacing.md },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  bullet: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  stepText: { flex: 1 },
  actions: { gap: spacing.xs },
  cta: { height: 48 },
});
