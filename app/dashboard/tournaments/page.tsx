import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import TournamentsManager, {
  type TournamentRow,
} from "@/components/TournamentsManager";

export default async function TournamentsPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("tournaments")
    .select(
      "id, organizer_id, title, slug, game_mode, early_round_format, semifinal_format, final_format, description, rules, banner_url, prize_pool, entry_fee, max_teams, format_type, status, registration_deadline, start_date, created_at, updated_at"
    )
    .order("created_at", { ascending: false });

  return (
    <TournamentsManager
      tournaments={(data as TournamentRow[] | null) ?? []}
      currentUserId={user.id}
      loadError={error?.message ?? null}
    />
  );
}