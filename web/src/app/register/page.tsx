import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Alert, Button, Input } from "@/components/ui";

export const metadata = { title: "注册" };

/**
 * 注册页（D-45）。
 *
 * 与旧流程的区别：**不再需要邀请码**。
 * 用户填 QQ 号，机器人在社团群里 @ 他本人确认 —— 这样全程不产生
 * 「非好友私聊」（那是腾讯风控的高危模式）。
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    name?: string;
    studentId?: string;
    qq?: string;
  }>;
}) {
  const { error, name, studentId, qq } = await searchParams;

  return (
    <AuthShell
      title="加入协会"
      description={
        <>
          填好后机器人会在<strong className="text-ink">社团群里 @ 你</strong>，
          你在群里回复「确认注册」即可完成。
        </>
      }
      footer={
        <>
          已有账号？
          <Link href="/login" className="font-medium text-brand hover:underline">
            去登录
          </Link>
        </>
      }
    >
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <form action="/api/auth/register" method="post" className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">姓名</span>
          <Input name="name" required defaultValue={name} placeholder="真实姓名" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">学号</span>
          <Input
            name="studentId"
            required
            inputMode="numeric"
            placeholder="10 位数字，例如 2025213063"
            defaultValue={studentId}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">QQ 号</span>
          <Input
            name="qq"
            required
            inputMode="numeric"
            placeholder="机器人会在这个号上 @ 你"
            defaultValue={qq}
          />
          <span className="mt-1 block text-caption text-ink-subtle">
            必须是你在社团群里的那个号。
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">密码</span>
          <Input name="password" type="password" required placeholder="至少 6 位" />
        </label>

        <Button type="submit" className="w-full !py-2.5">
          提交，去群里确认
        </Button>
      </form>

      <p className="mt-5 border-t border-line pt-4 text-center text-sm text-ink-muted">
        <Link href="/forgot" className="text-brand hover:underline">
          忘记密码
        </Link>
      </p>
    </AuthShell>
  );
}
