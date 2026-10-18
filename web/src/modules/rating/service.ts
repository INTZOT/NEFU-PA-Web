/**
 * 比赛积分结算。
 *
 * 依据 D-09（标准 ELO，K=40，零和，双打取平均且两人同增减）、
 *      D-20（管理员录入，不设双方确认）、
 *      D-25（一赛季 = 一学年，各赛季独立起 500）、
 *      D-30（允许撤销，但只能撤销最近一场）。
 *
 * 本模块是积分数据的**唯一写入口**：
 *   season_ratings.rating / wins / losses / matches 与 rating_ticks
 *   只能由 settle() 与 revokeLast() 改动。
 *
 * 结算算法本身在 elo.ts（纯函数，已逐值校对）；本文件负责数据一致性。
 */

import { query, queryOne, withTransaction } from "@/lib/db";
import { settleMatch, K_FACTOR } from "./elo";

/**
 * 判断是不是某个唯一约束的冲突。
 *
 * pg 的报错里 `constraint` 是约束名，`code` 是 23505。
 * 这样写是为了不依赖报错文案（文案会随语言环境变）。
 */
function isUniqueViolation(err: unknown, constraint: string): boolean {
  const e = err as { code?: string; constraint?: string } | null;
  return e?.code === "23505" && (e.constraint ?? "").includes(constraint);
}

export interface MatchInput {
  eventId: string;
  format: "singles" | "doubles";
  sideA: string[]; // user_id 列表
  sideB: string[];
  winner: "a" | "b";
  /**
   * 比分（可选，D-47）。
   *
   * ELO **仍只按胜负结算**（D-09 的规则不动），比分只用于展示。
   * 要传就两侧都传，并保证与 winner 一致（赢了却分低是录错了）。
   */
  scoreA?: number | null;
  scoreB?: number | null;
  /**
   * 幂等键（D-47）。同一表单重复提交会撞唯一索引，返回「已录过」。
   * 不传则不做幂等保护（保留旧调用方式）。
   */
  nonce?: string | null;
  /**
   * 是否允许**非报名成员**参与（现场临时来打的人）。
   *
   * 默认 false：只有本活动有非取消报名记录的人才能出现在比赛里。
   * 这一条挡的是「管理员手滑选错人」——之前从全部用户里选，很容易选到
   * 根本没来的人，积分记录就成了假的。
   */
  allowGuests?: boolean;
}

export type SettleResult =
  | { ok: true; matchId: string; deltas: { userId: string; delta: number; ratingAfter: number }[] }
  | { ok: false; error: string };

/**
 * 录入并结算一场官方比赛。
 *
 * **人数校验是本模块的职责**：原 schema 只约束了 format 与 side，
 * 无法表达「单打每侧 1 人、双打每侧 2 人」这类跨表计数（见 D-30 记录）。
 * 而「双打取平均」的正确性完全依赖双方各 2 人，因此必须在这里挡住。
 */
