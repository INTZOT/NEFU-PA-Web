import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { listPublished } from "@/modules/announcement/service";
import { listPublished as listEvents } from "@/modules/event/service";
import { Badge, ButtonLink, Card, ListItem, Section, Stat } from "@/components/ui";
import { listFeatured } from "@/modules/photo/service";
import { getValue } from "@/modules/setting/service";
import { HeroCarousel } from "@/components/HeroCarousel";
import { queryOne } from "@/lib/db";
import { IconCalendar, IconChevronRight, IconClock, IconPin } from "@/components/Icons";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default async function HomePage() {
  const user = await getCurrentUser();
  const [announcements, events, photos] = await Promise.all([
    listPublished(3),
    listEvents(),
    listFeatured(6),
  ]);

  // 首页文案可由管理员在 /admin/home 修改（取不到时回退到代码里的默认值）
  const [heroTitle, heroSubtitle, groupQq] = await Promise.all([
    getValue("home.hero.title"),
    getValue("home.hero.subtitle"),
    getValue("home.group.qq"),
  ]);

  // 首页的「体量」数据。
  //
  // 特意放在 Hero 下面：一个只有三五个人的站点和一个有几十人的站点，
  // 给人的信任感完全不同，而这也是访客最先想知道的。
  const counts = await queryOne<{ members: string; events: string; photos: string }>(
    `SELECT
       (SELECT count(*) FROM users)::text AS members,
       (SELECT count(*) FROM events WHERE status <> 'draft')::text AS events,
       (SELECT count(*) FROM photos)::text AS photos`,
  );

  const upcoming = events
    .filter((e) => new Date(e.startAt).getTime() > Date.now())
    .slice(0, 3);

  return (
    <div className="animate-rise space-y-6">
      {/* ---- Hero ---- */}
      <section className="relative overflow-hidden rounded-panel bg-brand shadow-raised">
        {/* 背景：精选照片轮播（无精选照片时退回纯品牌蓝） */}
        <HeroCarousel filenames={photos.map((p) => p.filename)} />

        {/*
         * 深色渐变叠加。
         *
         * 之前只靠一张毛玻璃卡片保证可读性 —— 那在浅色照片上仍然吃力。
         * 叠一层由深到浅的渐变，白字在任何照片上都有足够对比度，
         * 而且视觉上比整块毛玻璃更透气。
         */}
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-br from-black/50 via-black/25 to-black/5"
        />

        <div className="relative flex min-h-[19rem] flex-col justify-end p-6 text-white sm:min-h-[23rem] sm:p-10">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/25 backdrop-blur">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
            东北林业大学 · 匹克球协会
          </span>

          <h1 className="mt-4 max-w-2xl text-hero font-bold text-white drop-shadow-sm">
            {heroTitle}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed whitespace-pre-wrap text-white/85 sm:text-base">
            {heroSubtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
              {user ? (
                <>
                  <ButtonLink href="/rooms" className="!bg-surface !text-brand hover:!bg-surface/90">
                    去约球
                  </ButtonLink>
                  <ButtonLink
                    href="/me"
                    className="!bg-white/15 !text-white ring-1 ring-inset ring-white/40 backdrop-blur hover:!bg-white/25"
                  >
                    个人主页
                  </ButtonLink>
                </>
              ) : (
                <>
                  <ButtonLink
                    href="/register"
                    className="!bg-surface !text-brand hover:!bg-surface/90"
                  >
                    我是社团成员，去注册
                  </ButtonLink>
                  <ButtonLink
                    href="/login"
                    className="!bg-white/15 !text-white ring-1 ring-inset ring-white/40 backdrop-blur hover:!bg-white/25"
                  >
                    已注册，去登录
                  </ButtonLink>
                </>
              )}
          </div>
        </div>
      </section>

      {/* ---- 体量数据 ---- */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: "社团成员", value: counts?.members ?? "—", unit: "人" },
          { label: "官方活动", value: counts?.events ?? "—", unit: "场" },
          { label: "社团照片", value: counts?.photos ?? "—", unit: "张" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-card border border-line bg-surface p-4 shadow-card"
          >
            <Stat
              label={s.label}
              value={
                <span>
                  {s.value}
                  <span className="ml-0.5 text-sm font-normal text-ink-subtle">{s.unit}</span>
                </span>
              }
            />
          </div>
        ))}
      </section>

      {/* ---- 未登录时的加入说明 ---- */}
      {/*
       * ⚠️ 这段文案必须跟随注册流程走。
       *
       * 旧版写的是「私聊机器人拿邀请码」—— 那套流程已废弃（D-45）：
       * 私聊机器人**不再有任何回复**，照做的用户会以为机器人坏了。
       * 现在改为「群里 @ 确认」，且**全程不需要私聊**。
       */}
      {!user ? (
        <Section title="怎么加入？" description="三步，全程不需要私聊机器人。">
          <ol className="space-y-3 text-sm text-ink-muted">
            {[
              groupQq
                ? `加入社团 QQ 群（群号 ${groupQq}）。已经在群里就跳过这步。`
                : "加入社团 QQ 群。已经在群里就跳过这步。",
              "点上面的「我是社团成员，去注册」，填姓名、学号、密码和你的 QQ 号。",
              "提交后机器人会在群里 @ 你，你在群里回复「确认注册」即完成 —— 全程不用私聊机器人。",
            ].map((text, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">
                  {i + 1}
                </span>
                <span className="pt-0.5">{text}</span>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {/* ---- 精选照片（D-31：管理员在后台勾选「首页精选」）---- */}
      {photos.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-title font-semibold text-ink">社团风采</h2>
            <Link href="/gallery" className="text-sm text-brand transition hover:underline">
              全部照片 →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <Link
                key={p.id}
                href="/gallery"
                className="group overflow-hidden rounded-control border border-line bg-surface transition duration-200 ease-soft hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-raised"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/photos/${p.filename}`}
                  alt={p.caption ?? "社团照片"}
                  loading="lazy"
                  className="aspect-[4/3] w-full bg-surface-muted object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                {p.caption ? (
                  <p className="truncate px-2.5 py-2 text-xs text-ink-muted">{p.caption}</p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* ---- 最新公告 ---- */}
      {announcements.length > 0 ? (
        <Section
          title="最新公告"
          action={
            <Link href="/announcements" className="inline-flex items-center gap-0.5 text-sm text-brand transition hover:opacity-75">
              全部
              <IconChevronRight size={16} />
            </Link>
          }
          padded={false}
        >
          <ul className="stagger divide-y divide-line">
            {announcements.map((a) => (
              <li key={a.id} className="px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {a.isPinned ? <Badge tone="accent">置顶</Badge> : null}
                  {a.category ? <Badge tone="info">{a.category}</Badge> : null}
                  <Link
                    href={`/announcements/${a.id}`}
                    className="font-semibold text-ink transition hover:text-brand"
                  >
                    {a.title}
                  </Link>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed whitespace-pre-wrap text-ink-muted">
                  {a.content}
                </p>
                <p className="mt-1.5 text-caption text-ink-subtle">
                  {formatDate(a.publishedAt)}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {/* ---- 近期活动 ---- */}
      {upcoming.length > 0 ? (
        <Section
          title="近期活动"
          action={
            <Link href="/events" className="inline-flex items-center gap-0.5 text-sm text-brand transition hover:opacity-75">
              全部
              <IconChevronRight size={16} />
            </Link>
          }
          padded={false}
        >
          <ul className="stagger space-y-2 p-3">
            {upcoming.map((e) => (
              <li key={e.id}>
                <ListItem
                  href={`/events/${e.id}`}
                  icon={<IconCalendar size={18} />}
                  accent={e.remaining > 0 ? "bg-brand" : "bg-warn"}
                  title={e.title}
                  subtitle={
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <IconClock size={14} />
                      {formatDate(e.startAt)}
                      {e.location ? (
                        <>
                          <span aria-hidden className="text-line-strong">·</span>
                          <IconPin size={14} />
                          {e.location}
                        </>
                      ) : null}
                    </span>
                  }
                  trailing={
                    <>
                      <Badge tone={e.format === "doubles" ? "info" : "muted"}>
                        {e.format === "doubles" ? "双打" : "单打"}
                      </Badge>
                      {e.remaining > 0 ? (
                        <Badge tone="ok">还剩 {e.remaining}</Badge>
                      ) : (
                        <Badge tone="warn">已满</Badge>
                      )}
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}