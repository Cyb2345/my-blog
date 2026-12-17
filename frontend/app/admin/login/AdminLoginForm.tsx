"use client";

import Image from "next/image";
import { ArrowLeft, RefreshCw, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Input } from "@/components/ui/input";
import type { CSSProperties } from "react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button, LinkButton } from "@/components/ui/button";
import { API_BASE_URL, setToken } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { CaptchaPayload, Envelope, LoginSuccess } from "@/types/blog";

export type CaptchaType = "none" | "image" | "slider" | "turnstile";

type AdminLoginFormProps = {
  backgroundUrl: string;
  backgroundDisplay: "cover" | "contain" | "auto";
  backgroundPosition: string;
  overlayEnabled: boolean;
  overlayOpacity: number;
  captchaType: CaptchaType;
  mfaEnabled: boolean;
};

const fieldClass = "h-11";
const labelClass = "grid gap-2 text-sm font-medium text-foreground";

function getFormString(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function formatError(body: unknown) {
  if (!body || typeof body !== "object") return "请求失败，请稍后重试";
  const message = (body as { message?: unknown }).message;
  if (typeof message === "string" && message) return message;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .join("；");
  }
  return detail ? JSON.stringify(detail) : "请求失败，请稍后重试";
}

export function AdminLoginForm({
  backgroundUrl,
  backgroundDisplay,
  backgroundPosition,
  overlayEnabled,
  overlayOpacity,
  captchaType,
  mfaEnabled,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaPayload | null>(null);

  const imageCaptchaEnabled = captchaType === "image";
  const captchaUnsupported =
    captchaType === "slider" || captchaType === "turnstile";

  const [captchaFailed, setCaptchaFailed] = useState(false);
  const loadCaptcha = useCallback(async () => {
    if (!imageCaptchaEnabled) {
      setCaptcha(null);
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/auth/captcha`, {
        cache: "no-store",
      });
      const body = (await response.json()) as Envelope<CaptchaPayload>;
      setCaptcha(body.data ?? null);
      setCaptchaFailed(!body.data?.image);
    } catch {
      setCaptchaFailed(true);
      setCaptcha(null);
    }
  }, [imageCaptchaEnabled]);

  useEffect(() => {
    void loadCaptcha();
  }, [loadCaptcha]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (captchaUnsupported) return;

    setLoading(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const payload: Record<string, string | null> = {
      username: getFormString(form, "username").trim(),
      password: getFormString(form, "password"),
    };

    if (imageCaptchaEnabled) {
      payload.captcha_id = captcha?.captcha_id ?? "";
      payload.captcha_code = getFormString(form, "captcha_code").trim();
    }
    if (mfaEnabled) {
      payload.mfa_code = getFormString(form, "mfa_code").trim() || null;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(formatError(body));
        if (imageCaptchaEnabled) void loadCaptcha();
        return;
      }
      const data = (body as Envelope<LoginSuccess>).data;
      setToken(data.access_token);
      router.replace("/admin");
    } catch {
      setError("网络请求失败，请稍后重试");
      if (imageCaptchaEnabled) void loadCaptcha();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div
        className="login-art"
        aria-hidden="true"
        style={
          {
            backgroundImage: backgroundUrl
              ? 'url("' + backgroundUrl + '")'
              : undefined,
            backgroundPosition: backgroundUrl ? backgroundPosition : undefined,
            backgroundSize: backgroundUrl ? backgroundDisplay : undefined,
            "--overlay": overlayEnabled && backgroundUrl ? overlayOpacity : 0,
          } as CSSProperties
        }
      />
      <section className="login-pane">
        <div className="flex items-center justify-between">
          <LinkButton href="/" variant="ghost" className="px-0">
            <ArrowLeft />
            返回首页
          </LinkButton>
          <ThemeToggle />
        </div>
        <div className="login-form">
          <BrandMark />
          <h1>后台登录</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            使用管理账号进入创作工作台
          </p>
          <form onSubmit={handleSubmit} className="mt-7 grid gap-4">
            <label className={labelClass}>
              用户名或邮箱
              <Input
                name="username"
                required
                autoComplete="username"
                className={fieldClass}
              />
            </label>

            <label className={labelClass}>
              密码
              <Input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className={fieldClass}
              />
            </label>

            {imageCaptchaEnabled ? (
              <label className={labelClass}>
                验证码
                <div className="grid grid-cols-[minmax(0,1fr)_8.75rem] gap-2">
                  <Input
                    name="captcha_code"
                    required
                    className={cn(fieldClass, "uppercase tracking-[0.18em]")}
                    autoComplete="off"
                  />
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => void loadCaptcha()}
                    className="h-11 overflow-hidden p-0"
                    aria-label="刷新验证码"
                    title="刷新验证码"
                  >
                    {captcha?.image ? (
                      <Image
                        width={140}
                        height={44}
                        unoptimized
                        src={captcha.image}
                        alt="验证码"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </label>
            ) : null}

            {imageCaptchaEnabled && captchaFailed && (
              <p role="alert" className="text-sm text-destructive">
                验证码加载失败，请点击刷新按钮重试。
              </p>
            )}
            {captchaUnsupported ? (
              <div className="rounded-md border border-[color-mix(in_srgb,var(--warning)_42%,transparent)] bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] px-3 py-2 text-sm font-semibold text-[var(--warning)]">
                当前验证码类型暂未接入，请联系管理员调整登录验证码配置。
              </div>
            ) : null}

            {mfaEnabled ? (
              <label className={labelClass}>
                MFA 动态验证码
                <div className="relative">
                  <ShieldCheck
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    name="mfa_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="请输入 6 位动态验证码"
                    className={cn(fieldClass, "pl-9")}
                  />
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  请输入认证器中的 6 位动态验证码。
                </span>
              </label>
            ) : null}

            {error ? (
              <p className="motion-notice rounded-md bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              className="mt-1 h-11 w-full"
              disabled={
                loading ||
                captchaUnsupported ||
                (imageCaptchaEnabled && !captcha)
              }
            >
              {loading ? "登录中..." : "登录"}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