export async function settle(
  input: MatchInput,
  recordedBy: string,
): Promise<SettleResult> {
  const expected = input.format === "doubles" ? 2 : 1;
  if (input.sideA.length !== expected || input.sideB.length !== expected) {
    return {
      ok: false,
      error: `${input.format === "doubles" ? "双打" : "单打"}每侧必须恰好 ${expected} 人（A 侧 ${input.sideA.length} 人、B 侧 ${input.sideB.length} 人）`,
    };
  }

  // 同一个不能出现在两侧，也不能在同一侧重复
  const all = [...input.sideA, ...input.sideB];
  if (new Set(all).size !== all.length) {
    return { ok: false, error: "同一成员不能重复出现在比赛中" };
  }

  // ---- 比分校验（D-47）----
  // 要传就两侧都传；且胜方的分不能更低（否则是录错了，不是数据缺失）。
  const hasA = input.scoreA !== undefined && input.scoreA !== null;
  const hasB = input.scoreB !== undefined && input.scoreB !== null;
  if (hasA !== hasB) {
    return { ok: false, error: "比分要么两边都填，要么都不填" };
  }
  if (hasA && hasB) {
    const a = input.scoreA!;
    const b = input.scoreB!;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      return { ok: false, error: "比分必须是非负整数" };
    }
    if (a === b) {
      return { ok: false, error: "比分不能相同（必须有胜方）" };
    }
    if ((input.winner === "a" && a < b) || (input.winner === "b" && b < a)) {
      return { ok: false, error: "比分与胜方矛盾：胜方的分应更高" };
    }
  }

  return withTransaction(async (client) => {
    // 锁赛事行：结算要与赛季归档、其他结算串行
    const event = await client.query<{ id: string; title: string; status: string }>(
      "SELECT id, title, status FROM events WHERE id = $1 FOR UPDATE",
      [input.eventId],
    );
    if (event.rows.length === 0) return { ok: false, error: "赛事不存在" };
    if (event.rows[0].status === "draft") {
      return { ok: false, error: "草稿活动不能录入成绩（先发布）" };
    }

    // ---- 参与者必须是本活动的人（或显式允许的临时参与者，D-47）----
    //
    // 之前从「全部用户」里选人，选到根本没来的人也能结算，
    // 积分记录就成了假的。这里逐个核对报名记录。
    const regs = await client.query<{ user_id: string }>(
      `SELECT user_id FROM event_registrations
        WHERE event_id = $1 AND status <> 'cancelled' AND user_id = ANY($2::uuid[])`,
      [input.eventId, all],
    );
    const registered = new Set(regs.rows.map((r) => r.user_id));
    const outsiders = all.filter((u) => !registered.has(u));
    if (outsiders.length > 0 && !input.allowGuests) {
      const names = await client.query<{ name: string }>(
        "SELECT name FROM users WHERE id = ANY($1::uuid[])",
        [outsiders],
      );
      const list = names.rows.map((r) => r.name).join("、");
      return {
        ok: false as const,
        error: `${list || "有人"} 没有报名这个活动。若是现场临时来打，请勾选「临时参与者」。`,
      };
    }
    const guestSet = new Set(outsiders);

    const season = await client.query<{ id: string }>(
      "SELECT id FROM seasons WHERE status = 'active' LIMIT 1",
    );
    const seasonId = season.rows[0]?.id;
    if (!seasonId) return { ok: false, error: "当前没有进行中的赛季" };

    // 取双方积分（本赛季）。缺失则按 D-25「新成员每赛季仍为 500」补建。
    const ratings = new Map<string, number>();
    for (const userId of all) {
      const row = await client.query<{ rating: number }>(
        "SELECT rating FROM season_ratings WHERE user_id = $1 AND season_id = $2 FOR UPDATE",
        [userId, seasonId],
      );
      if (row.rows[0]) {
        ratings.set(userId, row.rows[0].rating);
      } else {
        await client.query(
          "INSERT INTO season_ratings (user_id, season_id) VALUES ($1, $2)",
          [userId, seasonId],
        );
        ratings.set(userId, 500);
      }
    }

    const ratingsA = input.sideA.map((u) => ratings.get(u)!);
    const ratingsB = input.sideB.map((u) => ratings.get(u)!);

    const s = settleMatch(ratingsA, ratingsB, input.winner, K_FACTOR);

    // 1) 对局记录
    //
    // ⚠️ 幂等：表单带来的一次性 nonce 撞唯一索引时，说明这一场已经录过了
    //    （双击提交 / 刷新重发）。必须**返回可读结果**而不是让 23505 冒出去，
    //    也不能默默再结算一次 —— 积分是链式的，重复结算无法干净回滚
    //    （撤销只能撤最后一场）。
    let matchId: string;
    try {
      const matchRow = await client.query<{ id: string }>(
        `INSERT INTO match_results
           (event_id, season_id, format, winner, rating_applied, k_factor_used,
            recorded_by, score_a, score_b, settle_nonce)
         VALUES ($1, $2, $3, $4, true, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          input.eventId,
          seasonId,
          input.format,
          input.winner,
          K_FACTOR,
          recordedBy,
          hasA ? input.scoreA : null,
          hasB ? input.scoreB : null,
          input.nonce ?? null,
        ],
      );
      matchId = matchRow.rows[0].id;
    } catch (err) {
      if (isUniqueViolation(err, "settle_nonce")) {
        return { ok: false as const, error: "这一场已经录过了，请勿重复提交。" };
      }
      throw err;
    }

    // 2) 参与者
    for (const [side, users] of [
      ["a", input.sideA],
      ["b", input.sideB],
    ] as const) {
      for (const userId of users) {
        await client.query(
          `INSERT INTO match_participants (match_result_id, user_id, side, is_guest)
           VALUES ($1, $2, $3, $4)`,
          [matchId, userId, side, guestSet.has(userId)],
        );
      }
    }

    // 3) 积分变动：双方各自用**同一个 Δ**（双打两人增减相同）
    const deltas: { userId: string; delta: number; ratingAfter: number }[] = [];
    for (const [side, users, d] of [
      ["a", input.sideA, s.deltaA],
      ["b", input.sideB, s.deltaB],
    ] as const) {
      const isWinner = input.winner === side;
      for (const userId of users) {
        const before = ratings.get(userId)!;
        const after = before + d;

        await client.query(
          `UPDATE season_ratings
              SET rating = $3,
                  wins   = wins   + $4,
                  losses = losses + $5,
                  matches = matches + 1
            WHERE user_id = $1 AND season_id = $2`,
          [userId, seasonId, after, isWinner ? 1 : 0, isWinner ? 0 : 1],
        );

        await client.query(
          `INSERT INTO rating_ticks
             (user_id, season_id, match_result_id, delta, rating_after,
              team_avg_before, opponent_avg_before)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            userId,
            seasonId,
            matchId,
            d,
            after,
            side === "a" ? s.teamAvgA : s.teamAvgB,
            side === "a" ? s.teamAvgB : s.teamAvgA,
          ],
        );

        deltas.push({ userId, delta: d, ratingAfter: after });
      }
    }

    return { ok: true as const, matchId, deltas };
  });
}

