import React, { useId } from "react";
import { StyleSheet, View } from "react-native";
import { Text, useTheme } from "react-native-paper";
import Svg, { ClipPath, Defs, G, Polygon, Rect } from "react-native-svg";

type TextVariant = React.ComponentProps<typeof Text>["variant"];

// Una celda de panal que se llena de miel desde abajo según `value` (0–100).
// `null` es «sin datos»: la celda queda vacía, con el borde punteado, y en el
// centro va «—». El número del centro se dibuja dos veces: arriba con el color
// del texto normal y, recortado a la parte llena, con `onPrimary`, para que se
// lea igual sobre la miel que sobre el fondo.
export function HexagonGauge({
  value,
  size,
  textVariant = "titleMedium",
  accessibilityLabel,
  testID,
}: {
  value: number | null;
  // Ancho de la celda; el alto sale de la forma del hexágono.
  size: number;
  textVariant?: TextVariant;
  accessibilityLabel?: string;
  // Lo lleva el texto del valor, para leerlo en las pruebas.
  testID?: string;
}) {
  const theme = useTheme();
  const clipId = `hex${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const stroke = Math.max(2, Math.round(size * 0.04));
  const inset = stroke / 2;
  // Hexágono con punta arriba: ancho = R·√3, alto = 2R.
  const r = (size - 2 * inset) / Math.sqrt(3);
  const height = 2 * r + 2 * inset;
  const cx = size / 2;
  const cy = height / 2;
  const points = [-90, -30, 30, 90, 150, 210]
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `${cx + r * Math.cos(rad)},${cy + r * Math.sin(rad)}`;
    })
    .join(" ");

  const fraction = value === null ? 0 : Math.min(1, Math.max(0, value / 100));
  const fillTop = inset + 2 * r * (1 - fraction);
  const label = value === null ? "—" : `${value}%`;
  const textStyle = [styles.value, { color: theme.colors.onSurface }];

  return (
    <View
      style={{ width: size, height }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={value === null ? undefined : { min: 0, max: 100, now: value }}
    >
      <Svg width={size} height={height}>
        <Defs>
          <ClipPath id={clipId}>
            <Polygon points={points} />
          </ClipPath>
        </Defs>
        <Polygon points={points} fill={theme.colors.elevation.level3} />
        {fraction > 0 ? (
          <G clipPath={`url(#${clipId})`}>
            <Rect x={0} y={fillTop} width={size} height={height - fillTop} fill={theme.colors.primary} />
          </G>
        ) : null}
        <Polygon
          points={points}
          fill="none"
          stroke={value === null ? theme.colors.outline : theme.colors.primary}
          strokeWidth={stroke}
          strokeLinejoin="round"
          strokeDasharray={value === null ? `${stroke * 2} ${stroke * 2}` : undefined}
        />
      </Svg>

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.center}>
          <Text variant={textVariant} style={textStyle} testID={testID}>
            {label}
          </Text>
        </View>
      </View>

      {fraction > 0 ? (
        <View
          style={[styles.filled, { height: height - fillTop }]}
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <View style={[styles.center, styles.anchored, { height }]}>
            <Text variant={textVariant} style={[styles.value, { color: theme.colors.onPrimary }]}>
              {label}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  // La copia del número se ancla abajo para quedar alineada con la de arriba.
  anchored: { position: "absolute", left: 0, right: 0, bottom: 0, flex: 0 },
  filled: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  value: { fontWeight: "700" },
});
