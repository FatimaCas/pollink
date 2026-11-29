import { useNavigation } from "@react-navigation/native";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import { IconButton, Text, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/src/theme/tokens";

// La cabecera de las pestañas (Descubrir, Explorar, Proyectos, Perfil): en una
// fila, el nombre de la pestaña a la izquierda, la abeja de Pollink centrada y
// Ajustes a la derecha (sin cuenta, Ajustes ofrece entrar). Pone ella misma el
// margen de la barra de estado: la pestaña no lleva la barra de navegación.
export function TabHeader({ title, testID = TabHeader.key }: { title: string; testID?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  return (
    <View style={[styles.root, { paddingTop: insets.top, backgroundColor: theme.colors.background }]} testID={testID}>
      <View style={styles.row}>
        {/* El logo va en una capa propia a todo lo ancho, así queda en el centro
            de la pantalla sea cual sea el largo del nombre o de la acción. */}
        <View style={styles.center} pointerEvents="none">
          <Image
            source={require("../../../assets/images/pollink-logo.svg")}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Pollink"
            testID={`${testID}.logo`}
          />
        </View>
        <Text variant="titleLarge" numberOfLines={1} style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.right}>
          <IconButton
            icon="cog-outline"
            onPress={() => navigation.navigate("Settings")}
            accessibilityLabel="Ajustes"
            style={styles.settings}
            testID={TabHeader.settingsKey}
          />
        </View>
      </View>
    </View>
  );
}

TabHeader.key = "tabHeader";
TabHeader.settingsKey = "tabHeader.settings";

const LOGO_WIDTH = 51;
const ROW_HEIGHT = 56;

const styles = StyleSheet.create({
  root: { paddingHorizontal: spacing.gutter },
  row: { height: ROW_HEIGHT, flexDirection: "row", alignItems: "center" },
  center: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  logo: { width: LOGO_WIDTH, height: 40 },
  // El nombre no se mete debajo del logo: ocupa hasta la mitad menos medio logo.
  title: { maxWidth: "50%", paddingRight: LOGO_WIDTH / 2 + spacing.sm },
  right: { flex: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center" },
  // El ícono queda alineado con el margen de la pantalla, no con su caja táctil.
  settings: { marginRight: -spacing.sm },
});