export type RevokeResult =
  | { ok: true; revokedSummary: string }
  | { ok: false; error: string };

/**
 * 撤销**最近一场**结算（D-30 第三条）。
 *
 * 为什么只能撤最近一场：ELO 是链式的，每场的期望值取决于**当时的**积分。
 * 撤销中间某场会让其后所有场次失去依据，必须整体重算 ——
 * 而期间可能有赛季归档，复杂度失控。撤销最后一场则只需减去各自的 delta。
 */
export async function revokeLastSeasonMatch(actorUserId: string): Promise<RevokeResult> {
  return withTransaction(async (client) => {
    const season = await client.query<{ id: string }>(
      "SELECT id FROM seasons WHERE status = 'active' LIMIT 1",
    );
    const seasonId = season.rows[0]?.id;
    if (!seasonId) return { ok: false, error: "当前没有进行中的赛季" };

    const last = await client.query<{ id: string; event_id: string; winner: string; format: string }>(
      `SELECT id, event_id, winner, format FROM match_results
        WHERE season_id = $1 AND rating_applied
        ORDER BY created_at DESC, id DESC
        LIMIT 1`,
      [seasonId],
    );
    const match = last.rows[0];
    if (!match) return { ok: false, error: "本赛季还没有可撤销的对局" };

    await client.query("SELECT id FROM match_results WHERE id = $1 FOR UPDATE", [match.id]);

    const ticks = await client.query<{ user_id: string; delta: number }>(
      "SELECT user_id, delta FROM rating_ticks WHERE match_result_id = $1",
      [match.id],
    );

    for (const t of ticks.rows) {
      const isWinner =
        (await client.query<{ side: string }>(
          "SELECT side FROM match_participants WHERE match_result_id = $1 AND user_id = $2",
          [match.id, t.user_id],
        )).rows[0]?.side === match.winner;

      // 回滚：积分减去 delta，场次与胜负相应减一
      await client.query(
        `UPDATE season_ratings
            SET rating  = rating  - $3,
                wins    = wins    - $4,
                losses  = losses  - $5,
                matches = matches - 1
          WHERE user_id = $1 AND season_id = $2`,
        [t.user_id, seasonId, t.delta, isWinner ? 1 : 0, isWinner ? 0 : 1],
      );
    }

    await client.query("DELETE FROM rating_ticks WHERE match_result_id = $1", [match.id]);
    await client.query("DELETE FROM match_participants WHERE match_result_id = $1", [match.id]);
    await client.query("DELETE FROM match_results WHERE id = $1", [match.id]);

    return {
      ok: true as const,
      revokedSummary: `${match.format === "doubles" ? "双打" : "单打"}（${match.winner.toUpperCase()} 方胜，${ticks.rows.length} 人受影响）`,
    };
  });
}

