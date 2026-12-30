import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import TournamentsManager, {
  type TournamentRow,
} from "@/components/TournamentsManager";

function urlAman(url: string | null | undefined): boolean {
  if (!url) return false;
  const bersih = url.trim();
  return (
    bersih.startsWith("https://") ||
    bersih.startsWith("http://") ||
    bersih.startsWith("/")
  );
}

function punyaBuktiSkor(m: {
  proof_url_a: string | null;
  proof_url_b: string | null;
  match_proof_urls: unknown;
}): boolean {
  if (urlAman(m.proof_url_a) || urlAman(m.proof_url_b)) return true;
  if (!Array.isArray(m.match_proof_urls)) return false;

  return m.match_proof_urls.some((item) => {
    if (typeof item === "string") return urlAman(item);
    if (item && typeof item === "object") {
      const url = (item as Record<string, unknown>).url;
      return typeof url === "string" && urlAman(url);
    }
    return false;
  });
}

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
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  const tournaments = (data ?? []) as TournamentRow[];
  const pendingCountsByTournament: Record<string, number> = {};
  const pendingScoreCountsByTournament: Record<string, number> = {};

  if (!error && tournaments.length > 0) {
    const tournamentIds = tournaments.map((t) => t.id);

    const [hasilPeserta, hasilMatch] = await Promise.all([
      supabase
        .from("tournament_participants")
        .select("tournament_id")
        .in("tournament_id", tournamentIds)
        .eq("status", "pending"),
      supabase
        .from("matches")
        .select(
          "tournament_id, status, proof_url_a, proof_url_b, match_proof_urls"
        )
        .in("tournament_id", tournamentIds)
        .neq("status", "completed"),
    ]);

    for (const row of hasilPeserta.data ?? []) {
      pendingCountsByTournament[row.tournament_id] =
        (pendingCountsByTournament[row.tournament_id] ?? 0) + 1;
    }

    for (const m of hasilMatch.data ?? []) {
      if (m.status === "live" || punyaBuktiSkor(m)) {
        pendingScoreCountsByTournament[m.tournament_id] =
          (pendingScoreCountsByTournament[m.tournament_id] ?? 0) + 1;
      }
    }
  }

  return (
    <TournamentsManager
      tournaments={tournaments}
      currentUserId={user.id}
      pendingCountsByTournament={pendingCountsByTournament}
      pendingScoreCountsByTournament={pendingScoreCountsByTournament}
      loadError={error?.message ?? null}
    />
  );
}