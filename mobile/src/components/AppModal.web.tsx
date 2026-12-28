import { useEffect } from "react";
import { createPortal } from "react-dom";
import { StyleSheet, View } from "react-native";
import { useModalHost } from "../context/ModalHostContext";
import type { AppModalProps } from "./AppModal.types";

/**
 * Web-замена RN Modal: стандартный портал RN Web растягивается на весь
 * viewport, поэтому рендерим оверлей в ModalHost внутри оболочки приложения.
 * В режиме рамки телефона модалка совпадает с экраном устройства и
 * обрезается по его скруглённым углам, а не растягивается на весь браузер.
 */
export function AppModal({
  visible,
  onRequestClose,
  children,
}: AppModalProps) {
  const modalHost = useModalHost();

  useEffect(() => {
    if (!visible) return;

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onRequestClose();
      }
    };

    document.addEventListener("keyup", onKeyUp, false);
    return () => document.removeEventListener("keyup", onKeyUp, false);
  }, [visible, onRequestClose]);

  if (!visible || !modalHost) return null;

  return createPortal(
    <View
      style={styles.modal}
      role="dialog"
      aria-modal
      accessibilityViewIsModal
    >
      {children}
    </View>,
    modalHost,
  );
}

const styles = StyleSheet.create({
  modal: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
