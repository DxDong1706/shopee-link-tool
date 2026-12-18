import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapSavedPostRow } from "@/lib/supabase/mappers";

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
    .from("saved_posts")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json(
      { error: "Không thể tải danh sách bài viết đã lưu." },
      { status: 500 }
    );
  }

  return NextResponse.json({ items: (data ?? []).map(mapSavedPostRow) });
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
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
  const content = typeof body.content === "string" ? body.content : "";

  if (!title) {
    return NextResponse.json({ error: "Vui lòng nhập tên bài viết." }, { status: 400 });
  }
  if (!content.trim()) {
    return NextResponse.json({ error: "Nội dung bài viết không được để trống." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("saved_posts")
    .insert({
      user_id: user.id,
      title,
      content,
    })
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Không thể lưu bài viết mới." },
      { status: 500 }
    );
  }

  return NextResponse.json({ item: mapSavedPostRow(data) }, { status: 201 });
}
