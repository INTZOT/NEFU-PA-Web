-- 029: 成绩录入的四个改进（D-47）。
--
-- 背景：积分系统上线以来**一场比赛都没结算过**（match_results 为空）。
-- 不是功能缺失 —— 是录入流程太重：
--   要跳到独立页面、从**全部用户**里 Ctrl+点选人、手工选赛制、且只能记胜负。
--   一个活动打六场就要重复六次，成本高到没人愿意用。
--
-- 本迁移补上支撑四件事的字段：
--   1. 比分（匹克球 21-15 是核心信息，之前只存胜负）
--   2. 幂等（重复提交 = 重复结算，之前没有防护）
--   3. 临时参与者（现场来打但没报名的人）
--   4. 活动模式（单场 / 循环赛，后者自动排对阵）

-- ---------- 1. 比分 ----------
-- 可空：历史数据没有比分，且不强制管理员填。
-- ELO 仍只按胜负结算（D-09 的规则不动），比分用于展示。
ALTER TABLE match_results ADD COLUMN IF NOT EXISTS score_a integer;
ALTER TABLE match_results ADD COLUMN IF NOT EXISTS score_b integer;

-- ---------- 2. 幂等 ----------
-- 录入表单每次渲染生成一个随机 nonce，随提交带上。
-- 重复提交（双击 / 刷新重发）会撞唯一索引 → 返回「这一场已经录过了」，
-- 而不是默默再结算一次（那会污染积分且无法回滚 —— 撤销只能撤最后一场）。
ALTER TABLE match_results ADD COLUMN IF NOT EXISTS settle_nonce text;
CREATE UNIQUE INDEX IF NOT EXISTS match_results_settle_nonce_key
  ON match_results (settle_nonce) WHERE settle_nonce IS NOT NULL;

-- ---------- 3. 临时参与者 ----------
-- 现场常有没报名就来打的人。标出来是为了：
--   * 结算时允许他（不必先补报名）；
--   * 名单上能看出这不是报名成员，避免日后统计口径混乱。
ALTER TABLE match_participants ADD COLUMN IF NOT EXISTS is_guest boolean NOT NULL DEFAULT false;

-- ---------- 4. 活动模式 ----------
-- single      单场：手工选两边人
-- round_robin 循环赛：按签到名单自动排所有对阵，逐行填分
--
-- 默认 single，历史活动行为不变。
ALTER TABLE events ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'single';

DO $$
BEGIN
  ALTER TABLE events
    ADD CONSTRAINT events_mode_chk CHECK (mode IN ('single', 'round_robin'));
EXCEPTION
  WHEN duplicate_object THEN NULL;  -- 幂等：约束已存在就跳过
END $$;
