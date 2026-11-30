import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { act, render } from "@testing-library/react-native";
import React from "react";

import { useRefreshOnFocus } from "@/src/core/hooks/useRefreshOnFocus";

const Stack = createStackNavigator();
let nav: { navigate: (name: string) => void };

function setup(reload: () => void) {
  const A = ({ navigation }: { navigation: typeof nav }) => {
    nav = navigation;
    useRefreshOnFocus(reload);
    return null;
  };
  const B = () => null;
  render(
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="A" component={A as never} />
        <Stack.Screen name="B" component={B} />
      </Stack.Navigator>
    </NavigationContainer>,
  );
}

describe("useRefreshOnFocus", () => {
  test("no recarga al montar (el view model ya cargó)", () => {
    const reload = jest.fn();
    setup(reload);
    expect(reload).not.toHaveBeenCalled();
  });

  test("recarga cada vez que la pantalla recupera el foco", async () => {
    const reload = jest.fn();
    setup(reload);
    await act(async () => nav.navigate("B"));
    expect(reload).not.toHaveBeenCalled(); // perder el foco no recarga
    await act(async () => (nav as never as { goBack: () => void }).goBack());
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
