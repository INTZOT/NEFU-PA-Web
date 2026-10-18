import type { SVGProps } from "react";

/**
 * 内联图标集。
 *
 * 为什么不装图标库：本项目只用得上十来个图标，
 * 而一个图标库（lucide 等）即使 tree-shake 也会带来构建体积与依赖维护成本。
 * 内联 SVG 是零依赖、可配色（currentColor）、可被 CSP 正常处理的方案。
 *
 * 统一规格：24×24 viewBox、描边 1.75、圆头圆角 ——
 * 线宽与圆角一致，图标放在一起才不会显得轻重不一。
 */

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...rest,
  };
}

export function IconHome(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.75 20v-5.5h4.5V20" />
    </svg>
  );
}

export function IconCalendar(p: IconProps) {
  return (
    <svg {...base(p)}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17" />
      <path d="M8 3.5V6M16 3.5V6" />
    </svg>
  );
}

/** 匹克球：一个带缝线的圆。 */
export function IconBall(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5c-2.6 2.4-4 5.2-4 8.5s1.4 6.1 4 8.5" />
      <path d="M12 3.5c2.6 2.4 4 5.2 4 8.5s-1.4 6.1-4 8.5" />
    </svg>
  );
}

export function IconTrophy(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M8 4.5h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 5.5H5.5V7a3 3 0 0 0 3 3" />
      <path d="M16 5.5h2.5V7a3 3 0 0 1-3 3" />
      <path d="M12 13.5V17M9 20h6" />
    </svg>
  );
}

export function IconUser(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 20c.9-3.6 3.8-5.5 7.25-5.5s6.35 1.9 7.25 5.5" />
    </svg>
  );
}

export function IconBell(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

/**
 * 齿轮（设置）。
 *
 * ⚠️ 第一版画的是「圆 + 8 条放射线」，结果读起来像**亮度/太阳图标**——
 *    截图后才发现，纯靠读代码看不出来。
 * 现在改用带齿廓的经典齿轮形状：轮廓有明确的凹口，一眼能认出是设置。
 */
export function IconGear(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="3.25" />
      <path d="M19.05 14.6a1.5 1.5 0 0 0 .3 1.66l.05.05a1.82 1.82 0 1 1-2.57 2.57l-.05-.05a1.5 1.5 0 0 0-1.66-.3 1.5 1.5 0 0 0-.9 1.37V20a1.82 1.82 0 1 1-3.64 0v-.1a1.5 1.5 0 0 0-.98-1.37 1.5 1.5 0 0 0-1.66.3l-.05.05a1.82 1.82 0 1 1-2.57-2.57l.05-.05a1.5 1.5 0 0 0 .3-1.66 1.5 1.5 0 0 0-1.37-.9H4a1.82 1.82 0 1 1 0-3.64h.1a1.5 1.5 0 0 0 1.37-.98 1.5 1.5 0 0 0-.3-1.66l-.05-.05a1.82 1.82 0 1 1 2.57-2.57l.05.05a1.5 1.5 0 0 0 1.66.3h.01a1.5 1.5 0 0 0 .9-1.37V4a1.82 1.82 0 1 1 3.64 0v.1a1.5 1.5 0 0 0 .9 1.37 1.5 1.5 0 0 0 1.66-.3l.05-.05a1.82 1.82 0 1 1 2.57 2.57l-.05.05a1.5 1.5 0 0 0-.3 1.66v.01a1.5 1.5 0 0 0 1.37.9H20a1.82 1.82 0 1 1 0 3.64h-.1a1.5 1.5 0 0 0-1.37.9z" />
    </svg>
  );
}

export function IconChevronRight(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M9.5 6l6 6-6 6" />
    </svg>
  );
}

export function IconPlus(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

export function IconImage(p: IconProps) {
  return (
    <svg {...base(p)}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.5" r="1.75" />
      <path d="M4 17l4.5-4.5 3.5 3 3-2.5L20 17" />
    </svg>
  );
}

export function IconClock(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.75" />
    </svg>
  );
}

export function IconPin(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 21s6.5-5.6 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.25" />
    </svg>
  );
}

export function IconUsers(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.7-2.9 3-4.5 5.5-4.5s4.8 1.6 5.5 4.5" />
      <path d="M15.5 6.4a3 3 0 0 1 0 5.2M17 14.9c2 .5 3.3 2 3.8 4.1" />
    </svg>
  );
}
