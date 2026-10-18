import { randomUUID } from "node:crypto";
import type { Event } from "@/modules/event/service";
import type { MatchSummary } from "@/modules/rating/service";
import { roundRobinPairs } from "@/modules/rating/service";

interface Player {
  userId: string;
  name: string;
}

/**
 * 活动页里的「比赛结果」区块（D-47）。
 *
 * 为什么把它放在活动页而不是独立的录入页：
 *   之前的录入页要从**全部用户**里 Ctrl+点选人、手选赛制，
 *   一场比赛要跳两次页面。一个活动打六场就是十二次跳转 ——
 *   成本高到 match_results 长期为空。
 *   现在参与者来自本活动的签到名单，赛制从活动带出，录完立刻看到结果。
 *
 * 幂等：每个表单渲染时生成一个随机 nonce，重复提交会被服务端拒绝。
 */
export function EventResults({
  event,
  players,
  matches,
}: {
  event: Event;
  /** 本活动可参与结算的人（已报名、未缺席）。 */
  players: Player[];
  matches: MatchSummary[];
}) {
  const action = `/api/admin/events/${event.id}/results`;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-semibold">比赛结果</h2>
        <p className="mt-1 text-xs text-ink-muted">
          录入即结算积分（ELO，K=40，双方零和）。赛制由活动决定
          （{event.format === "doubles" ? "双打" : "单打"}），参与者来自本活动的报名名单。
        </p>
      </div>

      {players.length < (event.format === "doubles" ? 4 : 2) ? (
        <p className="rounded-xl border border-warn/25 bg-warn-soft p-4 text-sm text-ink">
          可参与结算的人不足：{event.format === "doubles" ? "双打需要至少 4 人" : "单打需要至少 2 人"}
          （当前 {players.length} 人）。
        </p>
      ) : event.mode === "round_robin" ? (
        <RoundRobin event={event} players={players} matches={matches} action={action} />
      ) : (
        <SingleMatchForm
          players={players}
          slots={event.format === "doubles" ? 2 : 1}
          action={action}
        />
      )}

      <MatchList matches={matches} />
    </section>
  );
}

