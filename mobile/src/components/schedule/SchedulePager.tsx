import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";
import type { StyleProp, ViewStyle } from "react-native";
import PagerView from "react-native-pager-view";

export type SchedulePagerHandle = {
  setPage: (index: number) => void;
};

type Props = {
  initialPage: number;
  onPageSelected: (position: number) => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Нативный pager по дням (свайпы на Android/iOS). */
export const SchedulePager = forwardRef<SchedulePagerHandle, Props>(
  function SchedulePager(
    { initialPage, onPageSelected, style, children },
    ref,
  ) {
    const pagerRef = useRef<PagerView>(null);

    useImperativeHandle(
      ref,
      () => ({
        setPage: (index: number) => {
          pagerRef.current?.setPage(index);
        },
      }),
      [],
    );

    return (
      <PagerView
        ref={pagerRef}
        style={style}
        initialPage={initialPage}
        onPageSelected={(event) =>
          onPageSelected(event.nativeEvent.position)
        }
      >
        {children}
      </PagerView>
    );
  },
);
