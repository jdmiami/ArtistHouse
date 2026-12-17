import { ImageResponse } from "next/og";
import { Glyph } from "@/lib/glyph";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<Glyph px={512} />, size);
}
