/** Colours picked in the app's neon days (projects, avatars) and the riso ink each one prints as. Stored values never change. */
const PRINT: Record<string, string> = {
  "3df2ff": "#62c3bb",
  c6ff3d: "#c6cd58",
  ff4fd8: "#ee86b7",
  ffb13d: "#f2b84a",
  "9b7bff": "#a892ea",
  ff6b4a: "#ee8666",
  "2bd99f": "#76bf97",
  f5f0e6: "#f0e4c8",
};

/** The flat ink a stored colour prints in. Dark text always reads on it. */
export const printOf = (c: string) => PRINT[c.replace("#", "").toLowerCase()] ?? (c.startsWith("#") ? c : `#${c}`);

/** A user-picked accent (project colour) as readable text: as-is on dark, deepened on light. */
export const inkOf = (c: string) => `color-mix(in oklab, ${printOf(c)} var(--ink-mix), #000)`;
