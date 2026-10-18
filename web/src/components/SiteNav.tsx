"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "./ui";
import {
  IconHome,
  IconCalendar,
  IconBall,
  IconTrophy,
  IconUser,
  IconBell,
  IconImage,
  IconGear,
} from "./Icons";

/**
 * 顶部导航 + 移动端底部标签栏（视觉体系 2.0）。
 *
 * 为什么重做：
 *   旧版是一排文字链接，移动端靠横向滚动 —— 用户不知道还能滚，
 *   等于把「约球」「排行」藏了起来。而这个社团的成员大多用手机打开。
 *
 * 现在的结构：
 *   * 桌面（md+）：品牌 · 居中胶囊导航 · 账号
 *   * 移动：细顶部条（品牌 + 账号）+ 底部 5 个标签
 *     底部标签是移动端的主流心智模型，拇指可达，不需要发现「可以滚」。
 *
 * 为什么是客户端组件：需要 usePathname 判断当前页。
 * 登录状态由服务端算好后传入 —— 这里不做任何数据获取。
 */

export interface NavUser {
  name: string;
  isAdmin: boolean;
  /** 未读消息数。由服务端查好后传入。 */
  unread: number;
}

interface NavItem {
  href: string;
  label: string;
  icon: (p: { size?: number }) => React.ReactElement;
  /** 是否精确匹配（首页必须，否则任何路径都会命中 "/"）。 */
  exact?: boolean;
}

const PUBLIC_ITEMS: NavItem[] = [
  { href: "/club", label: "社团介绍", icon: IconImage },
  { href: "/announcements", label: "公告", icon: IconBell },
  { href: "/events", label: "活动", icon: IconCalendar },
  { href: "/gallery", label: "相册", icon: IconImage },
];

const MEMBER_ITEMS: NavItem[] = [
  { href: "/rooms", label: "约球", icon: IconBall },
  { href: "/leaderboard", label: "排行", icon: IconTrophy },
];

const DESKTOP_ITEMS: NavItem[] = [
  { href: "/", label: "首页", icon: IconHome, exact: true },
  ...PUBLIC_ITEMS,
];

const TABS_MEMBER: NavItem[] = [
  { href: "/", label: "首页", icon: IconHome, exact: true },
  { href: "/events", label: "活动", icon: IconCalendar },
  { href: "/rooms", label: "约球", icon: IconBall },
  { href: "/leaderboard", label: "排行", icon: IconTrophy },
  { href: "/me", label: "我的", icon: IconUser },
];

const TABS_GUEST: NavItem[] = [
  { href: "/", label: "首页", icon: IconHome, exact: true },
  { href: "/events", label: "活动", icon: IconCalendar },
  { href: "/announcements", label: "公告", icon: IconBell },
  { href: "/gallery", label: "相册", icon: IconImage },
  { href: "/login", label: "登录", icon: IconUser },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact || item.href === "/") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={[
        "whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition duration-150 ease-soft",
        active
          ? "bg-surface font-semibold text-brand-ink shadow-card"
          : "text-ink-muted hover:bg-surface/70 hover:text-ink",
      ].join(" ")}
    >
      {item.label}
    </Link>
  );
}

export function SiteNav({ user }: { user: NavUser | null }) {
  const pathname = usePathname();
  const tabs = user ? TABS_MEMBER : TABS_GUEST;
  const meHref = user && user.unread > 0 ? "/notifications" : "/me";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/85 backdrop-blur-md">
        <nav className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
          <Link
            href="/"
            className="mr-1 flex shrink-0 items-center gap-2 rounded-control py-1 pr-2 transition hover:opacity-85"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-96.png" alt="" width={30} height={30} className="h-[30px] w-[30px]" />
            <span className="text-[0.9375rem] font-bold tracking-tight text-ink">
              东林匹克网
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 justify-center md:flex">
            <div className="flex items-center gap-0.5 rounded-full bg-surface-muted/80 p-1">
              {DESKTOP_ITEMS.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
              {user
                ? MEMBER_ITEMS.map((item) => (
                    <NavLink key={item.href} item={item} pathname={pathname} />
                  ))
                : null}
            </div>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            {user?.isAdmin ? (
              <Link
                href="/admin"
                aria-label="管理后台"
                title="管理后台"
                className={[
                  // ⚠️ 不能加 `hidden sm:block`：移动端底部标签栏只有 5 个主标签，
                  // 不含「管理」—— 一旦头部也藏起来，管理员在手机上就**完全进不去后台**。
                  "shrink-0 rounded-control p-2 transition",
                  pathname.startsWith("/admin")
                    ? "bg-brand-soft text-brand-ink"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                ].join(" ")}
              >
                <IconGear size={18} />
              </Link>
            ) : null}

            {user ? (
              <Link
                href={meHref}
                className="relative flex items-center gap-2 rounded-full py-0.5 pr-1 pl-0.5 transition hover:opacity-85"
              >
                <Avatar name={user.name} size={30} />
                <span className="hidden max-w-[8rem] truncate text-sm font-medium text-ink sm:block">
                  {user.name}
                </span>
                {user.unread > 0 ? (
                  <span
                    aria-label={user.unread + " 条未读消息"}
                    title={user.unread + " 条未读消息"}
                    className="absolute top-0 left-[1.15rem] h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-surface"
                  />
                ) : null}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-control px-3 py-1.5 text-sm text-ink-muted transition hover:bg-surface-muted hover:text-ink"
                >
                  登录
                </Link>
                <Link
                  href="/register"
                  className="rounded-control bg-brand px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-brand-strong"
                >
                  注册
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <nav
        aria-label="主导航"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto flex max-w-5xl">
          {tabs.map((item) => {
            const href = item.href === "/me" ? meHref : item.href;
            const active =
              item.href === "/me"
                ? pathname === "/me" || pathname.startsWith("/notifications")
                : isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "relative flex flex-col items-center gap-0.5 py-2 text-[11px] transition",
                    active ? "font-semibold text-brand" : "text-ink-subtle",
                  ].join(" ")}
                >
                  <Icon size={21} />
                  <span>{item.label}</span>
                  {item.href === "/me" && user && user.unread > 0 ? (
                    <span className="absolute top-1.5 right-[calc(50%-14px)] h-2 w-2 rounded-full bg-danger" />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
