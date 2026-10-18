import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/**
 * 共享 UI 组件。
 *
 * 为什么集中在这里：界面里同一个视觉元素被重复写了几十遍
 * （卡片容器 51 处、按钮 62 处、徽章 30 处、输入框 27 处、页面标题 26 处）。
 * 重复带来的代价是：改一次样式要在几百处手改，必然漏掉几处、界面花掉。
 *
 * 因此这些组件只做两件事：
 *   1. 把重复的样式收敛到一处；
 *   2. 用上一节的语义令牌（brand / surface / ink / line…），而不是写死的颜色。
 * 它们不含业务逻辑，也不改变任何页面的行为。
 */

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

const cardBase = "rounded-card border border-line bg-surface shadow-card";

export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`${cardBase} ${className}`}>{children}</div>;
}

/** 可点击的卡片：悬停时描边变主色、阴影加重，给出明确的交互反馈。 */
export function CardLink({
  href,
  className = "",
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${cardBase} block transition duration-200 ease-soft hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-raised ${className}`}
    >
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white hover:bg-brand-strong active:bg-brand-strong disabled:bg-line-strong",
  secondary:
    "border border-line-strong bg-surface text-ink hover:border-brand hover:text-brand",
  danger: "bg-danger text-white hover:brightness-110",
  ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
};

const buttonBase =
  "inline-flex items-center justify-center gap-1.5 rounded-control font-medium transition duration-150 ease-soft disabled:cursor-not-allowed disabled:opacity-60";

/** 按钮。默认是 <button>，传 href 则渲染成链接。 */
export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...rest
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
} & ComponentProps<"button">) {
  return (
    <button
      className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
      {...rest}
    />
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
    >
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

export type BadgeTone =
  | "brand"
  | "accent"
  | "info"
  | "ok"
  | "warn"
  | "danger"
  | "muted";

/**
 * 徽章。
 *
 * accent 用的是匹克球高光的荧光黄绿 —— 只在这类小面积色块上使用，
 * 搭配深色文字保证可读性（白底上直接用它写字是看不清的）。
 */
const badgeTones: Record<BadgeTone, string> = {
  brand: "bg-brand text-white",
  accent: "bg-accent text-accent-ink",
  info: "bg-brand-soft text-brand-ink",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  muted: "bg-surface-muted text-ink-muted",
};

export function Badge({
  tone = "muted",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-chip px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badgeTones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// 表单
// ---------------------------------------------------------------------------

const controlBase =
  "w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition duration-150 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15";

export function Input({ className = "", ...rest }: ComponentProps<"input">) {
  return <input className={`${controlBase} ${className}`} {...rest} />;
}

export function Textarea({ className = "", ...rest }: ComponentProps<"textarea">) {
  return <textarea className={`${controlBase} ${className}`} {...rest} />;
}

export function Select({ className = "", ...rest }: ComponentProps<"select">) {
  return <select className={`${controlBase} ${className}`} {...rest} />;
}

/** 带标签与可选提示的表单字段。 */
export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-ink" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint ? <p className="mt-1 text-xs text-ink-subtle">{hint}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 页面标题
// ---------------------------------------------------------------------------

export function PageHeader({
  title,
  description,
  action,
  backHref,
  backLabel,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="space-y-1">
      {backHref ? (
        <Link
          href={backHref}
          className="inline-block text-sm text-ink-muted transition hover:text-brand"
        >
          ← {backLabel ?? "返回"}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-display font-bold text-ink">{title}</h1>
          {description ? (
            <p className="mt-1 text-sm text-ink-muted">{description}</p>
          ) : null}
        </div>
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 空状态
// ---------------------------------------------------------------------------

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-line-strong bg-surface/70 px-6 py-12 text-center">
      <p className="text-title font-semibold text-ink">{title}</p>
      {description ? (
        <div className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{description}</div>
      ) : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 布局与区块（视觉体系 2.0）
// ---------------------------------------------------------------------------
//
// 这一批组件的存在理由和上面的 Card/Button 一样：
// 把「页面自己拼一遍」变成「调用一个组件」。
// 实测过：在引入之前，全站有 72 处手写卡片、35 处手写页标题 ——
// 它们各自微调了圆角与间距，页面之间因此看起来不像同一套东西。

/**
 * 页面内容容器。
 *
 * 统一两件事：
 *   1. 垂直节奏（space-y-5）—— 之前每个页面自己写 space-y-4/5/6，间距忽松忽紧；
 *   2. 进入动画（animate-rise），让页面切换不那么生硬。
 */
export function Page({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`animate-rise space-y-5 ${className}`}>{children}</div>;
}

/**
 * 带标题栏的区块卡片。
 *
 * 标题栏与内容之间用一条分隔线，比「标题下面直接跟内容」更容易扫读。
 * `action` 放在标题右侧，用于「查看全部」「新建」这类入口。
 */
export function Section({
  title,
  description,
  action,
  children,
  padded = true,
  className = "",
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** 内容是否自带内边距（放表格/列表时通常关掉）。 */
  padded?: boolean;
  className?: string;
}) {
  const hasHeader = Boolean(title || action);
  return (
    <section
      className={`overflow-hidden rounded-panel border border-line bg-surface shadow-card ${className}`}
    >
      {hasHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-title font-semibold text-ink">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </div>
      ) : null}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 列表行
// ---------------------------------------------------------------------------

export interface ListItemMeta {
  icon?: ReactNode;
  text: ReactNode;
}

/**
 * 列表行。
 *
 * 统一了活动、约球、公告、相册这些「一列条目」页面：
 * 之前每个页面自己拼 <li>，元信息的排布、徽章位置、间距各不相同。
 *
 * `accent` 是左侧的色条 —— 用来在**一眼扫过**时区分类型与状态
 * （报名中是品牌色、已满是警示色、已结束是灰色），比纯文字徽章更快。
 */
export function ListItem({
  href,
  accent,
  icon,
  title,
  subtitle,
  meta,
  trailing,
  className = "",
}: {
  href?: string;
  /** 左侧色条的颜色类，如 "bg-brand"。 */
  accent?: string;
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ListItemMeta[];
  trailing?: ReactNode;
  className?: string;
}) {
  const interactive = Boolean(href);
  const cls = [
    "relative flex items-start gap-3 overflow-hidden rounded-card border border-line bg-surface p-4 shadow-card transition duration-200 ease-soft",
    interactive
      ? "hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-raised"
      : "",
    className,
  ].join(" ");

  const body = (
    <>
      {accent ? (
        <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${accent}`} />
      ) : null}
      {icon ? (
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface-muted text-ink-muted">
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[0.9375rem] font-semibold text-ink">{title}</span>
          {trailing}
        </div>
        {subtitle ? (
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">{subtitle}</p>
        ) : null}
        {meta && meta.length > 0 ? (
          <ul className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-subtle">
            {meta.map((m, i) => (
              <li key={i} className="inline-flex items-center gap-1">
                {m.icon}
                {m.text}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

// ---------------------------------------------------------------------------
// 统计 / 提示 / 头像
// ---------------------------------------------------------------------------

/**
 * 大数字统计。
 *
 * 之前「积分 812 / 排名 3 / 战绩 3胜1负」是用 text-2xl 平铺，
 * 和正文没有层级差；改成 label 小、数字大的结构，扫读时先看到数字。
 */
export function Stat({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "brand" | "ok" | "warn" | "muted";
}) {
  const valueTone =
    tone === "brand"
      ? "text-brand"
      : tone === "ok"
        ? "text-ok"
        : tone === "warn"
          ? "text-warn"
          : tone === "muted"
            ? "text-ink-subtle"
            : "text-ink";
  return (
    <div>
      <p className="text-caption font-medium tracking-wide text-ink-subtle">{label}</p>
      <p className={`mt-1 text-stat font-bold tabular-nums ${valueTone}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-caption text-ink-subtle">{hint}</p> : null}
    </div>
  );
}

export type AlertTone = "info" | "ok" | "warn" | "danger";

const alertTones: Record<AlertTone, string> = {
  info: "border-brand/25 bg-brand-soft text-brand-ink",
  ok: "border-ok/25 bg-ok-soft text-ok",
  warn: "border-warn/25 bg-warn-soft text-ink",
  danger: "border-danger/25 bg-danger-soft text-danger",
};

/**
 * 提示条。
 *
 * 替换掉散落在各页面的 bg-warn-soft / text-ok 手写提示框 ——
 * 那些地方用的是 Tailwind 调色板，与本项目的语义色并不一致，
 * 导致「同样是警告」在三个页面是三种黄。
 */
export function Alert({
  tone = "info",
  title,
  children,
  className = "",
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" || tone === "warn" ? "alert" : undefined}
      className={`rounded-control border px-3.5 py-3 text-sm leading-relaxed ${alertTones[tone]} ${className}`}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={title ? "mt-1" : ""}>{children}</div> : null}
    </div>
  );
}

/**
 * 首字头像。
 *
 * 不引外部头像服务（成员没有上传头像，也不该为此引第三方请求）。
 * 用姓氏首字 + 品牌浅底，足够在导航与列表里当身份标识。
 */
export function Avatar({
  name,
  size = 32,
  className = "",
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const initial = name.trim().slice(0, 1) || "?";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.44 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-ink ring-1 ring-brand/15 ${className}`}
    >
      {initial}
    </span>
  );
}
