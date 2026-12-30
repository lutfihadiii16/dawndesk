import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import PapanBracket, {
  type DataMatch,
  type InfoTimRingkas,
  type InfoTurnamenJadwal,
  type PesertaLolos,
} from "@/components/PapanBracket";
import type {
  FormatMatch,
  StatusMatch,
} from "@/app/dashboard/schedule/aksi-jadwal";

export default async function HalamanJadwal({
  searchParams,
}: {
  searchParams: Promise<{ tournamentId?: string | string[] }>;
}) {
  const param = await searchParams;
  const rawId = Array.isArray(param.tournamentId)
    ? param.tournamentId[0]
    : param.tournamentId;
  const idAwal = rawId?.trim() || "";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: barisTurnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select(
      "id, title, slug, status, max_teams, start_date, early_round_format, semifinal_format, final_format"
    )
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  if (errTurnamen) {
    return (
      <PapanBracket
        listTurnamen={[]}
        listPeserta={[]}
        listMatch={[]}
        petaTimAwal={{}}
        idAwal=""
        pesanError={errTurnamen.message}
      />
    );
  }

  const listTurnamen: InfoTurnamenJadwal[] = (barisTurnamen ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    slug: t.slug,
    status: t.status,
    max_teams: t.max_teams,
    start_date: t.start_date,
    early_round_format: t.early_round_format as FormatMatch,
    semifinal_format: t.semifinal_format as FormatMatch,
    final_format: t.final_format as FormatMatch,
  }));

  if (listTurnamen.length === 0) {
    return (
      <PapanBracket
        listTurnamen={[]}
        listPeserta={[]}
        listMatch={[]}
        petaTimAwal={{}}
        idAwal=""
        pesanError={null}
      />
    );
  }

  const daftarIdTurnamen = listTurnamen.map((t) => t.id);

  const [hasilPeserta, hasilMatch] = await Promise.all([
    supabase
      .from("tournament_participants")
      .select("id, tournament_id, team_id, seed, registered_at")
      .in("tournament_id", daftarIdTurnamen)
      .eq("status", "approved")
      .order("seed", { ascending: true, nullsFirst: false })
      .order("registered_at", { ascending: true }),
    supabase
      .from("matches")
      .select(
        "id, tournament_id, round, match_number, next_match_id, team_a_id, team_b_id, score_a, score_b, best_of, winner_id, status, scheduled_at"
      )
      .in("tournament_id", daftarIdTurnamen)
      .order("round", { ascending: true })
      .order("match_number", { ascending: true }),
  ]);

  const pesanError =
    hasilPeserta.error?.message ?? hasilMatch.error?.message ?? null;

  const barisPeserta = hasilPeserta.data ?? [];
  const listMatch: DataMatch[] = (hasilMatch.data ?? []).map((m) => ({
    id: m.id,
    tournament_id: m.tournament_id,
    round: m.round,
    match_number: m.match_number,
    next_match_id: m.next_match_id,
    team_a_id: m.team_a_id,
    team_b_id: m.team_b_id,
    score_a: m.score_a ?? 0,
    score_b: m.score_b ?? 0,
    best_of: m.best_of ?? 1,
    winner_id: m.winner_id,
    status: m.status as StatusMatch,
    scheduled_at: m.scheduled_at,
  }));

  // Kumpulkan semua team_id dari peserta lolos dan tabel matches
  const setIdTim = new Set<string>();
  for (const p of barisPeserta) setIdTim.add(p.team_id);
  for (const m of listMatch) {
    if (m.team_a_id) setIdTim.add(m.team_a_id);
    if (m.team_b_id) setIdTim.add(m.team_b_id);
    if (m.winner_id) setIdTim.add(m.winner_id);
  }

  const petaTimAwal: Record<string, InfoTimRingkas> = {};
  if (setIdTim.size > 0) {
    const { data: barisTim } = await supabase
      .from("teams")
      .select("id, name, tag, logo_url")
      .in("id", Array.from(setIdTim));

    for (const tm of barisTim ?? []) {
      petaTimAwal[tm.id] = {
        id: tm.id,
        name: tm.name,
        tag: tm.tag,
        logo_url: tm.logo_url,
      };
    }
  }

  const listPeserta: PesertaLolos[] = barisPeserta
    .map((p): PesertaLolos | null => {
      const tim = petaTimAwal[p.team_id];
      if (!tim) return null;
      return {
        id: p.id,
        tournament_id: p.tournament_id,
        team_id: p.team_id,
        seed: p.seed,
        registered_at: p.registered_at,
        tim,
      };
    })
    .filter((item): item is PesertaLolos => item !== null);

  return (
    <PapanBracket
      key={idAwal || "default"}
      listTurnamen={listTurnamen}
      listPeserta={listPeserta}
      listMatch={listMatch}
      petaTimAwal={petaTimAwal}
      idAwal={idAwal}
      pesanError={pesanError}
    />
  );
}