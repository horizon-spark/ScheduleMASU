// Геометрия web-витрины: на широких экранах приложение показывается
// в рамке телефона, на телефонных/узких — занимает весь viewport.
export const WEB_FRAME = {
  maxScreenWidth: 430,
  maxScreenHeight: 860,
  minScreenWidth: 320,
  bezel: 8,
  margin: 24,
  compactMaxWidth: 640,
  compactMaxHeight: 520,
  borderRadius: 40,
  screenBorderRadius: 32,
} as const;

export type WebFrameLayout = {
  /** true — рисуем рамку телефона; false — полноэкранный режим. */
  framed: boolean;
  /** Прямоугольник экрана (внутренней области без рамки) во viewport. */
  screen: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  /** Размеры внешней рамки устройства. */
  frame: {
    width: number;
    height: number;
    padding: number;
    borderRadius: number;
    screenBorderRadius: number;
  };
};

export const FULLSCREEN_FRAME_LAYOUT: WebFrameLayout = {
  framed: false,
  screen: { left: 0, top: 0, width: 0, height: 0 },
  frame: {
    width: 0,
    height: 0,
    padding: 0,
    borderRadius: 0,
    screenBorderRadius: 0,
  },
};

export function getWebFrameLayout(
  viewportWidth: number,
  viewportHeight: number,
): WebFrameLayout {
  const width = Math.max(0, viewportWidth);
  const height = Math.max(0, viewportHeight);

  const isCompact =
    width <= WEB_FRAME.compactMaxWidth || height <= WEB_FRAME.compactMaxHeight;

  if (isCompact) {
    return {
      framed: false,
      screen: { left: 0, top: 0, width, height },
      frame: {
        width,
        height,
        padding: 0,
        borderRadius: 0,
        screenBorderRadius: 0,
      },
    };
  }

  const bezel = WEB_FRAME.bezel;
  const margin = WEB_FRAME.margin;
  const maxScreenHeight = Math.max(0, height - 2 * (margin + bezel));
  const maxScreenWidth = Math.max(0, width - 2 * (margin + bezel));

  const screenHeight = Math.min(WEB_FRAME.maxScreenHeight, maxScreenHeight);
  // Держим пропорцию, близкую к телефону, но не уже 320 px, чтобы
  // на невысоких ноутбучных экранах интерфейс оставался читаемым.
  const proportionalWidth = Math.max(
    screenHeight * 0.5,
    WEB_FRAME.minScreenWidth,
  );
  const screenWidth = Math.min(
    WEB_FRAME.maxScreenWidth,
    maxScreenWidth,
    proportionalWidth,
  );

  const screenTop = Math.max(0, Math.round((height - screenHeight) / 2));
  const screenLeft = Math.max(0, Math.round((width - screenWidth) / 2));

  return {
    framed: true,
    screen: {
      left: screenLeft,
      top: screenTop,
      width: Math.round(screenWidth),
      height: Math.round(screenHeight),
    },
    frame: {
      width: Math.round(screenWidth) + bezel * 2,
      height: Math.round(screenHeight) + bezel * 2,
      padding: bezel,
      borderRadius: WEB_FRAME.borderRadius,
      screenBorderRadius: WEB_FRAME.screenBorderRadius,
    },
  };
}
