import Link from "next/link";

/**
 * 发布 / 编辑活动表单（D-20、D-47）。
 *
 * 名额单位由赛制决定（D-20）：单打按人、双打按队，
 * 因此表单不提供单位选项，而是随赛制自动切换 —— 避免出现「双打按人」这种矛盾组合。
 *
 * 编辑时**赛制与模式锁定**：改了赛制就改了名额单位，已报名记录会全部错位；
 * 改了模式则「已录的对阵」与「新排的对阵」对不上。
 * 状态也不在编辑表单里改 —— 它有独立的流转按钮，因为那些动作有前置条件。
 */

export interface EventFormInitial {
  title: string;
  description: string | null;
  startAt: string;
  location: string | null;
  format: "singles" | "doubles";
  capacity: number;
  registrationDeadline: string | null;
  status: "draft" | "open" | "closed" | "finished";
  mode: "single" | "round_robin";
}

/** 把 ISO 时间转成 <input type="datetime-local"> 需要的本地时间串。 */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventForm({
  action,
  submitLabel,
  initial,
}: {
  action: string;
  submitLabel: string;
  /** 有值即为编辑模式。 */
  initial?: EventFormInitial;
}) {
  const editing = Boolean(initial);

  return (
    <form action={action} method="post" className="space-y-4">
      <div>
        <label className="block text-sm font-medium" htmlFor="title">标题</label>
        <input
          id="title"
          name="title"
          required
          maxLength={100}
          placeholder="如：2026 年春季匹克球友谊赛"
          defaultValue={initial?.title}
          className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
        />
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="description">说明（可选）</label>
        <textarea
          id="description"
          name="description"
          rows={4}
          placeholder="赛制、注意事项等。换行会原样保留。"
          defaultValue={initial?.description ?? ""}
          className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="format">赛制</label>
          <select
            id="format"
            name="format"
            disabled={editing}
            defaultValue={initial?.format ?? "singles"}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand disabled:bg-surface-muted"
          >
            <option value="singles">单打（名额按人）</option>
            <option value="doubles">双打（名额按队）</option>
          </select>
          {editing ? (
            <>
              {/* disabled 的字段不会随表单提交，补 hidden 让值仍能传回服务端 */}
              <input type="hidden" name="format" value={initial?.format} />
              <p className="mt-1 text-xs text-ink-muted">赛制不可修改（会改变名额单位）。</p>
            </>
          ) : null}
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="mode">活动模式</label>
          <select
            id="mode"
            name="mode"
            disabled={editing}
            defaultValue={initial?.mode ?? "single"}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand disabled:bg-surface-muted"
          >
            <option value="single">单场（逐场手工录入）</option>
            <option value="round_robin">循环赛（自动排对阵，仅单打）</option>
          </select>
          {editing ? <input type="hidden" name="mode" value={initial?.mode} /> : null}
          <p className="mt-1 text-xs text-ink-muted">只能改一次，创建后不可变更。</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="capacity">名额上限</label>
          <input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            required
            defaultValue={initial?.capacity ?? 16}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
          />
          <p className="mt-1 text-xs text-ink-muted">双打填队伍数，一支队算一个名额。</p>
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="location">地点（可选）</label>
          <input
            id="location"
            name="location"
            maxLength={80}
            placeholder="如：体育馆 3 号场"
            defaultValue={initial?.location ?? ""}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="startAt">开始时间</label>
          <input
            id="startAt"
            name="startAt"
            type="datetime-local"
            required
            defaultValue={toLocalInput(initial?.startAt ?? null)}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
          />
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="registrationDeadline">
            报名截止（可选）
          </label>
          <input
            id="registrationDeadline"
            name="registrationDeadline"
            type="datetime-local"
            defaultValue={toLocalInput(initial?.registrationDeadline ?? null)}
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
          />
          <p className="mt-1 text-xs text-ink-muted">留空则默认赛前 24 小时。</p>
        </div>
      </div>

      {editing ? null : (
        <div>
          <label className="block text-sm font-medium" htmlFor="status">状态</label>
          <select
            id="status"
            name="status"
            className="mt-1 w-full rounded-control border border-line-strong px-3 py-2 outline-none focus:border-brand"
          >
            <option value="draft">草稿（不公开、不能报名）</option>
            <option value="open">开放报名</option>
          </select>
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button type="submit" className="rounded-control bg-brand px-4 py-2 text-sm text-white transition hover:bg-brand-strong">
          {submitLabel}
        </button>
        <Link href="/admin/events" className="text-sm text-ink-muted hover:text-ink">
          取消
        </Link>
      </div>
    </form>
  );
}
