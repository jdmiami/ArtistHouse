// Pixel-house app icon, rendered by ImageResponse (inline styles only).
export function Glyph({ px }: { px: number }) {
  // A pixel house: roof, body, door. Lime on ink with a pink spark.
  const u = px / 16;
  const cells: [number, number, string][] = [];
  const roof = [[7, 3], [6, 4], [7, 4], [8, 4], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6]];
  roof.forEach(([x, y]) => cells.push([x, y, "#c6ff3d"]));
  for (let y = 7; y <= 11; y++) for (let x = 5; x <= 10; x++) {
    const door = x >= 7 && x <= 8 && y >= 9;
    cells.push([x, y, door ? "#0b0a12" : "#c6ff3d"]);
  }
  cells.push([11, 2, "#ff4fd8"], [12, 3, "#ff4fd8"], [10, 3, "#ff4fd8"], [11, 4, "#ff4fd8"]);
  return (
    <div style={{ width: px, height: px, background: "#0b0a12", display: "flex", position: "relative" }}>
      {cells.map(([x, y, c], i) => (
        <div key={i} style={{ position: "absolute", left: x * u, top: (y + 1) * u, width: u, height: u, background: c }} />
      ))}
    </div>
  );
}
