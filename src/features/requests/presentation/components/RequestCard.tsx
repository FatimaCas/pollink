import React from "react";
import { StyleSheet, View } from "react-native";
import { Avatar, Icon, Text, TouchableRipple, useTheme } from "react-native-paper";

import { HexagonGauge } from "@/src/core/components/HexagonGauge";
import { initialsOf } from "@/src/core/utils/formatters";
import { academicInfo } from "@/src/features/profile/domain/entities/UserProfile";
import { radius, spacing } from "@/src/theme/tokens";
import { appliedWhen, isPending, JoinRequest } from "../../domain/entities/JoinRequest";
import { ApplicantSummary } from "../viewmodels/useJoinRequestsViewModel";
import { RequestStateBadge } from "./RequestStateBadge";

const MAX_SKILLS = 3;

// Una solicitud en la lista del creador: quién la hizo (nombre, carrera y unas
// cuantas habilidades), su índice de compromiso en una celda de panal, cuándo
// la envió y, si ya se resolvió, cómo. Toda la tarjeta abre su perfil.
export function RequestCard({
  request,
  name,
  summary,
  onPress,
  testID,
}: {
  request: JoinRequest;
  // `null` mientras llega su perfil.
  name: string | null;
  summary?: ApplicantSummary;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  const muted = { color: theme.colors.onSurfaceVariant };
  const profile = summary?.profile ?? null;
  const career = profile ? academicInfo(profile) : "";
  const skills = profile?.skills ?? [];
  const extraSkills = skills.length - MAX_SKILLS;
  const when = appliedWhen(request);

  return (
    <TouchableRipple
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name ? `Solicitud de ${name}` : "Solicitud"}
      borderless
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}
      testID={testID}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Avatar.Text
            size={48}
            label={name ? initialsOf(name) : "…"}
            color={theme.colors.onPrimary}
            style={{ backgroundColor: theme.colors.primary }}
          />
          <View style={styles.identity}>
            {name ? (
              <Text variant="titleMedium" style={styles.bold} numberOfLines={1} testID={`${testID}.name`}>
                {name}
              </Text>
            ) : (
              <View style={[styles.placeholder, { backgroundColor: theme.colors.surfaceVariant }]} testID={`${testID}.namePlaceholder`} />
            )}
            {career ? (
              <Text variant="bodySmall" style={muted} numberOfLines={2}>
                {career}
              </Text>
            ) : null}
          </View>
          <View style={styles.trust}>
            <HexagonGauge
              value={summary ? summary.commitment : null}
              size={44}
              textVariant="labelSmall"
              accessibilityLabel={`Confianza: ${summary?.commitment == null ? "sin datos" : `${summary.commitment} %`}`}
              testID={`${testID}.trust`}
            />
            <Text variant="labelSmall" style={muted}>
              Confianza
            </Text>
          </View>
        </View>

        {skills.length > 0 ? (
          <View style={styles.skills}>
            {skills.slice(0, MAX_SKILLS).map((skill) => (
              <View key={skill} style={[styles.skill, { borderColor: theme.colors.primary, backgroundColor: theme.colors.surface }]}>
                <Text variant="labelSmall">{skill}</Text>
              </View>
            ))}
            {extraSkills > 0 ? (
              <Text variant="labelSmall" style={[muted, styles.more]}>
                +{extraSkills}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.footer, { borderTopColor: theme.colors.outlineVariant }]}>
          {isPending(request) ? (
            <View style={styles.when}>
              <Icon source="clock-outline" size={14} color={theme.colors.onSurfaceVariant} />
              <Text variant="labelMedium" style={muted} testID={`${testID}.subtitle`}>
                {when ?? "Pendiente"}
              </Text>
            </View>
          ) : (
            <View style={styles.when}>
              <RequestStateBadge state={request.state} testID={`${testID}.state`} />
              {when ? (
                <Text variant="labelMedium" style={muted}>
                  {when}
                </Text>
              ) : null}
            </View>
          )}
          <View style={styles.cta}>
            <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
              Ver perfil
            </Text>
            <Icon source="chevron-right" size={18} color={theme.colors.onSurface} />
          </View>
        </View>
      </View>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  content: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  identity: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  placeholder: { height: 18, width: "60%", borderRadius: radius.sm },
  trust: { alignItems: "center", gap: 2 },
  skills: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  skill: { borderWidth: 1, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  more: { marginLeft: 2 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  when: { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexShrink: 1 },
  cta: { flexDirection: "row", alignItems: "center" },
});
