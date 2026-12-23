/**
 * The selection after Tab (or Shift+Tab) on the canvas: the next element in drawing order,
 * or null once past either end so Tab can leave the canvas.
 */
export function stepSelection(order: string[], selection: string[], backwards: boolean): string[] | null {
  if (order.length === 0) return null;
  const at = selection.length === 0 ? -1 : order.indexOf(selection[selection.length - 1]);
  if (selection.length === 0 || at === -1) return [backwards ? order[order.length - 1] : order[0]];
  const next = at + (backwards ? -1 : 1);
  return next < 0 || next >= order.length ? null : [order[next]];
}
