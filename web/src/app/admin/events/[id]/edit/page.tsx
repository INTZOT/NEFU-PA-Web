import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { canEnterAdmin } from "@/lib/roles";
import { getById } from "@/modules/event/service";
import { EventForm } from "@/components/EventForm";
import { Notice } from "@/components/Notice";

export default async function EventEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canEnterAdmin(user)) redirect("/me");

  const { id } = await params;
  const { error } = await searchParams;

  const event = await getById(id);
  if (!event) notFound();

  // 已结束的活动是历史记录，不允许再改（service 也会再挡一次）
  if (event.status === "finished") {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-display font-bold">修改活动</h1>
        <p className="rounded-xl border border-warn/25 bg-warn-soft p-4 text-sm text-ink">
          已结束的活动不能再修改 —— 那是历史记录，改了会让「当时是什么活动」失真。
          如果需要更正，请先「撤回结束」。
        </p>
        <Link href={`/admin/events/${id}`} className="text-brand hover:underline">
          ← 回到活动
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link href={`/admin/events/${id}`} className="text-sm text-ink-muted hover:text-ink">
        ← 回到活动
      </Link>
      <div>
        <h1 className="text-display font-bold">修改活动</h1>
        <p className="mt-1 text-sm text-ink-muted">
          改了时间或地点后，已报名的成员需要自行留意 —— 当前不会自动通知。
        </p>
      </div>

      <Notice error={error} />

      <EventForm
        action={`/api/admin/events/${id}`}
        submitLabel="保存修改"
        initial={{
          title: event.title,
          description: event.description,
          startAt: event.startAt,
          location: event.location,
          format: event.format,
          capacity: event.capacity,
          registrationDeadline: event.registrationDeadline,
          status: event.status,
          mode: event.mode,
        }}
      />
    </div>
  );
}
