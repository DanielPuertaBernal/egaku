// Window events around an image export. Blocks that render only part of themselves on screen
// (a long table draws the rows in view) render everything while an export is copying the page.
export const EXPORT_START_EVENT = "egaku:export-start";
export const EXPORT_END_EVENT = "egaku:export-end";
