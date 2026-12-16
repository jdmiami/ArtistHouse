import { redirect } from "next/navigation";
import { requireMe } from "@/lib/session";

export default async function Me() {
  const me = await requireMe();
  redirect(`/residents/${me.handle}`);
}
