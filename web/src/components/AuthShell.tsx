import type { ReactNode } from "react";

/**
 * 认证页外壳（登录 / 注册 / 找回密码）。
 *
 * 之前三个页面各写一套窄容器，宽度、内边距、标题字号都不同，
 * 从一个页面跳到另一个会有明显的「跳一下」。
 * 统一到一个外壳后，这三页在视觉上是同一组。
 *
 * 用 shadow-raised 而不是 shadow-card：认证页是「注意力焦点」，
 * 比普通内容卡更浮起来一点，暗示这是需要你操作的区域。
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md animate-rise">
      <div className="rounded-panel border border-line bg-surface p-6 shadow-raised sm:p-8">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-96.png" alt="" width={32} height={32} className="h-8 w-8" />
          <span className="text-caption font-medium text-ink-subtle">东林匹克网</span>
        </div>
        <h1 className="mt-4 text-display font-bold text-ink">{title}</h1>
        {description ? (
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{description}</p>
        ) : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? (
        <div className="mt-4 text-center text-sm text-ink-muted">{footer}</div>
      ) : null}
    </div>
  );
}
