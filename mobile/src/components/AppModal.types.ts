import type { ReactNode } from "react";

export type AppModalProps = {
  visible: boolean;
  onRequestClose: () => void;
  children: ReactNode;
  transparent?: boolean;
  animationType?: "none" | "slide" | "fade";
  statusBarTranslucent?: boolean;
  navigationBarTranslucent?: boolean;
};
