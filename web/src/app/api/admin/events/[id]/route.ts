import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { redirectTo } from "@/lib/redirect";
import { updateEvent, parseEventInput } from "@/modules/event/service";
import { record } from "@/modules/audit/service";

/**
 * 编辑活动（D-47）。
 *
 * 此前仓库里**根本没有 UPDATE events** —— 活动发布后连地点写错都改不了。
 *
 * 复用 parseEventInput 做校验，但只取它验证过的时间/名额等字段；
 * 状态与赛制走各自的路径（状态有流转按钮、赛制不可改）。
 */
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
  const parsed = parseEventInput({
    title: String(form.get("title") ?? ""),
    description: String(form.get("description") ?? ""),
    startAt: String(form.get("startAt") ?? ""),
    location: String(form.get("location") ?? ""),
    format: String(form.get("format") ?? "singles"),
    capacity: String(form.get("capacity") ?? ""),
    registrationDeadline: String(form.get("registrationDeadline") ?? ""),
    status: "open",
    mode: String(form.get("mode") ?? "single"),
  });

  if (!parsed.ok) {
    return redirectTo(request, `${back}?error=${encodeURIComponent(parsed.error)}`);
  }

  const result = await updateEvent(id, {
    title: parsed.value.title,
    description: parsed.value.description,
    startAt: parsed.value.startAt,
    location: parsed.value.location,
    capacity: parsed.value.capacity,
    registrationDeadline: parsed.value.registrationDeadline,
  });
  if (!result.ok) {
    return redirectTo(request, `${back}?error=${encodeURIComponent(result.error)}`);
  }

  await record(user, "event.update", parsed.value.title);
  return redirectTo(request, `${back}?ok=${encodeURIComponent("活动已更新")}`);
}
