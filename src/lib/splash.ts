// iOS home-screen launch images. iOS only shows one if its pixel size matches the device exactly,
// so each current iPhone and iPad gets its own (portrait; iPads also landscape). Rendered once at build.
type Device = [cssW: number, cssH: number, dpr: number, tablet?: boolean];
const DEVICES: Device[] = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  [402, 874, 3], // 16 Pro, 17 Pro, 17
  [420, 912, 3], // Air
  [430, 932, 3], // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16, 16e-class
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [390, 844, 3], // 12, 13, 14, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [414, 736, 3], // 6/7/8 Plus
  [375, 667, 2], // SE 2nd/3rd gen, 6/7/8
  [320, 568, 2], // SE 1st gen
  [1032, 1376, 2, true], // iPad Pro 13" (M4)
  [1024, 1366, 2, true], // iPad Pro 12.9", iPad Air 13"
  [834, 1210, 2, true], // iPad Pro 11" (M4)
  [834, 1194, 2, true], // iPad Pro 11"
  [820, 1180, 2, true], // iPad Air, iPad 10th gen
  [834, 1112, 2, true], // iPad Air 3, Pro 10.5"
  [810, 1080, 2, true], // iPad 7th–9th gen
  [768, 1024, 2, true], // iPad mini 5, older iPads
  [744, 1133, 2, true], // iPad mini 6/7
];

export type Splash = { url: string; media: string; w: number; h: number };

export const SPLASHES: Splash[] = DEVICES.flatMap(([w, h, dpr, tablet]) => {
  const base = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr})`;
  const portrait = { url: `/splash/${w * dpr}x${h * dpr}`, media: `${base} and (orientation: portrait)`, w: w * dpr, h: h * dpr };
  if (!tablet) return [portrait];
  return [portrait, { url: `/splash/${h * dpr}x${w * dpr}`, media: `${base} and (orientation: landscape)`, w: h * dpr, h: w * dpr }];
});

export const splashSize = (size: string) => SPLASHES.find((s) => `${s.w}x${s.h}` === size);
