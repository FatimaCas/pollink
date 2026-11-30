import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Icon, IconButton, Text, TouchableRipple, useTheme } from "react-native-paper";

import { PersonAvatar } from "@/src/core/components/PersonAvatar";
import { Formatters } from "@/src/core/utils/formatters";
import { radius, spacing } from "@/src/theme/tokens";
import { MEMBER_ROLE_LABELS } from "../../domain/entities/MemberStay";
import { ProjectMember } from "../../domain/entities/ProjectMember";

type Props = {
  member: ProjectMember;
  name: string;
  career: string | null;
  photo: string | null;
  isMe: boolean;
  following: boolean;
  canRemove: boolean;
  onOpen: (userId: string) => void;
  onToggleFollow: (userId: string) => void;
  onRemove: (member: ProjectMember, name: string) => void;
};

// La tarjeta de un miembro: avatar, carrera, papel (el creador con corona),
// desde cuándo y, si no es uno mismo, «Seguir» y (para el creador) «Quitar».
export const MemberCard = React.memo(function MemberCard({
  member,
  name,
  career,
  photo,
  isMe,
  following,
  canRemove,
  onOpen,
  onToggleFollow,
  onRemove,
}: Props) {
  const theme = useTheme();
  const owner = member.role === "owner";
  const testID = `members.row.${member.userId}`;
  const roleText = owner ? theme.colors.onSecondary : theme.colors.onSurface;
  const muted = { color: theme.colors.onSurfaceVariant };

  return (
    <TouchableRipple
      onPress={() => onOpen(member.userId)}
      accessibilityRole="button"
      accessibilityLabel={name}
      borderless
      style={[styles.card, { backgroundColor: theme.colors.elevation.level1, borderColor: theme.colors.outlineVariant }]}
      testID={testID}
    >
      <View style={styles.cardContent}>
        <PersonAvatar name={name} photo={photo} size={48} />
        <View style={styles.identity}>
          <Text variant="titleMedium" style={styles.bold} numberOfLines={1} testID={`${testID}.name`}>
            {name}
          </Text>
          {career ? (
            <Text variant="bodySmall" style={muted} numberOfLines={1} testID={`${testID}.career`}>
              {career}
            </Text>
          ) : null}
          <View style={styles.metaRow}>
            <View style={[styles.role, { backgroundColor: owner ? theme.colors.secondary : theme.colors.surfaceVariant }]} testID={`${testID}.role`}>
              <Icon source={owner ? "crown-outline" : "account-outline"} size={12} color={roleText} />
              <Text variant="labelSmall" style={{ color: roleText }}>
                {MEMBER_ROLE_LABELS[member.role]}
              </Text>
            </View>
            {member.joinedAt ? (
              <Text variant="labelSmall" style={muted} testID={`${testID}.since`}>
                desde {Formatters.date(member.joinedAt)}
              </Text>
            ) : null}
          </View>
        </View>
        {isMe ? null : (
          <View style={styles.actions}>
            <Button
              mode={following ? "outlined" : "contained-tonal"}
              compact
              labelStyle={styles.followLabel}
              testID={`members.follow.${member.userId}`}
              onPress={() => onToggleFollow(member.userId)}
            >
              {following ? "Siguiendo" : "Seguir"}
            </Button>
            {canRemove ? (
              <IconButton
                icon="account-remove-outline"
                size={20}
                iconColor={theme.colors.error}
                style={styles.removeIcon}
                accessibilityLabel="Quitar del proyecto"
                testID={`members.remove.${member.userId}`}
                onPress={() => onRemove(member, name)}
              />
            ) : null}
          </View>
        )}
      </View>
    </TouchableRipple>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, overflow: "hidden" },
  cardContent: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  identity: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  role: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  actions: { alignItems: "center", gap: 2 },
  removeIcon: { margin: 0 },
  followLabel: { marginHorizontal: 10 },
});
