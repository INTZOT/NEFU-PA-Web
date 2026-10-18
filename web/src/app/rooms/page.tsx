import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { formatRoomTime, listActive } from "@/modules/room/service";
import { MemberLink } from "@/components/MemberLink";
import { Badge, EmptyState, ListItem } from "@/components/ui";
import { IconBall, IconClock, IconUsers } from "@/components/Icons";

export const metadata = { title: "约球大厅" };

/**
 * 还要多久开始。
 *
 * 注意这里显示的是「距活动开始」而不是「距过期」——
 * 过期时间现在等于活动结束（D-44），成员关心的是「还有多久开打」。
 */
function untilStart(startAt: string): string {
  const ms = new Date(startAt).getTime() - Date.now();
  if (ms <= 0) return "进行中";
  const hours = Math.floor(ms / 3600_000);
  if (hours >= 24) return `${Math.floor(hours / 24)} 天后`;
  if (hours >= 1) return `${hours} 小时后`;
  return `${Math.max(1, Math.floor(ms / 60_000))} 分钟后`;
}

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  await searchParams;
  const rooms = await listActive();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-display font-bold">约球大厅</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            发起一个时间段，等人加入。满员后自动锁死；有人退出会重新开放。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/rooms/mine"
            className="rounded-control px-3 py-2 text-sm text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            我的约球
          </Link>
          <Link
            href="/rooms/new"
            className="rounded-control bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-strong"
          >
            发起约球
          </Link>
        </div>
      </div>

      {rooms.length === 0 ? (
        <EmptyState
          title="暂时没有约球"
          description="点上方「发起约球」开一个，等人加入。"
        />
      ) : (
        <ul className="stagger space-y-2">
          {rooms.map((room) => (
            <li key={room.id}>
              <ListItem
                href={`/rooms/${room.id}`}
                icon={<IconBall size={18} />}
                accent={room.status === "full" ? "bg-warn" : "bg-ok"}
                title={formatRoomTime(room.startAt, room.endAt)}
                subtitle={
                  room.note ? (
                    <span className="line-clamp-2 whitespace-pre-wrap">{room.note}</span>
                  ) : null
                }
                meta={[
                  {
                    text: (
                      <>
                        发起人 <MemberLink userId={room.initiatorId} name={room.initiatorName} />
                      </>
                    ),
                  },
                  {
                    icon: <IconUsers size={14} />,
                    text: `${room.capacity - room.seatsLeft}/${room.capacity}` +
                      (room.seatsLeft > 0 ? `（还差 ${room.seatsLeft}）` : ""),
                  },
                  { icon: <IconClock size={14} />, text: untilStart(room.startAt) },
                ]}
                trailing={
                  <>
                    <Badge tone={room.status === "full" ? "warn" : "ok"}>
                      {room.status === "full" ? "已满" : "招募中"}
                    </Badge>
                    {room.pendingCount > 0 ? (
                      <Badge tone="info">待处理 {room.pendingCount}</Badge>
                    ) : null}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