function PlayerSelect({
  name,
  label,
  players,
  required,
}: {
  name: string;
  label: string;
  players: Player[];
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <select
        name={name}
        required={required}
        defaultValue=""
        className="w-full rounded border border-line-strong px-2 py-1.5 text-sm"
      >
        <option value="">{required ? "请选择" : "（空）"}</option>
        {players.map((p) => (
          <option key={p.userId} value={p.userId}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ScoreInputs() {
  return (
    <div className="flex items-end gap-2">
      <label className="block text-sm">
        <span className="mb-1 block font-medium">比分</span>
        <input
          name="scoreA"
          type="number"
          min={0}
          placeholder="A"
          className="w-20 rounded border border-line-strong px-2 py-1.5 text-sm"
        />
      </label>
      <span className="pb-2 text-ink-muted">:</span>
      <label className="block text-sm">
        <span className="mb-1 block font-medium invisible">比分</span>
        <input
          name="scoreB"
          type="number"
          min={0}
          placeholder="B"
          className="w-20 rounded border border-line-strong px-2 py-1.5 text-sm"
        />
      </label>
    </div>
  );
}

function WinnerInputs() {
  return (
    <div className="text-sm">
      <span className="mb-1 block font-medium">胜方</span>
      <label className="mr-3 inline-flex items-center gap-1">
        <input type="radio" name="winner" value="a" required />A
      </label>
      <label className="inline-flex items-center gap-1">
        <input type="radio" name="winner" value="b" />B
      </label>
    </div>
  );
}

/** 单场模式：手工选两边人。 */
function SingleMatchForm({
  players,
  slots,
  action,
}: {
  players: Player[];
  slots: number;
  action: string;
}) {
  return (
    <form
      action={action}
      method="post"
      className="space-y-3 rounded-card border border-line bg-surface shadow-card p-4"
    >
      {/* 幂等键：重复提交时服务端据此拒绝，避免重复结算 */}
      <input type="hidden" name="nonce" value={randomUUID()} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          {Array.from({ length: slots }, (_, i) => (
            <PlayerSelect
              key={`a${i}`}
              name="sideA"
              label={`A 方${slots > 1 ? ` · 第 ${i + 1} 人` : ""}`}
              players={players}
              required
            />
          ))}
        </div>
        <div className="space-y-2">
          {Array.from({ length: slots }, (_, i) => (
            <PlayerSelect
              key={`b${i}`}
              name="sideB"
              label={`B 方${slots > 1 ? ` · 第 ${i + 1} 人` : ""}`}
              players={players}
              required
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <WinnerInputs />
        <ScoreInputs />
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" className="rounded-control bg-brand px-4 py-2 text-sm text-white transition hover:bg-brand-strong">
          录入并结算
        </button>
        <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <input type="checkbox" name="allowGuests" />
          允许临时参与者（现场来打但没报名的人）
        </label>
      </div>
    </form>
  );
}

/**
 * 循环赛：按签到名单自动排出所有对阵，逐行填分。
 *
 * 对阵是**推导**出来的（C(n,2) 个两两组合），不落库：
 *   落库要处理「有人迟到补签到」「有人临时不来」，
 *   而推导天然跟随当前名单，已录的场次由 match_results 决定。
 */
function RoundRobin({
  event,
  players,
  matches,
  action,
}: {
  event: Event;
  players: Player[];
  matches: MatchSummary[];
  action: string;
}) {
  // 循环赛目前只支持单打：双打的轮转配对规则复杂（固定搭档 / 轮换搭档），
  // 强做容易做出「看起来能用但规则说不清」的东西。
  if (event.format !== "singles") {
    return (
      <p className="rounded-xl border border-warn/25 bg-warn-soft p-4 text-sm text-ink">
        循环赛目前只支持**单打**。双打请用单场模式逐场录入。
      </p>
    );
  }

  const pairs = roundRobinPairs(players);
  const settled = new Set(
    matches.map((m) =>
      [m.sideA.map((p) => p.userId).sort().join(","),
       m.sideB.map((p) => p.userId).sort().join(",")]
        .sort()
        .join("|"),
    ),
  );
  const keyOf = (a: string, b: string) => [a, b].sort().join("|");
  const done = pairs.filter((p) => settled.has(keyOf(p.a.userId, p.b.userId))).length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-muted">
        循环赛：{players.length} 人 → 共 {pairs.length} 场对阵，已录 {done} 场。
        每行的「A / B」指左边的人和右边的人。
      </p>

      <ul className="space-y-2">
        {pairs.map((pair, i) => {
          const isDone = settled.has(keyOf(pair.a.userId, pair.b.userId));
          return (
            <li
              key={`${pair.a.userId}-${pair.b.userId}`}
              className="rounded-card border border-line bg-surface shadow-card p-3"
            >
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="w-12 shrink-0 text-xs text-ink-subtle">第 {i + 1} 场</span>
                <span className="font-medium">{pair.a.name}</span>
                <span className="text-ink-subtle">vs</span>
                <span className="font-medium">{pair.b.name}</span>
                {isDone ? (
                  <span className="rounded bg-ok-soft px-2 py-0.5 text-xs text-ok">
                    已录入
                  </span>
                ) : null}
              </div>

              {isDone ? null : (
                <form action={action} method="post" className="mt-2 flex flex-wrap items-end gap-3">
                  <input type="hidden" name="nonce" value={randomUUID()} />
                  <input type="hidden" name="sideA" value={pair.a.userId} />
                  <input type="hidden" name="sideB" value={pair.b.userId} />
                  <ScoreInputs />
                  <WinnerInputs />
                  <button
                    type="submit"
                    className="rounded bg-brand px-3 py-1.5 text-sm text-white"
                  >
                    录入
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 已录入的比赛。 */
function MatchList({ matches }: { matches: MatchSummary[] }) {
  if (matches.length === 0) {
    return (
      <p className="rounded-card border border-line bg-surface shadow-card p-4 text-sm text-ink-muted">
        还没有录入任何比赛结果。
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">已录入（{matches.length} 场）</h3>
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
                : "—"}
            </span>
            <span className={m.winner === "b" ? "font-semibold" : ""}>
              {m.sideB.map((p) => p.name).join(" / ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
