import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import TabelCekTim, {
  type DataPendaftar,
  type InfoTimVerif,
  type InfoTurnamenVerif,
} from "@/components/TabelCekTim";
import type { StatusPeserta } from "@/app/dashboard/verifications/aksi-cek-tim";

export default async function HalamanVerifikasi({
  searchParams,
}: {
  searchParams: Promise<{ tournamentId?: string | string[] }>;
}) {
  const param = await searchParams;
  const rawId = Array.isArray(param.tournamentId)
    ? param.tournamentId[0]
    : param.tournamentId;
  const idAwal = rawId?.trim() || "semua";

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
    .select("id, title, slug, max_teams, entry_fee, status")
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  if (errTurnamen) {
    return (
      <TabelCekTim
        listTurnamen={[]}
        listDaftar={[]}
        idAwal="semua"
        pesanError={errTurnamen.message}
      />
    );
  }

  const semuaTurnamen = barisTurnamen ?? [];
  const daftarIdTurnamen = semuaTurnamen.map((t) => t.id);

  if (daftarIdTurnamen.length === 0) {
    return (
      <TabelCekTim
        listTurnamen={[]}
        listDaftar={[]}
        idAwal="semua"
        pesanError={null}
      />
    );
  }

  const [hasilPeserta, hasilMatch] = await Promise.all([
    supabase
      .from("tournament_participants")
      .select(
        "id, tournament_id, team_id, payment_proof_url, status, rejection_reason, seed, registered_at"
      )
      .in("tournament_id", daftarIdTurnamen)
      .order("registered_at", { ascending: false }),
    supabase
      .from("matches")
      .select("tournament_id")
      .in("tournament_id", daftarIdTurnamen),
  ]);

  const turnamenBerbracket = new Set<string>(
    (hasilMatch.data ?? []).map((m) => m.tournament_id)
  );

  const listTurnamen: InfoTurnamenVerif[] = semuaTurnamen.map((t) => ({
    id: t.id,
    title: t.title,
    slug: t.slug,
    max_teams: t.max_teams,
    entry_fee: t.entry_fee ?? 0,
    status: t.status,
    sudahAdaBracket: turnamenBerbracket.has(t.id),
  }));

  if (hasilPeserta.error) {
    return (
      <TabelCekTim
        key={idAwal}
        listTurnamen={listTurnamen}
        listDaftar={[]}
        idAwal={idAwal}
        pesanError={hasilPeserta.error.message}
      />
    );
  }

  const barisPeserta = hasilPeserta.data ?? [];
  const daftarIdTim = Array.from(new Set(barisPeserta.map((p) => p.team_id)));

  let petaTim = new Map<string, InfoTimVerif>();
  let petaProfil = new Map<string, string>();

  if (daftarIdTim.length > 0) {
    const { data: barisTim, error: errTim } = await supabase
      .from("teams")
      .select("id, captain_id, name, tag, captain_whatsapp, logo_url, roster")
      .in("id", daftarIdTim);

    if (errTim) {
      return (
        <TabelCekTim
          key={idAwal}
          listTurnamen={listTurnamen}
          listDaftar={[]}
          idAwal={idAwal}
          pesanError={errTim.message}
        />
      );
    }

    const daftarTim = (barisTim ?? []) as InfoTimVerif[];
    petaTim = new Map(daftarTim.map((tm) => [tm.id, tm]));

    const daftarIdKapten = Array.from(
      new Set(daftarTim.map((tm) => tm.captain_id))
    );
    if (daftarIdKapten.length > 0) {
      const { data: barisProfil } = await supabase
        .from("profiles")
        .select("id, full_name, username")
        .in("id", daftarIdKapten);

      if (barisProfil) {
        petaProfil = new Map(
          barisProfil.map((pr) => [pr.id, pr.full_name || pr.username || ""])
        );
      }
    }
  }

  const petaTurnamen = new Map(listTurnamen.map((t) => [t.id, t]));

  const listDaftar: DataPendaftar[] = barisPeserta
    .map((p): DataPendaftar | null => {
      const turnamen = petaTurnamen.get(p.tournament_id);
      const tim = petaTim.get(p.team_id);
      if (!turnamen || !tim) return null;

      return {
        id: p.id,
        tournament_id: p.tournament_id,
        team_id: p.team_id,
        payment_proof_url: p.payment_proof_url,
        status: p.status as StatusPeserta,
        rejection_reason: p.rejection_reason,
        seed: p.seed,
        registered_at: p.registered_at,
        turnamen,
        tim,
        namaKapten: petaProfil.get(tim.captain_id) || null,
      };
    })
    .filter((item): item is DataPendaftar => item !== null);

  return (
    <TabelCekTim
      key={idAwal}
      listTurnamen={listTurnamen}
      listDaftar={listDaftar}
      idAwal={idAwal}
      pesanError={null}
    />
  );
}