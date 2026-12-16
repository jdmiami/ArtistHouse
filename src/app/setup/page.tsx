export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { AuthShell } from "@/components/AuthShell";
import { SetupForm } from "./SetupForm";

export default async function SetupPage() {
  if (await getSettings()) redirect("/login");
  return (
    <AuthShell title="Found your house" subtitle="You'll be the first admin. Takes 30 seconds.">
      <SetupForm />
    </AuthShell>
  );
}
