import * as React from "react";
import { ArrowLeftRight, Cloud, ShieldCheck, Sparkles } from "lucide-react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: ArrowLeftRight,
    title: "Thay link 1-1 chính xác tuyệt đối",
    description:
      "Thay đúng thứ tự xuất hiện, giữ nguyên 100% văn bản, emoji, dấu câu và xuống dòng của bài đăng Shopee.",
  },
  {
    icon: Cloud,
    title: "Đồng bộ đa thiết bị qua Supabase",
    description:
      "Lưu lịch sử xử lý và kho bài viết mẫu trên PostgreSQL, đồng bộ mượt mà giữa máy tính và điện thoại.",
  },
  {
    icon: ShieldCheck,
    title: "Bảo mật riêng tư với Row Level Security",
    description:
      "Dữ liệu được cô lập hoàn toàn theo tài khoản ở tầng cơ sở dữ liệu — chỉ bạn mới có quyền xem và chỉnh sửa.",
  },
];

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 lg:grid lg:grid-cols-2">
      {/* Left Intro Column */}
      <div className="hidden lg:flex lg:flex-col lg:justify-between lg:border-r lg:border-zinc-800/80 lg:bg-zinc-900/35 lg:p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-zinc-100">
              Shopee Link Tool
            </p>
            <p className="text-xs text-zinc-500">
              Bộ công cụ xử lý bài đăng khuyến mãi chuyên dụng
            </p>
          </div>
        </div>

        <div className="my-auto max-w-md space-y-8 py-12">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
              Tách &amp; thay link Shopee nhanh gọn, đồng bộ mọi thiết bị
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Tối ưu quy trình cập nhật link tiếp thị liên kết cho bài đăng khuyến mãi: không lỗi định dạng, không mất bài nháp và đồng bộ lịch sử an toàn.
            </p>
          </div>

          <div className="space-y-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-4"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/12 text-orange-400">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-zinc-100">{item.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-zinc-500">
          Bảo vệ bởi Supabase Auth &amp; PostgreSQL Row Level Security.
        </p>
      </div>

      {/* Right Form Column */}
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 lg:px-12">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="mt-3 text-base font-semibold text-zinc-100">Shopee Link Tool</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Tách &amp; thay link Shopee 1-1 · Đồng bộ Supabase
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 shadow-2xl shadow-black/40 sm:p-8">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
                {title}
              </h2>
              <p className="text-sm text-zinc-400">{subtitle}</p>
            </div>

            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="text-center text-sm text-zinc-400">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
