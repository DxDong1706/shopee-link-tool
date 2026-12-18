# Shopee Link Tool

Ứng dụng web hiện đại hỗ trợ xử lý bài đăng khuyến mãi Shopee: trích xuất URL theo đúng thứ tự xuất hiện, thay thế liên kết 1-1 chính xác tuyệt đối và lưu lịch sử cục bộ trên trình duyệt.

## Tính năng chính

- **Thay Link (1-1 theo thứ tự):**
  - Dán bài đăng gốc và tách toàn bộ URL (`http://` / `https://`) giữ nguyên thứ tự xuất hiện.
  - Danh sách link cũ cho phép sao chép toàn bộ (mỗi URL một dòng `\n`, không đánh số, không dòng trống), chỉnh sửa hoặc xóa từng link.
  - Ô nhập danh sách link mới kèm bộ đếm và đối khớp tự động; khóa nút thay thế khi số lượng không khớp.
  - Thay thế dựa trên vị trí ký tự chính xác (character span), giữ nguyên 100% văn bản, dấu câu, emoji, khoảng trắng và xuống dòng.
- **Tách Link độc lập:**
  - Trích xuất tự động toàn bộ URL từ bất kỳ đoạn văn bản nào, hiển thị tổng số link, sao chép 1 chạm và xóa nhanh.
- **Lịch sử xử lý (LocalStorage):**
  - Tự động lưu thời gian, nội dung gốc, danh sách link cũ, danh sách link mới và nội dung sau thay thế ngay trên trình duyệt, không cần đăng nhập.

## Công nghệ sử dụng

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** (Dark Mode mặc định)
- **Lucide React**
- **Vitest** (Unit tests cho bộ xử lý URL)
- Triển khai trên **Vercel**

## Chạy cục bộ (Local Development)

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

## Kiểm thử & Build

```bash
npm run test       # Chạy unit tests
npm run typecheck  # Kiểm tra TypeScript
npm run lint       # Kiểm tra ESLint
npm run build      # Build production
```

## Cập nhật phiên bản mới

Mỗi khi chỉnh sửa mã nguồn, chỉ cần commit và push lên nhánh `main` trên GitHub — Vercel sẽ tự động build và deploy phiên bản mới:

```bash
git add .
git commit -m "feat: mo ta cap nhat"
git push origin main
```
