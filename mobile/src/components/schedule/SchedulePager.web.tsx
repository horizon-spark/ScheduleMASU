import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

export type SchedulePagerHandle = {
  setPage: (index: number) => void;
};

type Props = {
  initialPage: number;
  onPageSelected: (position: number) => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Web-замена react-native-pager-view: пакет поддерживает только
 * Android/iOS, поэтому в браузере показываем активный день без свайпа.
 * Переключение по табам и программный setPage работают так же.
 */
export const SchedulePager = forwardRef<SchedulePagerHandle, Props>(
  function SchedulePager(
    { initialPage, onPageSelected, style, children },
    ref,
  ) {
    const pages = Array.isArray(children) ? children : [children];
    const [active, setActive] = useState(initialPage);
    const activeRef = useRef(active);
    activeRef.current = active;

    useImperativeHandle(
      ref,
      () => ({
        setPage: (index: number) => {
          const next = Math.max(0, Math.min(index, pages.length - 1));
          if (next === activeRef.current) return;
          activeRef.current = next;
          setActive(next);
          onPageSelected(next);
        },
      }),
      [onPageSelected, pages.length],
    );

    return (
      <View style={[styles.container, style]}>{pages[active] ?? null}</View>
    );
  },
);

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden" },
});
