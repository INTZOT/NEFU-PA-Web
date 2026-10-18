import { listPublished, isRegistrationOpen, EVENT_STATUS_LABEL } from "@/modules/event/service";
import { Page, PageHeader, ListItem, Badge, EmptyState } from "@/components/ui";
import { IconCalendar, IconClock, IconPin } from "@/components/Icons";

export const metadata = { title: "社团活动" };

function formatTime(value: string): string {
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function EventsPage() {
  const events = await listPublished();

  return (
    <Page>
      <PageHeader
        title="社团活动"
        description="官方比赛的报名入口。名额与候补按报名先后自动处理。"
      />

      {events.length === 0 ? (
        <EmptyState title="暂无活动" description="管理员发布活动后会出现在这里。" />
      ) : (
        <ul className="stagger space-y-2">
          {events.map((e) => {
            const open = isRegistrationOpen(e);
            const full = e.remaining <= 0;
            return (
              <li key={e.id}>
                <ListItem
                  href={`/events/${e.id}`}
                  icon={<IconCalendar size={18} />}
                  accent={open ? (full ? "bg-warn" : "bg-brand") : "bg-line-strong"}
                  title={e.title}
                  subtitle={
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <IconClock size={14} />
                      {formatTime(e.startAt)}
                      {e.location ? (
                        <>
                          <span aria-hidden className="text-line-strong">·</span>
                          <IconPin size={14} />
                          {e.location}
                        </>
                      ) : null}
                    </span>
                  }
                  meta={[
                    {
                      text: `名额 ${e.capacity} ${e.capacityUnit === "teams" ? "队" : "人"}`,
                    },
                    {
                      text:
                        e.remaining > 0
                          ? `还剩 ${e.remaining}`
                          : "已满" + (e.waitlistCount > 0 ? `（候补 ${e.waitlistCount}）` : ""),
                    },
                  ]}
                  trailing={
                    <>
                      <Badge tone={e.format === "doubles" ? "info" : "muted"}>
                        {e.format === "doubles" ? "双打" : "单打"}
                      </Badge>
                      <Badge tone={open ? (full ? "warn" : "ok") : "muted"}>
                        {open ? (full ? "已满" : "报名中") : EVENT_STATUS_LABEL[e.status]}
                      </Badge>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
