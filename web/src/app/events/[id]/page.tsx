import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import {
  getById,
  isRegistrationOpen,
  canCancel,
  CANCEL_HOURS_BEFORE,
  EVENT_STATUS_LABEL,
} from "@/modules/event/service";
import { getPartner } from "@/modules/event/pairing";
import { listEventMatches } from "@/modules/rating/service";
import { queryOne } from "@/lib/db";
import { Notice } from "@/components/Notice";
import { MemberLink } from "@/components/MemberLink";

function formatTime(value: string): string {
  return new Date(value).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;

  const event = await getById(id);
  // 草稿不公开
  if (!event || event.status === "draft") notFound();

  const user = await getCurrentUser();

  // 我在这场比赛里的报名状态
  const mine = user
    ? await queryOne<{ status: string }>(
        "SELECT status FROM event_registrations WHERE event_id = $1 AND user_id = $2",
        [id, user.id],
      )
    : null;

  const open = isRegistrationOpen(event);
  const cancellable = canCancel(event);
  const myStatus = mine?.status ?? null;

  // 双打：我已确认的搭档（D-20 双向确认）
  const partner =
    user && event.format === "doubles" ? await getPartner(id, user.id) : null;

  // 已结算的比赛结果（D-47）。
  //
  // 之前成员在这个页面上只能看到「报名」相关信息，看不到任何比赛结果 ——
  // 于是积分涨了也不知道为什么。让结果可见是让积分可解释的前提。
  const matches = await listEventMatches(id);

  return (
    <div className="space-y-5">
      <Link href="/events" className="text-sm text-ink-muted hover:text-ink">
        ← 社团活动
      </Link>

      <Notice ok={ok} error={error} />

      <article className="rounded-card border border-line bg-surface shadow-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-surface-muted px-2 py-0.5 text-xs text-ink-muted">
            {event.format === "doubles" ? "双打" : "单打"}
            {event.mode === "round_robin" ? " · 循环赛" : ""}
          </span>
          <span className="rounded bg-surface-muted px-2 py-0.5 text-xs text-ink-muted">
            {EVENT_STATUS_LABEL[event.status] ?? event.status}
          </span>
        </div>

        <h1 className="mt-2 text-display font-bold">{event.title}</h1>

        <dl className="mt-3 grid gap-y-2 text-sm sm:grid-cols-2">
          <dt className="text-ink-muted">开始时间</dt>
          <dd>{formatTime(event.startAt)}</dd>
          {event.location ? (
            <>
              <dt className="text-ink-muted">地点</dt>
              <dd>{event.location}</dd>
            </>
          ) : null}
          <dt className="text-ink-muted">名额</dt>
          <dd>
            {event.capacity} {event.capacityUnit === "teams" ? "队" : "人"}
            {event.remaining > 0 ? `（还剩 ${event.remaining}）` : "（已满）"}
            {event.waitlistCount > 0 ? ` · 候补 ${event.waitlistCount} 人` : ""}
          </dd>
          {event.registrationDeadline ? (
            <>
              <dt className="text-ink-muted">报名截止</dt>
              <dd>{formatTime(event.registrationDeadline)}</dd>
            </>
          ) : null}
        </dl>

        {event.description ? (
          <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap text-ink">
            {event.description}
          </p>
        ) : null}
      </article>

      {matches.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">比赛结果</h2>
          <ul className="space-y-1 rounded-card border border-line bg-surface shadow-card p-3 text-sm">
            {matches.map((m, i) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2">
                <span className="w-6 shrink-0 text-xs text-ink-subtle">{i + 1}.</span>
                <span className={m.winner === "a" ? "font-semibold" : ""}>
                  {m.sideA.map((p) => p.name).join(" / ")}
                </span>
                <span className="text-ink-subtle">
                  {m.scoreA !== null && m.scoreB !== null
                    ? `${m.scoreA} : ${m.scoreB}`
                    : "胜"}
                </span>
                <span className={m.winner === "b" ? "font-semibold" : ""}>
                  {m.sideB.map((p) => p.name).join(" / ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-card border border-line bg-surface shadow-card p-4">
        {!user ? (
          <p className="text-sm text-ink-muted">
            报名需要登录。
            <Link href="/login" className="ml-1 text-brand hover:underline">
              去登录 →
            </Link>
          </p>
        ) : myStatus === "registered" ? (
          <div className="space-y-2">
            <p className="text-sm text-ok">你已经报名成功。</p>

            {event.format === "doubles" ? (
              partner ? (
                <p className="text-sm text-ink">
                  搭档：
                  <MemberLink userId={partner.partnerId} name={partner.partnerName} className="font-medium" />
                  <span className="ml-2 text-xs text-ink-muted">（已确认，你俩合占一个名额）</span>
                </p>
              ) : (
                <div className="rounded border border-line bg-canvas p-3">
                  <p className="text-sm text-ink">还没有搭档。</p>
                  <form
                    action={`/api/events/${event.id}/partner`}
                    method="post"
                    className="mt-2 flex flex-wrap items-center gap-2"
                  >
                    <input
                      name="partnerIdent"
                      required
                      placeholder="搭档的 QQ 号或学号"
                      className="rounded border border-line-strong px-3 py-1.5 text-sm outline-none focus:border-brand"
                    />
                    <button
                      type="submit"
                      className="rounded bg-brand px-3 py-1.5 text-sm text-white"
                    >
                      邀请搭档
                    </button>
                  </form>
                  <p className="mt-1 text-xs text-ink-muted">
                    对方也需要先报名这个赛事，邀请发出后由对方在个人主页确认。
                  </p>
                </div>
              )
            ) : null}
            {cancellable ? (
              <form action={`/api/events/${event.id}/cancel`} method="post">
                <button type="submit" className="text-sm text-danger hover:text-danger">
                  取消报名
                </button>
              </form>
            ) : (
              <p className="text-xs text-ink-muted">
                已过取消截止时间（赛前 {CANCEL_HOURS_BEFORE} 小时）。
              </p>
            )}
          </div>
        ) : myStatus === "waitlisted" ? (
          <div className="space-y-2">
            <p className="text-sm text-warn">名额已满，你在候补队列中。</p>
            <p className="text-xs text-ink-muted">
              有人取消时会自动递补，无需操作。
            </p>
            {cancellable ? (
              <form action={`/api/events/${event.id}/cancel`} method="post">
                <button type="submit" className="text-sm text-danger hover:text-danger">
                  退出候补
                </button>
              </form>
            ) : null}
          </div>
        ) : open ? (
          <form action={`/api/events/${event.id}/register`} method="post">
            <button type="submit" className="rounded-control bg-brand px-4 py-2 text-sm text-white transition hover:bg-brand-strong">
              {event.remaining > 0 ? "报名" : "名额已满，加入候补"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-ink-muted">报名已截止。</p>
        )}
      </section>
    </div>
  );
}
