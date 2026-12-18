"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectOrigin } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (!trimmedEmail || !password) {
      setErrorMsg("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const origin = getAuthRedirectOrigin();
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            display_name: trimmedName || trimmedEmail.split("@")[0],
          },
          emailRedirectTo: `${origin}/auth/callback?next=/`,
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("already registered")) {
          setErrorMsg("Email này đã được đăng ký. Hãy chuyển sang trang Đăng nhập.");
        } else {
          setErrorMsg(error.message);
        }
        return;
      }

      if (data.session) {
        router.push("/");
        router.refresh();
        return;
      }

      setNeedsEmailConfirm(true);
    } catch {
      setErrorMsg("Không thể tạo tài khoản lúc này. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Tạo tài khoản mới"
      subtitle="Đăng ký miễn phí để lưu lịch sử thay link và bài viết mẫu trên đám mây."
      footer={
        <>
          Đã có tài khoản?{" "}
          <Link
            href="/login"
            className="font-medium text-orange-400 transition-colors hover:text-orange-300"
          >
            Đăng nhập
          </Link>
        </>
      }
    >
      {needsEmailConfirm ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="space-y-1">
              <p className="font-medium">Kiểm tra email để xác nhận tài khoản</p>
              <p className="text-xs leading-relaxed text-emerald-200/80">
                Chúng tôi đã gửi liên kết xác thực tới <span className="font-medium">{email}</span>. Sau khi xác nhận, bạn có thể đăng nhập và sử dụng ngay.
              </p>
            </div>
          </div>
          <Link href="/login" className="block">
            <Button variant="secondary" size="lg" className="w-full">
              Quay lại trang đăng nhập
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
            <label htmlFor="reg-name" className="block text-xs font-medium text-zinc-300">
              Tên hiển thị
            </label>
            <Input
              id="reg-name"
              type="text"
              autoComplete="name"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ví dụ: Shop Săn Deal"
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-xs font-medium text-zinc-300">
              Email
            </label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-xs font-medium text-zinc-300">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tạo mật khẩu an toàn"
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-zinc-300">
              Xác nhận mật khẩu
            </label>
            <Input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu"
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
                Đang tạo tài khoản...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Đăng ký tài khoản
              </>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
