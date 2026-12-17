import { getMe } from "@/lib/session";
import { db } from "@/lib/db";

// Chat photos are private to the house: signed-in residents only.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getMe())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { data } = await db().from("chat_messages").select("photo_mime,photo_data").eq("id", id).maybeSingle();
  if (!data?.photo_data || !data.photo_mime) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(data.photo_data, "base64"), {
    headers: { "Content-Type": data.photo_mime, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
