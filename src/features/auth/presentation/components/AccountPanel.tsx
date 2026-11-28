import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { Avatar, Button, Card, Text } from "react-native-paper";

import { initialsOf } from "@/src/core/utils/formatters";
import { EmptyState } from "@/src/core/components/EmptyState";
import { useSession } from "../context/SessionContext";

// La cuenta de quien está dentro: entrar, guardar la cuenta de invitado y
// cerrar sesión. La pestaña Perfil (feature `profile`) la muestra mientras se
// construye; después se puede mover a Ajustes, como en Imker. Guardar la
// cuenta se hace en su propia pantalla (`UpgradeAccount`).
export function AccountPanel() {
  const navigation = useNavigation();
  const session = useSession();
  const user = session.user;

  if (!user) {
    return (
      <EmptyState
        icon="account-outline"
        title="No has entrado"
        message="Entra o crea una cuenta para continuar."
        action={
          <Button mode="contained" onPress={() => navigation.navigate("Login")}>
            Entrar
          </Button>
        }
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Avatar.Text size={80} label={initialsOf(user.name)} style={styles.center} />
      <Text variant="titleLarge" style={styles.centerText}>
        {session.guestName ?? user.name}
      </Text>
      {/* La dirección de un invitado es inventada: en su lugar va lo único cierto. */}
      <Text variant="bodyMedium" style={styles.centerText}>
        {session.isGuest ? "Estás como invitado" : user.email}
      </Text>

      {session.isGuest ? (
        <Card mode="outlined" style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <Text variant="titleMedium">Guarda tu cuenta</Text>
            <Text variant="bodySmall">
              Sin correo ni contraseña, lo que haces vive solo en este teléfono.
            </Text>
            <Button
              mode="contained"
              icon="content-save-outline"
              onPress={() => navigation.navigate("UpgradeAccount")}
              contentStyle={styles.cta}
              testID={AccountPanel.saveAccountKey}
            >
              Guardar mi cuenta
            </Button>
          </Card.Content>
        </Card>
      ) : null}

      {/* A un invitado no se le ofrece cerrar sesión: no tiene con qué volver. */}
      {!session.isGuest ? (
        <Button mode="outlined" icon="logout" onPress={session.logout} contentStyle={styles.cta}>
          Cerrar sesión
        </Button>
      ) : null}
    </ScrollView>
  );
}

AccountPanel.saveAccountKey = "accountPanel.saveAccount";

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  center: { alignSelf: "center", marginBottom: 4 },
  centerText: { textAlign: "center" },
  card: { marginTop: 12 },
  cardContent: { gap: 8 },
  cta: { height: 48 },
});
