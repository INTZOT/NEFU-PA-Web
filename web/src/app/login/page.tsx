import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Alert, Button, Input } from "@/components/ui";

export const metadata = { title: "登录" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell
      title="登录"
      description="用学号或 QQ 号登录。"
      footer={
        <>
          还没有账号？
          <Link href="/register" className="font-medium text-brand hover:underline">
            去注册
          </Link>
        </>
      }
    >
      {error ? (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <form action="/api/auth/login" method="post" className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">学号 或 QQ 号</span>
          <Input
            name="ident"
            required
            autoComplete="username"
            placeholder="例如 2025213063"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">密码</span>
          <Input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="至少 6 位"
          />
        </label>

        <Button type="submit" className="w-full !py-2.5">
          登录
        </Button>
      </form>

      {/*
       * ⚠️ 这里的引导必须跟随重置流程走。
       * 旧版写的是「私聊机器人发送重置密码」—— 那套已废弃（D-45）：
       * 私聊机器人**不再有任何回复**，照做的用户会以为机器人坏了。
       */}
      <p className="mt-5 border-t border-line pt-4 text-center text-sm text-ink-muted">
        忘记密码？
        <Link href="/forgot" className="font-medium text-brand hover:underline">
          点这里找回
        </Link>
      </p>
      <p className="mt-1 text-center text-caption text-ink-subtle">
        机器人会在社团群里 @ 你确认，确认后即可设置新密码。
      </p>
    </AuthShell>
  );
}
