import { Modal } from "react-native";
import type { AppModalProps } from "./AppModal.types";

/** Нативная обёртка RN Modal; web-версия лежит в AppModal.web.tsx. */
export function AppModal({ children, ...props }: AppModalProps) {
  return <Modal {...props}>{children}</Modal>;
}
