import React, { useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";

import { EmptyState } from "@/src/core/components/EmptyState";
import { SavedProjectsView } from "@/src/features/discover/presentation/components/SavedProjectsView";
import { InvitationsView } from "@/src/features/invitations/presentation/components/InvitationsView";
import { radius, spacing } from "@/src/theme/tokens";
import { Project } from "../../domain/entities/Project";
import { MyProjectCard } from "./MyProjectCard";

export type OtherSection = "saved" | "pending" | "active" | "invitations";

// «Otros proyectos» (la `other_projects_page` de Imker): todo lo que no creó
// la persona, en cuatro secciones —Guardados (A), Pendientes (sus
// postulaciones sin respuesta), Activos (donde colabora hoy) e Invitaciones
// (C6)—. Un invitado solo tiene Guardados; el resto pide cuenta.
export function OtherProjectsView({
  needsAccount,
  joined,
  applied,
  invitationCount,
  onOpenProject,
  onOpenDetail,
  onExplore,
  onSignIn,
  refreshing,
  onRefresh,
  initialSection = "active",
}: {
  needsAccount: boolean;
  joined: Project[];
  applied: Project[];
  invitationCount: number;
  // Abre la ficha de un proyecto donde colabora / el detalle público de otro.
  onOpenProject: (project: Project) => void;
  onOpenDetail: (project: Project) => void;
  onExplore: () => void;
  onSignIn: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  initialSection?: OtherSection;
}) {
  const theme = useTheme();
  const [section, setSection] = useState<OtherSection>(initialSection);
  const count = (n: number) => (n > 0 ? ` (${n})` : "");
  const options: { value: OtherSection; label: string }[] = [
    { value: "saved", label: "Guardados" },
    { value: "pending", label: `Pendientes${count(applied.length)}` },
    { value: "active", label: `Activos${count(joined.length)}` },
    { value: "invitations", label: `Invitaciones${count(invitationCount)}` },
  ];

  const body = () => {
    if (section === "saved") return <SavedProjectsView />;
    if (needsAccount) {
      return (
        <EmptyState
          icon="account-lock-outline"
          title="Necesitas una cuenta"
          message="Con una cuenta ves a qué te postulaste, dónde colaboras y quién te invitó. Tus guardados sí están disponibles."
          action={
            <Button mode="contained" onPress={onSignIn} testID={OtherProjectsView.signInKey}>
              Entrar o crear cuenta
            </Button>
          }
        />
      );
    }
    if (section === "invitations") return <InvitationsView onAnswered={onRefresh} />;
    const pending = section === "pending";
    return (
      <FlatList
        data={pending ? applied : joined}
        keyExtractor={(project) => project.id}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          pending ? (
            <EmptyState
              icon="timer-sand"
              title="No tienes postulaciones pendientes"
              message="Postúlate a un proyecto y aquí verás que espera respuesta del creador."
              action={
                <Button mode="contained" onPress={onExplore} testID={OtherProjectsView.exploreKey}>
                  Explorar proyectos
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon="account-group-outline"
              title="Aún no colaboras en ningún proyecto"
              message="Cuando acepten tu solicitud o aceptes una invitación, el proyecto aparecerá aquí."
              action={
                <Button mode="contained" onPress={onExplore} testID={OtherProjectsView.exploreKey}>
                  Explorar proyectos
                </Button>
              }
            />
          )
        }
        renderItem={({ item }) =>
          pending ? (
            <MyProjectCard project={item} note="Pendiente" onPress={() => onOpenDetail(item)} />
          ) : (
            <MyProjectCard project={item} note="Colaborando" onPress={() => onOpenProject(item)} />
          )
        }
      />
    );
  };

  return (
    <View style={styles.root}>
      {/* Los chips de sección, como los de Explorar: borde amarillo y relleno
          amarillo el elegido. */}
      <View testID={OtherProjectsView.sectionsKey}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {options.map(({ value, label }) => {
            const active = value === section;
            return (
              <Pressable
                key={value}
                onPress={() => setSection(value)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                testID={`${OtherProjectsView.sectionsKey}.${value}`}
                style={[styles.chip, { borderColor: theme.colors.primary }, active && { backgroundColor: theme.colors.primary }]}
              >
                <Text variant="labelLarge" style={{ color: active ? theme.colors.onPrimary : theme.colors.onSurface }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      {body()}
    </View>
  );
}

OtherProjectsView.sectionsKey = "otherProjects.sections";
OtherProjectsView.signInKey = "otherProjects.signIn";
OtherProjectsView.exploreKey = "projects.explore";

const styles = StyleSheet.create({
  root: { flex: 1 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingBottom: spacing.md },
  chip: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.lg, paddingVertical: 6 },
  list: { flexGrow: 1, paddingTop: spacing.xs, paddingBottom: spacing.xl },
});
