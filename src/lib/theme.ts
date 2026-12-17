/** A user-picked accent (project colour) as readable text: as-is on dark, deepened on light. */
export const inkOf = (c: string) => `color-mix(in oklab, ${c} var(--ink-mix), #000)`;
