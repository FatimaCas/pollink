import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import React, { useState } from "react";
import { Modal } from "react-native";
import { PaperProvider } from "react-native-paper";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BottomSheet } from "@/src/core/components/BottomSheet";
import { SelectField } from "@/src/core/components/SelectField";
import { safeAreaMetrics } from "../support/renderScreen";

function SheetWithSelect() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <BottomSheet visible onDismiss={() => {}}>
      <SelectField
        testID="sheet.select"
        label="Carrera"
        value={value}
        options={[
          { value: "a", label: "Opción A" },
          { value: "b", label: "Opción B" },
        ]}
        onSelect={setValue}
      />
    </BottomSheet>
  );
}

// La hoja es un `Modal` (otra ventana nativa). Un `Menu` de Paper abierto desde
// ella tiene que pintarse dentro, no en la raíz de la app, donde quedaría detrás.
test("un menú abierto dentro de la hoja se pinta dentro de ella y se puede elegir", async () => {
  render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <PaperProvider>
        <SheetWithSelect />
      </PaperProvider>
    </SafeAreaProvider>,
  );
  fireEvent.press(screen.getByTestId("sheet.select"));
  await within(screen.UNSAFE_getByType(Modal)).findByTestId("sheet.select.b");
  // El portal vuelve a montar el menú: se busca de nuevo justo antes de tocarlo.
  await waitFor(() => fireEvent.press(within(screen.UNSAFE_getByType(Modal)).getByTestId("sheet.select.b")));
  expect(await screen.findByDisplayValue("Opción B")).toBeTruthy();
});
