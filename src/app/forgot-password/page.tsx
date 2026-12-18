"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectOrigin } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMsg("Vui lòng nhập email đã đăng ký.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const origin = getAuthRedirectOrigin();
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setSent(true);
    } catch {
      setErrorMsg("Không thể gửi yêu cầu đặt lại mật khẩu lúc này.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Quên mật khẩu"
      subtitle="Nhập email tài khoản của bạn để nhận liên kết đặt lại mật khẩu mới."
      footer={
        <>
          Nhớ lại mật khẩu?{" "}
          <Link
            href="/login"
            className="font-medium text-orange-400 transition-colors hover:text-orange-300"
          >
            Quay lại đăng nhập
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="space-y-1">
              <p className="font-medium">Đã gửi email khôi phục mật khẩu</p>
              <p className="text-xs leading-relaxed text-emerald-200/80">
                Nếu email <span className="font-medium">{email}</span> tồn tại trong hệ thống, hãy mở liên kết trong hộp thư (hoặc thư mục Spam) để đặt mật khẩu mới.
              </p>
            </div>
          </div>
          <Link href="/login" className="block">
            <Button variant="secondary" size="lg" className="w-full">
              Về trang đăng nhập
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-xs font-medium text-zinc-300">
              Email tài khoản
            </label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
              disabled={loading}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang gửi liên kết...
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" />
                Gửi liên kết đặt lại mật khẩu
              </>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
