/** Насколько нужно сдвинуть палец, чтобы подсветка дня переключилась. */
export const SWIPE_HIGHLIGHT_THRESHOLD = 0.05;

type SwipeTargetParams = {
  /** День, с которого начался жест. */
  startPage: number;
  /** Позиция страницы из onPageScroll. */
  position: number;
  /** Смещение страницы из onPageScroll (0..1). */
  offset: number;
  /** Последний доступный индекс дня. */
  lastPage: number;
};

/**
 * Возвращает день, который нужно подсветить в панели во время свайпа.
 * В отличие от onPageSelected срабатывает уже в начале движения, а при
 * возврате пальца к исходной странице возвращает исходный день.
 */
export function getSwipeTargetPage({
  startPage,
  position,
  offset,
  lastPage,
}: SwipeTargetParams): number {
  const continuousPage = position + offset;
  const delta = continuousPage - startPage;

  let next = startPage;
  if (delta > SWIPE_HIGHLIGHT_THRESHOLD) next += 1;
  else if (delta < -SWIPE_HIGHLIGHT_THRESHOLD) next -= 1;

  return Math.max(0, Math.min(lastPage, next));
}
