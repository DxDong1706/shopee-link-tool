import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid, mapHistoryRow } from "@/lib/supabase/mappers";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("processing_history")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json(
      { error: "Không thể tải lịch sử xử lý." },
      { status: 500 }
    );
  }

  return NextResponse.json({ items: (data ?? []).map(mapHistoryRow) });
}

export async function POST(request: NextRequest) {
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
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
  const originalContent =
    typeof body.originalContent === "string" ? body.originalContent : "";
  const resultContent = typeof body.resultContent === "string" ? body.resultContent : "";
  const oldLinks = Array.isArray(body.oldLinks)
    ? body.oldLinks.filter((item): item is string => typeof item === "string")
    : [];
  const newLinks = Array.isArray(body.newLinks)
    ? body.newLinks.filter((item): item is string => typeof item === "string")
    : [];

  if (!originalContent || !resultContent) {
    return NextResponse.json(
      { error: "Thiếu nội dung gốc hoặc nội dung sau thay thế." },
      { status: 400 }
    );
  }

  // Always enforce user_id from authenticated server user (ignore any client-sent user_id)
  const { data, error } = await supabase
    .from("processing_history")
    .insert({
      user_id: user.id,
      title,
      original_content: originalContent,
      old_links: oldLinks,
      new_links: newLinks,
      result_content: resultContent,
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Không thể lưu lịch sử lên cơ sở dữ liệu." },
      { status: 500 }
    );
  }

  return NextResponse.json({ item: mapHistoryRow(data) }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  let body: { id?: unknown; ids?: unknown; deleteAll?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Yêu cầu xóa không hợp lệ." }, { status: 400 });
  }

  if (body.deleteAll === true) {
    const { error } = await supabase
      .from("processing_history")
      .delete()
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Không thể xóa toàn bộ lịch sử." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, deletedAll: true });
  }

  const rawIds: string[] = [];
  if (typeof body.id === "string") {
    rawIds.push(body.id);
  } else if (Array.isArray(body.ids)) {
    for (const candidate of body.ids) {
      if (typeof candidate === "string") {
        rawIds.push(candidate);
      }
    }
  }

  const validIds = rawIds.filter(isValidUuid);
  if (validIds.length === 0) {
    return NextResponse.json({ error: "Không có mã bản ghi hợp lệ để xóa." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("processing_history")
    .delete()
    .in("id", validIds)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return NextResponse.json(
      { error: "Không thể xóa bản ghi lịch sử." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    deletedIds: (data ?? []).map((row) => row.id),
  });
}
