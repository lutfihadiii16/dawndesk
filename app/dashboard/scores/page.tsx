import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import PanelCekSkor, {
  type DataMatchSkor,
  type InfoTimSkor,
  type InfoTurnamenSkor,
  type StatusMatchSkor,
} from "@/components/PanelCekSkor";

export default async function HalamanValidasiSkor({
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
    .select("id, title, slug, status, max_teams")
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  if (errTurnamen) {
    return (
      <PanelCekSkor
        listTurnamen={[]}
        listMatch={[]}
        petaTim={{}}
        idAwal=""
        pesanError={errTurnamen.message}
      />
    );
  }

  const listTurnamen: InfoTurnamenSkor[] = (barisTurnamen ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    slug: t.slug,
    status: t.status,
    max_teams: t.max_teams,
  }));

  if (listTurnamen.length === 0) {
    return (
      <PanelCekSkor
        listTurnamen={[]}
        listMatch={[]}
        petaTim={{}}
        idAwal=""
        pesanError={null}
      />
    );
  }

  const daftarIdTurnamen = listTurnamen.map((t) => t.id);

  const { data: barisMatch, error: errMatch } = await supabase
    .from("matches")
    .select(
      "id, tournament_id, round, match_number, next_match_id, team_a_id, team_b_id, score_a, score_b, proof_url_a, proof_url_b, match_proof_urls, best_of, winner_id, status, scheduled_at"
    )
    .in("tournament_id", daftarIdTurnamen)
    .order("round", { ascending: true })
    .order("match_number", { ascending: true });

  if (errMatch) {
    return (
      <PanelCekSkor
        listTurnamen={listTurnamen}
        listMatch={[]}
        petaTim={{}}
        idAwal={idAwal}
        pesanError={errMatch.message}
      />
    );
  }

  const listMatch: DataMatchSkor[] = (barisMatch ?? []).map((m) => ({
    id: m.id,
    tournament_id: m.tournament_id,
    round: m.round,
    match_number: m.match_number,
    next_match_id: m.next_match_id,
    team_a_id: m.team_a_id,
    team_b_id: m.team_b_id,
    score_a: m.score_a ?? 0,
    score_b: m.score_b ?? 0,
    proof_url_a: m.proof_url_a,
    proof_url_b: m.proof_url_b,
    match_proof_urls: m.match_proof_urls,
    best_of: m.best_of ?? 1,
    winner_id: m.winner_id,
    status: m.status as StatusMatchSkor,
    scheduled_at: m.scheduled_at,
  }));

  const setIdTim = new Set<string>();
  for (const m of listMatch) {
    if (m.team_a_id) setIdTim.add(m.team_a_id);
    if (m.team_b_id) setIdTim.add(m.team_b_id);
    if (m.winner_id) setIdTim.add(m.winner_id);
  }

  const petaTim: Record<string, InfoTimSkor> = {};
  if (setIdTim.size > 0) {
    const { data: barisTim } = await supabase
      .from("teams")
      .select("id, name, tag, logo_url")
      .in("id", Array.from(setIdTim));

    for (const tm of barisTim ?? []) {
      petaTim[tm.id] = {
        id: tm.id,
        name: tm.name,
        tag: tm.tag,
        logo_url: tm.logo_url,
      };
    }
  }

  return (
    <PanelCekSkor
      key={idAwal || "default"}
      listTurnamen={listTurnamen}
      listMatch={listMatch}
      petaTim={petaTim}
      idAwal={idAwal}
      pesanError={null}
    />
  );
}