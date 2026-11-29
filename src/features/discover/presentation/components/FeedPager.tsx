import React, { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, LayoutChangeEvent, StyleSheet, View, ViewToken } from "react-native";

import { spacing } from "@/src/theme/tokens";

// Qué parte del alto visible ocupa cada página: el resto deja asomar la
// tarjeta anterior y la siguiente, como el `PageView(viewportFraction: 0.92)`
// de Imker.
export const PAGE_FRACTION = 0.92;

// Una página se da por vista cuando se ve más de esta parte de ella.
const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

// El feed de Descubrir como páginas verticales: una tarjeta por página, cada
// deslizamiento avanza o retrocede una sola y la página queda centrada. Avisa
// qué página se está viendo (`onPageShown`) para pedir la siguiente tanda a
// tiempo.
export function FeedPager<T>({
  data,
  keyExtractor,
  renderPage,
  onPageShown,
  refreshing,
  onRefresh,
  listRef,
  testID,
}: {
  data: T[];
  keyExtractor: (item: T) => string;
  renderPage: (item: T) => React.ReactElement;
  onPageShown: (index: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
  listRef?: React.Ref<FlatList<T>>;
  testID?: string;
}) {
  // El alto visible se conoce al medir; hasta entonces las páginas no tienen alto.
  const [height, setHeight] = useState(0);
  const pageHeight = Math.round(height * PAGE_FRACTION);
  // Lo que sobra arriba y abajo para que la primera y la última queden centradas.
  const peek = Math.round((height - pageHeight) / 2);

  const onLayout = useCallback((e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height), []);

  // FlatList exige que `onViewableItemsChanged` no cambie entre renders: se
  // llama siempre a la versión más nueva a través de una ref.
  const shown = useRef(onPageShown);
  useEffect(() => {
    shown.current = onPageShown;
  });
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const indexes = viewableItems.map((v) => v.index).filter((i): i is number => i != null);
    if (indexes.length > 0) shown.current(Math.max(...indexes));
  }, []);

  return (
    <View style={styles.root} onLayout={onLayout} testID={testID ? `${testID}.viewport` : undefined}>
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={({ item }) => <View style={[styles.page, { height: pageHeight }]}>{renderPage(item)}</View>}
        contentContainerStyle={{ paddingVertical: peek }}
        snapToInterval={pageHeight > 0 ? pageHeight : undefined}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY}
        refreshing={refreshing}
        onRefresh={onRefresh}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { paddingHorizontal: spacing.gutter, paddingVertical: spacing.xs },
});