/** 最近几场已结算的对局（供管理端展示与撤销确认）。 */
export interface RecentMatch {
  id: string;
  eventTitle: string;
  format: string;
  winner: string;
  createdAt: string;
  participants: { userId: string; name: string; side: string; delta: number }[];
}

export async function listRecentMatches(limit = 10): Promise<RecentMatch[]> {
  const matches = await query<{
    id: string;
    event_title: string;
    format: string;
    winner: string;
    created_at: string;
  }>(
    `SELECT m.id, e.title AS event_title, m.format, m.winner, m.created_at
       FROM match_results m
       JOIN events e ON e.id = m.event_id
       JOIN seasons s ON s.id = m.season_id AND s.status = 'active'
      WHERE m.rating_applied
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT $1`,
    [limit],
  );

  const result: RecentMatch[] = [];
  for (const m of matches) {
    const parts = await query<{ user_id: string; name: string; side: string; delta: number }>(
      `SELECT p.user_id, u.name, p.side, COALESCE(t.delta, 0) AS delta
         FROM match_participants p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN rating_ticks t
                ON t.match_result_id = p.match_result_id AND t.user_id = p.user_id
        WHERE p.match_result_id = $1
        ORDER BY p.side, u.name`,
      [m.id],
    );
    result.push({
      id: m.id,
      eventTitle: m.event_title,
      format: m.format,
      winner: m.winner,
      createdAt: m.created_at,
      participants: parts.map((p) => ({
        userId: p.user_id,
        name: p.name,
        side: p.side,
        delta: p.delta,
      })),
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// 比赛结果查询（D-47）
// ---------------------------------------------------------------------------
//
// 新增这两组的直接原因：积分系统上线以来**一场都没结算过**，
// 而成员侧此前**完全看不到任何比赛记录** —— 积分涨了 3 分，没人知道为什么。
// 让结果可见，是让这套系统能被理解、进而被使用的前提。

export interface MatchParticipantSummary {
  userId: string;
  name: string;
  isGuest: boolean;
}

export interface MatchSummary {
  id: string;
  eventId: string;
  eventTitle: string;
  format: "singles" | "doubles";
  winner: "a" | "b";
  scoreA: number | null;
  scoreB: number | null;
  createdAt: string;
  sideA: MatchParticipantSummary[];
  sideB: MatchParticipantSummary[];
}

/** 某活动下已结算的比赛（管理员录完立刻能看到，成员也能看）。 */
export async function listEventMatches(eventId: string): Promise<MatchSummary[]> {
  const matches = await query<{
    id: string;
    event_id: string;
    event_title: string;
    format: "singles" | "doubles";
    winner: "a" | "b";
    score_a: number | null;
    score_b: number | null;
    created_at: string;
  }>(
    `SELECT m.id, m.event_id, e.title AS event_title, m.format, m.winner,
            m.score_a, m.score_b, m.created_at
       FROM match_results m
       JOIN events e ON e.id = m.event_id
      WHERE m.event_id = $1 AND m.rating_applied
      ORDER BY m.created_at ASC, m.id ASC`,
    [eventId],
  );
  if (matches.length === 0) return [];

  const parts = await query<{
    match_result_id: string;
    user_id: string;
    name: string;
    side: "a" | "b";
    is_guest: boolean;
  }>(
    `SELECT p.match_result_id, p.user_id, u.name, p.side, p.is_guest
       FROM match_participants p
       JOIN users u ON u.id = p.user_id
      WHERE p.match_result_id = ANY($1::uuid[])
      ORDER BY u.name`,
    [matches.map((m) => m.id)],
  );

  const byMatch = new Map<string, { sideA: MatchParticipantSummary[]; sideB: MatchParticipantSummary[] }>();
  for (const p of parts) {
    const bucket = byMatch.get(p.match_result_id) ?? { sideA: [], sideB: [] };
    const item = { userId: p.user_id, name: p.name, isGuest: p.is_guest };
    if (p.side === "a") bucket.sideA.push(item);
    else bucket.sideB.push(item);
    byMatch.set(p.match_result_id, bucket);
  }

  return matches.map((m) => ({
    id: m.id,
    eventId: m.event_id,
    eventTitle: m.event_title,
    format: m.format,
    winner: m.winner,
    scoreA: m.score_a,
    scoreB: m.score_b,
    createdAt: m.created_at,
    sideA: byMatch.get(m.id)?.sideA ?? [],
    sideB: byMatch.get(m.id)?.sideB ?? [],
  }));
}

export interface MyMatch {
  id: string;
  eventTitle: string;
  createdAt: string;
  format: "singles" | "doubles";
  /** 我这边赢了没有。 */
  won: boolean;
  /** 我的比分 / 对方比分（没录比分时为 null）。 */
  myScore: number | null;
  theirScore: number | null;
  /** 我这边的搭档。 */
  teammates: string[];
  /** 对面的人。 */
  opponents: string[];
  /** 本场积分变化。 */
  delta: number;
  ratingAfter: number;
}

/**
 * 我的比赛记录（最近若干场）。
 *
 * 之前成员只能看到「积分 = 812」这个数字，完全不知道它是怎么来的。
 * 有了这张表，每场比赛的对手、比分、涨跌都能对上。
 */
export async function listMyMatches(userId: string, limit = 20): Promise<MyMatch[]> {
  const rows = await query<{
    id: string;
    event_title: string;
    created_at: string;
    format: "singles" | "doubles";
    winner: "a" | "b";
    score_a: number | null;
    score_b: number | null;
    side: "a" | "b";
    delta: number;
    rating_after: number;
    my_name: string;
  }>(
    `SELECT m.id, e.title AS event_title, m.created_at, m.format, m.winner,
            m.score_a, m.score_b, p.side, t.delta, t.rating_after, u.name AS my_name
       FROM match_results m
       JOIN events e ON e.id = m.event_id
       JOIN match_participants p ON p.match_result_id = m.id AND p.user_id = $1
       JOIN users u ON u.id = p.user_id
       JOIN rating_ticks t ON t.match_result_id = m.id AND t.user_id = $1
      WHERE m.rating_applied
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT $2`,
    [userId, limit],
  );
  if (rows.length === 0) return [];

  const parts = await query<{ match_result_id: string; name: string; side: "a" | "b" }>(
    `SELECT p.match_result_id, u.name, p.side
       FROM match_participants p
       JOIN users u ON u.id = p.user_id
      WHERE p.match_result_id = ANY($1::uuid[])
      ORDER BY u.name`,
    [rows.map((r) => r.id)],
  );
  const names = new Map<string, { a: string[]; b: string[] }>();
  for (const p of parts) {
    const bucket = names.get(p.match_result_id) ?? { a: [], b: [] };
    bucket[p.side].push(p.name);
    names.set(p.match_result_id, bucket);
  }

  return rows.map((r) => {
    const both = names.get(r.id) ?? { a: [], b: [] };
    const mine = r.side === "a" ? both.a : both.b;
    const theirs = r.side === "a" ? both.b : both.a;
    return {
      id: r.id,
      eventTitle: r.event_title,
      createdAt: r.created_at,
      format: r.format,
      won: r.winner === r.side,
      myScore: r.side === "a" ? r.score_a : r.score_b,
      theirScore: r.side === "a" ? r.score_b : r.score_a,
      // 搭档 = 我这边除我以外的人（单人赛自然为空）
      teammates: mine.filter((n) => n !== r.my_name),
      opponents: theirs,
      delta: r.delta,
      ratingAfter: r.rating_after,
    };
  });
}

/**
 * 循环赛的全部对阵（按当前签到名单推导，不落库）。
 *
 * 为什么推导而不是建表：
 *   对阵 = 签到名单的所有两两组合，是**纯函数**。落库反而要处理
 *   「有人迟到后补签到」「有人临时不来」的同步问题，得不偿失。
 *   已录的场次由 match_results 决定，两者相减就是「还没打的」。
 */
export function roundRobinPairs<T>(players: T[]): { a: T; b: T }[] {
  const out: { a: T; b: T }[] = [];
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      out.push({ a: players[i], b: players[j] });
    }
  }
  return out;
}
