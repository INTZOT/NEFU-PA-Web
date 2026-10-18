import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { getById, EVENT_STATUS_LABEL } from "@/modules/event/service";
import { listRoster } from "@/modules/event/attendance";
import { listEventMatches } from "@/modules/rating/service";
import { EventResults } from "@/components/EventResults";
import { Notice } from "@/components/Notice";

const STATUS_LABEL: Record<string, string> = {
  registered: "已报名",
  waitlisted: "候补",
  absent: "缺席",
  cancelled: "已取消",
};

function formatTime(value: string): string {
  return new Date(value).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function EventAdminDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canEnterAdmin(user)) redirect("/me");

  const { id } = await params;
  const { ok, error } = await searchParams;

  const event = await getById(id);
  if (!event) notFound();

  const [roster, matches] = await Promise.all([listRoster(id), listEventMatches(id)]);
  const registered = roster.filter((r) => r.status === "registered" || r.status === "absent");
  const waitlisted = roster.filter((r) => r.status === "waitlisted");
  const checkedIn = roster.filter((r) => r.checkedInAt).length;

  // 可参与结算的人 = 已报名且未缺席。
  //
  // 刻意**不要求先签到**：签到是现场核对手段，不该成为录成绩的前置条件。
  // 缺席（absent）要排除 —— 人没来，不该出现在比赛里。
  const players = roster
    .filter((r) => r.status === "registered")
    .map((r) => ({ userId: r.userId, name: r.name }));

  // 状态流转按钮：只显示当前状态允许的目标（与 service 的 STATUS_TRANSITIONS 对应）。
  const transitions: { status: "open" | "closed" | "finished"; label: string }[] = [];
  if (event.status === "draft") transitions.push({ status: "open", label: "发布（开放报名）" });
  if (event.status === "open") {
    transitions.push({ status: "closed", label: "关闭报名" });
    transitions.push({ status: "finished", label: "结束活动" });
  }
  if (event.status === "closed") {
    transitions.push({ status: "open", label: "重新开放报名" });
    transitions.push({ status: "finished", label: "结束活动" });
  }
  if (event.status === "finished") transitions.push({ status: "closed", label: "撤回结束" });

  return (
    <div className="space-y-5">
      <Link href="/admin/events" className="text-sm text-ink-muted hover:text-ink">
        ← 活动管理
      </Link>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-display font-bold">{event.title}</h1>
          {event.status === "finished" ? null : (
            <Link
              href={`/admin/events/${id}/edit`}
              className="rounded border border-line-strong px-3 py-1.5 text-sm text-ink-muted hover:text-ink"
            >
              修改
            </Link>
          )}
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          {event.format === "doubles" ? "双打" : "单打"}
          {event.mode === "round_robin" ? " · 循环赛" : ""} · {formatTime(event.startAt)}
          {event.location ? ` · ${event.location}` : ""}
          <span className="ml-2 rounded bg-surface-muted px-2 py-0.5 text-xs text-ink-muted">
            {EVENT_STATUS_LABEL[event.status] ?? event.status}
          </span>
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          名额 {event.occupied}/{event.capacity}{" "}
          {event.capacityUnit === "teams" ? "队" : "人"}
          {event.waitlistCount > 0 ? ` · 候补 ${event.waitlistCount}` : ""}
          {` · 已签到 ${checkedIn}`}
        </p>
      </div>

      <Notice ok={ok} error={error} />

      {/* 状态流转（D-47）：此前活动一旦创建就永远停在「报名中」，不能关闭也不能结束 */}
      {transitions.length > 0 ? (
        <section className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface shadow-card p-3">
          <span className="text-sm text-ink-muted">活动状态：</span>
          {transitions.map((t) => (
            <form key={t.status} action={`/api/admin/events/${id}/status`} method="post">
              <input type="hidden" name="status" value={t.status} />
              <button
                type="submit"
                className={
                  t.status === "finished"
                    ? "rounded bg-brand px-3 py-1.5 text-sm text-white"
                    : "rounded border border-line-strong px-3 py-1.5 text-sm text-ink-muted hover:text-ink"
                }
              >
                {t.label}
              </button>
            </form>
          ))}
        </section>
      ) : null}

      <section className="space-y-2">
        <h2 className="font-semibold">报名名单</h2>
        <p className="text-xs text-ink-muted">
          签到由管理员在现场勾选（D-20）。活动结束后可点「标记缺席」，
          把报名但没到的人记为缺席 —— 无积分后果，但会影响其后续候补优先级（D-28）。
        </p>

        {registered.length === 0 ? (
          <p className="rounded-card border border-line bg-surface shadow-card p-4 text-sm text-ink-muted">
            还没有人报名。
          </p>
        ) : (
          <ul className="space-y-2">
            {registered.map((r) => (
              <li
                key={r.userId}
                className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface shadow-card p-3"
              >
                <div className="flex-1">
                  <span className="font-medium">{r.name}</span>
                  {r.partnerName ? (
                    <span className="ml-2 text-sm text-ink-muted">搭档：{r.partnerName}</span>
                  ) : null}
                  <span
                    className={
                      r.status === "absent"
                        ? "ml-2 rounded bg-danger-soft px-2 py-0.5 text-xs text-danger"
                        : "ml-2 rounded bg-surface-muted px-2 py-0.5 text-xs text-ink-muted"
                    }
                  >
                    {STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>

                {r.checkedInAt ? (
                  <form action={`/api/admin/events/${id}/checkin`} method="post">
                    <input type="hidden" name="userId" value={r.userId} />
                    <input type="hidden" name="action" value="undo" />
                    <button type="submit" className="text-sm text-ink-muted hover:text-ink">
                      已签到 · 撤销
                    </button>
                  </form>
                ) : (
                  <form action={`/api/admin/events/${id}/checkin`} method="post">
                    <input type="hidden" name="userId" value={r.userId} />
                    <button
                      type="submit"
                      className="rounded bg-brand px-3 py-1.5 text-sm text-white"
                    >
                      签到
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {registered.length > 0 ? (
          <form action={`/api/admin/events/${id}/mark-absent`} method="post" className="pt-2">
            <button
              type="submit"
              className="rounded border border-line-strong px-3 py-1.5 text-sm text-ink-muted hover:text-ink"
            >
              活动结束：把未签到者标记为缺席
            </button>
          </form>
        ) : null}
      </section>

      <EventResults event={event} players={players} matches={matches} />

      {waitlisted.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">候补队列</h2>
          <p className="text-xs text-ink-muted">
            有人取消时按此顺序自动递补（D-28）。缺席过的人排在同条件下的后面。
          </p>
          <ol className="space-y-1 rounded-card border border-line bg-surface shadow-card p-3 text-sm">
            {waitlisted.map((r, i) => (
              <li key={r.userId}>
                {i + 1}. {r.name}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
