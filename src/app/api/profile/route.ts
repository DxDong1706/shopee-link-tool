import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapProfileRow } from "@/lib/supabase/mappers";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json({ profile: mapProfileRow(data, user) });
}

export async function PATCH(request: NextRequest) {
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

  const displayName =
    typeof body.displayName === "string" ? body.displayName.trim().slice(0, 100) : "";

  if (!displayName) {
    return NextResponse.json(
      { error: "Tên hiển thị không được để trống." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        display_name: displayName,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Không thể cập nhật thông tin tài khoản." },
      { status: 500 }
    );
  }

  // Keep user_metadata display_name in sync as well
  await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  return NextResponse.json({ profile: mapProfileRow(data, user) });
}
