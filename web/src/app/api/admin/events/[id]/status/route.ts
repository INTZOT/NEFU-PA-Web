import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { redirectTo } from "@/lib/redirect";
import { setEventStatus, EVENT_STATUS_LABEL, type EventStatus } from "@/modules/event/service";
import { record } from "@/modules/audit/service";

/**
 * 活动状态流转（D-47）：关闭报名 / 重新开放 / 结束活动 / 撤回结束。
 *
 * 合法迁移由 service 层的 STATUS_TRANSITIONS 决定 —— 接口只负责转发，
 * 不在这里重复一份规则（两处规则必然漂移）。
 */
const VALID: EventStatus[] = ["draft", "open", "closed", "finished"];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return redirectTo(request, "/login");
  if (!canEnterAdmin(user)) return redirectTo(request, "/me");

  const { id } = await params;
  const back = `/admin/events/${id}`;

  const form = await request.formData();
  const next = String(form.get("status") ?? "") as EventStatus;
  if (!VALID.includes(next)) {
    return redirectTo(request, `${back}?error=${encodeURIComponent("状态值不合法")}`);
  }

  const result = await setEventStatus(id, next);
  if (!result.ok) {
    return redirectTo(request, `${back}?error=${encodeURIComponent(result.error)}`);
  }

  await record(user, "event.status", `活动状态改为「${EVENT_STATUS_LABEL[next]}」`);
  return redirectTo(
    request,
    `${back}?ok=${encodeURIComponent(`已切换为「${EVENT_STATUS_LABEL[next]}」`)}`,
  );
}
