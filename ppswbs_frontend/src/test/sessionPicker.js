/** Test helpers for the schedule grid of TicketSessionPicker (one `[data-picker]` grid per choice step). */

export const pickerGrid = name => document.querySelector(`[data-picker="${name}"]`);

const slots = grid => Array.from(grid.querySelectorAll('button[data-key]'));

/** The first session of the grid that can be picked. */
export const openSlot = grid => slots(grid).find(button => !button.disabled);

/** The first session of the grid that cannot be picked (full). */
export const closedSlot = grid => slots(grid).find(button => button.disabled);

/** The button of one session reference. */
export const slotOf = (grid, reference) => slots(grid).find(button => button.getAttribute('data-key') === reference);

/** Accessible names of every session in the grid, in grid order. */
export const slotLabels = grid => slots(grid).map(button => button.getAttribute('aria-label'));
