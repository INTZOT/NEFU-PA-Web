import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { redirectTo } from "@/lib/redirect";
import { deleteEvent } from "@/modules/event/service";
import { record } from "@/modules/audit/service";

/** 删除活动（D-47）：只允许草稿且无人报名。 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return redirectTo(request, "/login");
  if (!canEnterAdmin(user)) return redirectTo(request, "/me");

  const { id } = await params;
  const result = await deleteEvent(id);
  if (!result.ok) {
    return redirectTo(request, `/admin/events/${id}?error=${encodeURIComponent(result.error)}`);
  }

  await record(user, "event.delete", id);
  return redirectTo(request, `/admin/events?ok=${encodeURIComponent("活动已删除")}`);
}
