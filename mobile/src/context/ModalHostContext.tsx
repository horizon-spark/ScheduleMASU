import { createContext, useContext } from "react";

/**
 * DOM-контейнер внутри web-оболочки приложения, куда портируются модалки.
 * Благодаря этому они не выходят за рамку телефона и перекрывают tab bar.
 */
export const ModalHostContext = createContext<HTMLElement | null>(null);

export function useModalHost(): HTMLElement | null {
  return useContext(ModalHostContext);
}
