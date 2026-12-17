// Android App Links: lets room tags (https links) open the store app instead of the browser.
// The upload key is listed here; add Google Play's app-signing key in ANDROID_CERT_SHA256 (comma-separated) once Play shows it.
const UPLOAD_KEY = "A5:07:21:25:8F:56:FD:02:23:3A:BC:DE:1A:FB:DB:8A:E6:D6:C7:B3:36:14:68:A4:41:3D:FF:A4:E9:A2:D6:29";

export function GET() {
  const extra = (process.env.ANDROID_CERT_SHA256 ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  return Response.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: "com.makeartisthousegreatagain.app", sha256_cert_fingerprints: [...new Set([UPLOAD_KEY, ...extra])] },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
