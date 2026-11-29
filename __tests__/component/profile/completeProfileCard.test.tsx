import { fireEvent, render, screen } from "@testing-library/react-native";
import React from "react";
import { PaperProvider } from "react-native-paper";

import { CompleteProfileCard } from "@/src/features/profile/presentation/components/CompleteProfileCard";

describe("CompleteProfileCard", () => {
  it("toda la tarjeta lleva a completar el perfil", () => {
    const onPress = jest.fn();
    render(
      <PaperProvider>
        <CompleteProfileCard onPress={onPress} />
      </PaperProvider>,
    );
    expect(screen.getByText("Completa tu perfil")).toBeTruthy();
    fireEvent.press(screen.getByTestId("completeProfileCard"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
