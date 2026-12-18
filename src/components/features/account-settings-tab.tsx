"use client";

import { useState } from "react";
import {
  Check,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import type { ToastVariant, UserProfile } from "@/types/link-tool";
import { createClient } from "@/lib/supabase/client";
import { getAuthRedirectOrigin } from "@/lib/supabase/config";
import { formatVietnameseDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface AccountSettingsTabProps {
  profile: UserProfile;
  historyCount: number;
  savedPostsCount: number;
  onUpdateDisplayName: (displayName: string) => Promise<boolean>;
  onSignOut: () => void;
  signingOut: boolean;
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function AccountSettingsTab({
  profile,
  historyCount,
  savedPostsCount,
  onUpdateDisplayName,
  onSignOut,
  signingOut,
  onNotify,
}: AccountSettingsTabProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      onNotify("error", "Tên hiển thị không được để trống.");
      return;
    }

    setSavingProfile(true);
    try {
      await onUpdateDisplayName(trimmed);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onNotify("error", "Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify("error", "Mật khẩu xác nhận không khớp.");
      return;
    }

    setUpdatingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        onNotify("error", "Không thể đổi mật khẩu", error.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      onNotify("success", "Đã cập nhật mật khẩu mới thành công");
    } catch {
      onNotify("error", "Lỗi kết nối", "Không thể đổi mật khẩu lúc này.");
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!profile.email) return;
    setSendingReset(true);
    try {
      const supabase = createClient();
      const origin = getAuthRedirectOrigin();
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: `${origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        onNotify("error", "Không thể gửi email đặt lại mật khẩu", error.message);
        return;
      }
      onNotify(
        "success",
        "Đã gửi email đặt lại mật khẩu",
        `Kiểm tra hộp thư ${profile.email}.`
      );
    } catch {
      onNotify("error", "Lỗi kết nối");
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
          Cài đặt tài khoản
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Quản lý hồ sơ cá nhân, mật khẩu và bảo mật phiên đăng nhập Supabase của bạn.
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <span className="text-xs text-zinc-400">Lịch sử đã đồng bộ</span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {historyCount}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <span className="text-xs text-zinc-400">Bài viết mẫu đã lưu</span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {savedPostsCount}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">Bảo vệ dữ liệu</span>
            <Badge variant="success">RLS Bật</Badge>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Chỉ tài khoản của bạn mới truy cập được dữ liệu của mình.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Info */}
        <Card>
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-orange-400" />
                <CardTitle>Thông tin cá nhân</CardTitle>
              </div>
              <CardDescription>
                Cập nhật tên hiển thị lưu trong bảng `profiles`.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-400">
                  Email đăng nhập
                </label>
                <Input value={profile.email} readOnly disabled />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-display-name"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Tên hiển thị
                </label>
                <Input
                  id="account-display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={100}
                  required
                  disabled={savingProfile}
                />
              </div>

              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2.5 text-xs text-zinc-500">
                <div className="flex items-center justify-between gap-2">
                  <span>Ngày tạo tài khoản</span>
                  <span className="tabular-nums text-zinc-300">
                    {formatVietnameseDateTime(profile.createdAt)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span>Mã người dùng (UUID)</span>
                  <span className="truncate font-mono text-[11px] text-zinc-400">
                    {profile.id}
                  </span>
                </div>
              </div>

              <Button type="submit" variant="primary" size="md" disabled={savingProfile}>
                {savingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Lưu thay đổi
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password & Session */}
        <Card>
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-orange-400" />
                <CardTitle>Bảo mật &amp; Mật khẩu</CardTitle>
              </div>
              <CardDescription>
                Đổi mật khẩu trực tiếp hoặc gửi liên kết khôi phục qua email.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleUpdatePassword} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="account-new-password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <Input
                  id="account-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới"
                  disabled={updatingPassword}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-confirm-password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Xác nhận mật khẩu mới
                </label>
                <Input
                  id="account-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  disabled={updatingPassword}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  disabled={updatingPassword || !newPassword}
                >
                  {updatingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  Đổi mật khẩu
                </Button>

                <Button
                  variant="outline"
                  size="md"
                  onClick={handleSendResetEmail}
                  disabled={sendingReset}
                >
                  {sendingReset ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  Gửi email đặt lại
                </Button>
              </div>
            </form>

            <div className="border-t border-zinc-800/80 pt-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-zinc-200">Phiên đăng nhập hiện tại</p>
                  <p className="text-xs text-zinc-500">
                    Đăng xuất khỏi trình duyệt này. Dữ liệu đã đồng bộ vẫn được lưu an toàn trên Supabase.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="md"
                  onClick={onSignOut}
                  disabled={signingOut}
                >
                  {signingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  Đăng xuất
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
