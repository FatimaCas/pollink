import React, { useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, HelperText, Portal, Text, useTheme } from "react-native-paper";

import { messageOf } from "@/src/core/utils/formatters";

// Lo que se pide confirmar. `run` hace la acción y responde `null` si salió
// bien o el mensaje de por qué no; `after` corre solo si salió bien.
export type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  // Texto del botón que cierra sin hacer nada; por defecto «Cancelar».
  cancelLabel?: string;
  // Acciones que no se deshacen (quitar, salir): el botón va en rojo.
  destructive?: boolean;
  run: () => Promise<string | null>;
  after?: () => void;
};

// Una confirmación con el `Dialog` de Paper. Sustituye a `Alert.alert`, que en
// la web no hace nada. Mientras corre la acción el botón espera; si falla, el
// motivo se queda en el diálogo para reintentar o cancelar.
export function ConfirmDialog({
  request,
  onClose,
  testID = "confirmDialog",
}: {
  // `null` lo cierra.
  request: ConfirmRequest | null;
  onClose: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Lo último pedido, para que los textos no desaparezcan mientras se cierra.
  const [shown, setShown] = useState<ConfirmRequest | null>(request);
  const [previous, setPrevious] = useState<ConfirmRequest | null>(request);

  // Cada pedido nuevo empieza limpio (se ajusta al pintar, sin efecto).
  if (request !== previous) {
    setPrevious(request);
    setBusy(false);
    setError(null);
    if (request) setShown(request);
  }

  const confirm = async () => {
    if (!request) return;
    setBusy(true);
    setError(null);
    let failure: string | null;
    try {
      failure = await request.run();
    } catch (e) {
      failure = messageOf(e);
    }
    setBusy(false);
    if (failure) {
      setError(failure);
      return;
    }
    onClose();
    request.after?.();
  };

  return (
    <Portal>
      <Dialog visible={request !== null} onDismiss={busy ? undefined : onClose} testID={testID}>
        <Dialog.Title>{shown?.title}</Dialog.Title>
        <Dialog.Content style={styles.content}>
          <Text variant="bodyMedium">{shown?.message}</Text>
          {error ? (
            <HelperText type="error" style={styles.error} testID={`${testID}.error`}>
              {error}
            </HelperText>
          ) : null}
        </Dialog.Content>
        <Dialog.Actions>
          <Button textColor={theme.colors.onSurface} onPress={onClose} disabled={busy} testID={`${testID}.cancel`}>
            {shown?.cancelLabel ?? "Cancelar"}
          </Button>
          <Button
            mode="contained"
            buttonColor={shown?.destructive ? theme.colors.error : undefined}
            textColor={shown?.destructive ? theme.colors.onError : undefined}
            onPress={confirm}
            loading={busy}
            disabled={busy}
            testID={`${testID}.confirm`}
          >
            {error ? "Reintentar" : shown?.confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: { gap: 4 },
  error: { paddingHorizontal: 0 },
});
