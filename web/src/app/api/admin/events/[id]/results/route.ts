import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { redirectTo } from "@/lib/redirect";
import { queryOne } from "@/lib/db";
import { settle } from "@/modules/rating/service";
import { record } from "@/modules/audit/service";

/**
 * 在**活动页**录入一场成绩（D-47）。
 *
 * 这是「把活动变成录入入口」的核心：
 *   * 赛制从活动带出，不接受表单传入 —— 消除「单打活动录成双打」；
 *   * 参与者来自本活动的签到名单（服务层会再核一遍报名记录）；
 *   * 每次渲染带一个一次性 nonce —— 重复提交会被幂等拦住。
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

  const event = await queryOne<{ format: "singles" | "doubles" }>(
    "SELECT format FROM events WHERE id = $1",
    [id],
  );
  if (!event) {
    return redirectTo(request, `/admin/events?error=${encodeURIComponent("活动不存在")}`);
  }

  const form = await request.formData();
  const sideA = form.getAll("sideA").map(String).filter(Boolean);
  const sideB = form.getAll("sideB").map(String).filter(Boolean);
  const winner = String(form.get("winner") ?? "");
  const rawA = String(form.get("scoreA") ?? "").trim();
  const rawB = String(form.get("scoreB") ?? "").trim();
  const nonce = String(form.get("nonce") ?? "").trim();
  const allowGuests = form.get("allowGuests") === "on";

  if (winner !== "a" && winner !== "b") {
    return redirectTo(request, `${back}?error=${encodeURIComponent("请选择胜方")}`);
  }

  // 空字符串 → undefined（「没填比分」），否则转成数字交给服务层校验
  const scoreA = rawA === "" ? undefined : Number(rawA);
  const scoreB = rawB === "" ? undefined : Number(rawB);
  if (
    (scoreA !== undefined && !Number.isFinite(scoreA)) ||
    (scoreB !== undefined && !Number.isFinite(scoreB))
  ) {
    return redirectTo(request, `${back}?error=${encodeURIComponent("比分必须是数字")}`);
  }

  const result = await settle(
    {
      eventId: id,
      format: event.format,
      sideA,
      sideB,
      winner,
      scoreA,
      scoreB,
      nonce: nonce || null,
      allowGuests,
    },
    user.id,
  );

  if (!result.ok) {
    return redirectTo(request, `${back}?error=${encodeURIComponent(result.error)}`);
  }

  await record(
    user,
    "rating.settle",
    `活动「${id}」录入一场比赛（${event.format === "doubles" ? "双打" : "单打"}，${winner.toUpperCase()} 方胜）`,
  );

  return redirectTo(request, `${back}?ok=${encodeURIComponent("成绩已录入，积分已结算")}`);
}
