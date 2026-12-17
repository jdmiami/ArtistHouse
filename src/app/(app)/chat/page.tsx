import { requireMe, can } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { getChat } from "@/lib/chat";
import { ChatThread } from "@/components/ChatThread";

export default async function ChatPage() {
  const me = await requireMe();
  const [h, messages] = await Promise.all([getHouse(), getChat(null, 150)]);
  const people = h.active.map(({ id, name, handle, avatar_style, avatar_seed, avatar_bg }) => ({ id, name, handle, avatar_style, avatar_seed, avatar_bg }));
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3">
        <h1 className="text-2xl font-bold md:text-3xl">House chat</h1>
        <p className="text-xs text-muted md:text-sm">Everyone in the house. @name pings someone. Quest talk lives on each quest.</p>
      </div>
      <ChatThread questId={null} meId={me.id} people={people} initial={messages} canModerate={can(me, "people")} full />
    </div>
  );
}
