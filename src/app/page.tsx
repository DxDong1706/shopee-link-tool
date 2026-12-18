import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  mapHistoryRow,
  mapProfileRow,
  mapSavedPostRow,
} from "@/lib/supabase/mappers";
import { ShopeeLinkWorkspace } from "@/components/features/shopee-link-workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-zinc-100">
        <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center">
          <h1 className="text-lg font-semibold">Chưa cấu hình Supabase</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Vui lòng thiết lập biến môi trường <code>NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để khởi chạy ứng dụng.
          </p>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const [profileRes, historyRes, savedPostsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("processing_history")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("saved_posts")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(200),
  ]);

  const initialProfile = mapProfileRow(profileRes.data, user);
  const initialHistory = (historyRes.data ?? []).map(mapHistoryRow);
  const initialSavedPosts = (savedPostsRes.data ?? []).map(mapSavedPostRow);

  return (
    <ShopeeLinkWorkspace
      initialProfile={initialProfile}
      initialHistory={initialHistory}
      initialSavedPosts={initialSavedPosts}
    />
  );
}
