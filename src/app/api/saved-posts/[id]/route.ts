import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid, mapSavedPostRow } from "@/lib/supabase/mappers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Mã bài viết không hợp lệ." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const updates: { title?: string; content?: string } = {};

  if (typeof body.title === "string") {
    const trimmed = body.title.trim().slice(0, 200);
    if (!trimmed) {
      return NextResponse.json({ error: "Tên bài viết không được để trống." }, { status: 400 });
    }
    updates.title = trimmed;
  }

  if (typeof body.content === "string") {
    if (!body.content.trim()) {
      return NextResponse.json(
        { error: "Nội dung bài viết không được để trống." },
        { status: 400 }
      );
    }
    updates.content = body.content;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Không có thay đổi để cập nhật." }, { status: 400 });
  }

  // Optional conflict check: avoid overwriting newer server records with older offline edits
  if (typeof body.clientUpdatedAt === "string") {
    const { data: current } = await supabase
      .from("saved_posts")
      .select("updated_at")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (
      current &&
      Date.parse(current.updated_at) > Date.parse(body.clientUpdatedAt)
    ) {
      return NextResponse.json(
        {
          error: "Bài viết đã có bản mới hơn trên máy chủ.",
          conflict: true,
        },
        { status: 409 }
      );
    }
  }

  const { data, error } = await supabase
    .from("saved_posts")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Không thể cập nhật bài viết." }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết hoặc bạn không có quyền chỉnh sửa." },
      { status: 404 }
    );
  }

  return NextResponse.json({ item: mapSavedPostRow(data) });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Mã bài viết không hợp lệ." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("saved_posts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Không thể xóa bài viết." }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết hoặc bạn không có quyền xóa." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, id: data.id });
}
