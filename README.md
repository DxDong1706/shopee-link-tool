# Shopee Link Tool

Ứng dụng web hiện đại xử lý bài đăng khuyến mãi Shopee, tích hợp **Supabase Auth**, **PostgreSQL + Row Level Security (RLS)** và triển khai trên **Vercel**.

## Tính năng chính

- **Hệ thống tài khoản (Supabase Auth + SSR):**
  - Đăng ký, đăng nhập, đăng xuất, quên mật khẩu & đặt lại mật khẩu.
  - Duy trì phiên đăng nhập an toàn bằng cookie HTTP + Next.js `proxy.ts` (`@supabase/ssr`).
  - Trang **Cài đặt tài khoản** cho phép đổi tên hiển thị và đổi mật khẩu.
- **Thay Link 1-1 theo thứ tự:**
  - Tách URL `http://` & `https://` giữ nguyên thứ tự xuất hiện.
  - Danh sách link cũ cho phép sao chép (mỗi URL một dòng `\n`, không đánh số, không dòng trống), sửa hoặc xóa từng link.
  - Thay thế dựa trên vị trí ký tự chính xác, giữ nguyên 100% nội dung, dấu câu, khoảng trắng, emoji và xuống dòng.
  - Lưu bản nháp tự động cục bộ khi mất mạng và hàng đợi đồng bộ an toàn (không ghi đè bản mới hơn bằng bản cũ hơn).
- **Tách Link độc lập:**
  - Trích xuất toàn bộ URL từ bất kỳ văn bản nào, đếm tổng số link và sao chép 1 chạm.
- **Lịch sử xử lý đồng bộ đa thiết bị:**
  - Lưu tự động lên bảng `processing_history`, đồng bộ Realtime giữa máy tính và điện thoại.
  - Hỗ trợ tìm kiếm, mở lại phiên cũ, xóa từng bản ghi, xóa nhiều bản ghi hoặc xóa tất cả.
- **Bài viết đã lưu (`saved_posts`):**
  - Lưu trữ các bài đăng thường dùng, sửa tên/nội dung, tìm kiếm, sao chép và mở thẳng vào tab **Thay Link**.

## Công nghệ sử dụng

- **Frontend:** Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- **Backend as a Service:** Supabase (Auth, PostgreSQL, Row Level Security, Realtime)
- **Triển khai:** GitHub + Vercel

## Hướng dẫn cấu hình & triển khai

### 1. Tạo Supabase Project
- Truy cập [Supabase Dashboard](https://supabase.com/dashboard) và tạo project mới (khuyến nghị region `ap-southeast-1` Singapore).

### 2. Lấy Project URL và Publishable Key
- Trong Supabase Dashboard → **Project Settings → API Keys**, sao chép:
  - **Project URL** (`https://<project-ref>.supabase.co`)
  - **Publishable Key** (`sb_publishable_...`) hoặc legacy Anon Key.
- **Tuyệt đối không** đưa `SUPABASE_SERVICE_ROLE_KEY` hay Secret Key vào biến `NEXT_PUBLIC_*` hoặc mã nguồn frontend.

### 3. Chạy Migration SQL tạo bảng & RLS
- Chạy file migration [supabase/migrations/20261218000100_init_shopee_link_tool.sql](supabase/migrations/20261218000100_init_shopee_link_tool.sql) trong **SQL Editor** hoặc qua Supabase CLI (`supabase db push`).
- Migration tạo 3 bảng `profiles`, `processing_history`, `saved_posts` kèm khóa ngoại, chỉ mục, trigger tự động và chính sách RLS chỉ cho phép mỗi tài khoản truy cập dữ liệu của chính mình.

### 4. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env.local` để chạy cục bộ:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Trên **Vercel** → **Project Settings → Environment Variables**, thêm đầy đủ:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (`https://shopee-link-tool.vercel.app`)

### 5. Cấu hình Authentication URL trong Supabase
- Vào **Authentication → URL Configuration**:
  - **Site URL:** `https://shopee-link-tool.vercel.app`
  - **Redirect URLs:**
    - `https://shopee-link-tool.vercel.app/auth/callback`
    - `https://shopee-link-tool.vercel.app/reset-password`
    - `http://localhost:3000/auth/callback`
    - `http://localhost:3000/reset-password`

### 6. Chạy cục bộ & kiểm thử

```bash
npm install
npm run test       # Unit tests (URL processor + offline sync)
npm run typecheck  # Kiểm tra TypeScript
npm run lint       # Kiểm tra ESLint
npm run build      # Build production
npm run dev        # Chạy dev server tại http://localhost:3000
```

### 7. Cập nhật phiên bản trên Vercel

Mỗi khi push lên nhánh `main` trên GitHub, Vercel tự động build và deploy:

```bash
git add .
git commit -m "feat: mo ta cap nhat"
git push origin main
```
