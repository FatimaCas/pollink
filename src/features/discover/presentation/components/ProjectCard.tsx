import { Image } from "expo-image";
import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Chip, IconButton, Text, TouchableRipple, useTheme } from "react-native-paper";

import { RemoteImage } from "@/src/features/files/presentation/components/RemoteImage";
import { radius, spacing } from "@/src/theme/tokens";
import { DiscoverProject } from "../../domain/entities/DiscoverProject";

// Cuántas habilidades caben como chips; el resto se resume en «+N».
const MAX_SKILLS = 4;

// La tarjeta de un proyecto en Descubrir, con la misma información que la de
// Imker: carreras, imagen con el marcador de guardar, título, descripción y
// habilidades requeridas (solo los chips, sin rótulo). No lleva «Leer más»: tocar la tarjeta abre el proyecto.
//
// La imagen va en 4:3 (igual que el recorte al elegirla) y el texto va debajo; si
// la tarjeta es más alta que su contenido, sobra espacio abajo. Quien la monta
// le fija la altura (una página del feed o un `style` con `height`).
export function ProjectCard({
  project,
  saved,
  onPress,
  onToggleSaved,
  style,
  testID = `projectCard.${project.id}`,
}: {
  project: DiscoverProject;
  saved: boolean;
  onPress: () => void;
  onToggleSaved: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const theme = useTheme();
  const ink = { color: theme.colors.onPrimaryContainer };
  const extraSkills = project.skills.length - MAX_SKILLS;
  return (
    <TouchableRipple
      onPress={onPress}
      style={[styles.card, { backgroundColor: theme.colors.primaryContainer }, style]}
      borderless
      accessibilityRole="button"
      accessibilityLabel={project.title}
      testID={testID}
    >
      <View style={styles.content}>
        <View style={[styles.image, { backgroundColor: theme.colors.surface }]}>
          {project.imageUrl ? (
            <RemoteImage fileRef={project.imageUrl} style={StyleSheet.absoluteFill} />
          ) : (
            // Sin imagen, la mascota sobre blanco: se distingue del fondo de la
            // tarjeta sin competir con el texto.
            <View style={styles.placeholder}>
              <Image source={require("../../../../../assets/images/pollink-logo.svg")} style={styles.mascot} contentFit="contain" />
            </View>
          )}
          <IconButton
            icon={saved ? "bookmark" : "bookmark-outline"}
            size={22}
            iconColor={theme.colors.onSurface}
            containerColor={theme.colors.surface}
            onPress={onToggleSaved}
            style={styles.bookmark}
            accessibilityLabel={saved ? "Quitar de guardados" : "Guardar proyecto"}
            testID={`${testID}.save`}
          />
        </View>

        <View style={styles.text}>
          {project.jobs.length > 0 ? (
            <Text variant="labelMedium" numberOfLines={1} style={[styles.jobs, styles.soft, ink]} testID={`${testID}.jobs`}>
              {project.jobs.join(" · ")}
            </Text>
          ) : null}
          <Text variant="titleLarge" numberOfLines={2} style={ink} testID={`${testID}.title`}>
            {project.title}
          </Text>
          <Text variant="bodyMedium" numberOfLines={4} style={[styles.softer, ink]} testID={`${testID}.description`}>
            {project.description}
          </Text>
          {project.skills.length > 0 ? (
            <View style={styles.chips} testID={`${testID}.skills`}>
                {project.skills.slice(0, MAX_SKILLS).map((skill) => (
                  <Chip key={skill} compact style={{ backgroundColor: theme.colors.surface }}>
                    {skill}
                  </Chip>
                ))}
                {extraSkills > 0 ? (
                  <Chip compact style={{ backgroundColor: theme.colors.surface }}>
                    {`+${extraSkills}`}
                  </Chip>
                ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md * 2, overflow: "hidden" },
  content: { flex: 1, padding: spacing.md, gap: spacing.md },
  image: { aspectRatio: 4 / 3, borderRadius: radius.md + spacing.xs, overflow: "hidden" },
  placeholder: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  mascot: { width: 88, height: 88 },
  bookmark: { position: "absolute", top: 0, right: 0, margin: spacing.sm },
  text: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  jobs: { textTransform: "uppercase", letterSpacing: 0.8 },
  // El gris del tema no se lee sobre amarillo: el texto secundario es el mismo
  // negro con menos opacidad.
  soft: { opacity: 0.7 },
  softer: { opacity: 0.85 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.xs },
});
