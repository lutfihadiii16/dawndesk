import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

type StatusTurnamen =
  | "draft"
  | "open"
  | "closed"
  | "ongoing"
  | "completed"
  | "cancelled";

type BarisTurnamen = {
  id: string;
  title: string;
  slug: string;
  game_mode: string;
  early_round_format: string;
  semifinal_format: string;
  final_format: string;
  prize_pool: string | null;
  entry_fee: number | null;
  max_teams: number;
  status: StatusTurnamen;
  start_date: string;
  created_at: string;
};

type BarisPeserta = {
  id: string;
  tournament_id: string;
  team_id: string;
  status: string;
  registered_at: string;
};

type BarisMatch = {
  id: string;
  tournament_id: string;
  round: number;
  match_number: number;
  next_match_id: string | null;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number | null;
  score_b: number | null;
  proof_url_a: string | null;
  proof_url_b: string | null;
  match_proof_urls: unknown;
  best_of: number | null;
  winner_id: string | null;
  status: "scheduled" | "live" | "completed";
  scheduled_at: string | null;
};

type InfoTim = {
  id: string;
  name: string;
  tag: string;
  logo_url: string | null;
};

const META_STATUS: Record<
  StatusTurnamen,
  { label: string; badge: string; titik: string; urutan: number }
> = {
  ongoing: {
    label: "Sedang Berlangsung",
    badge: "border-amber-500/35 bg-amber-500/15 text-amber-400",
    titik: "bg-amber-400",
    urutan: 0,
  },
  closed: {
    label: "Pendaftaran Ditutup",
    badge: "border-indigo-400/40 bg-indigo-500/15 text-indigo-300",
    titik: "bg-indigo-400",
    urutan: 1,
  },
  open: {
    label: "Pendaftaran Buka",
    badge: "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
    titik: "bg-emerald-400",
    urutan: 2,
  },
  draft: {
    label: "Draf",
    badge: "border-slate-600/50 bg-slate-500/15 text-slate-300",
    titik: "bg-slate-400",
    urutan: 3,
  },
  completed: {
    label: "Selesai",
    badge: "border-slate-600/60 bg-slate-700/30 text-slate-300",
    titik: "bg-slate-400",
    urutan: 4,
  },
  cancelled: {
    label: "Dibatalkan",
    badge: "border-red-500/35 bg-red-500/15 text-red-400",
    titik: "bg-red-400",
    urutan: 5,
  },
};

function urlAman(url: string | null | undefined): url is string {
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

function cekAdalahBye(m: BarisMatch): boolean {
  return (
    m.round === 1 &&
    Boolean(m.team_a_id) !== Boolean(m.team_b_id) &&
    m.status === "completed"
  );
}

function formatWib(iso: string | null): string {
  if (!iso) return "Belum dijadwalkan";
  const tgl = new Date(iso);
  if (Number.isNaN(tgl.getTime())) return "Belum dijadwalkan";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(tgl) + " WIB"
  );
}

function formatWibTanggal(iso: string | null): string {
  if (!iso) return "-";
  const tgl = new Date(iso);
  if (Number.isNaN(tgl.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(tgl) + " WIB"
  );
}

function formatHadiah(nilai: string | null): string {
  if (!nilai) return "-";
  const bersih = nilai.trim();
  if (!bersih) return "-";
  return /^rp/i.test(bersih) ? bersih : `Rp ${bersih}`;
}

function formatBiaya(nilai: number | null): string {
  if (!nilai || nilai <= 0) return "Gratis";
  return `Rp ${nilai.toLocaleString("id-ID")}`;
}

function formatBertingkat(t: BarisTurnamen): string {
  const awal = (t.early_round_format || "bo1").toUpperCase();
  const semi = (t.semifinal_format || "bo3").toUpperCase();
  const final = (t.final_format || "bo5").toUpperCase();
  if (t.max_teams === 4) {
    return semi === final ? `Semua ${semi}` : `Semi ${semi} → Final ${final}`;
  }
  if (awal === semi && semi === final) return `Semua ${awal}`;
  return `Awal ${awal} → Semi ${semi} → Final ${final}`;
}

function namaBabak(babak: number, totalBabak: number): string {
  const sisa = totalBabak - babak;
  if (sisa === 0) return "Final";
  if (sisa === 1) return "Semifinal";
  if (sisa === 2) return "Perempat Final";
  if (sisa === 3) return "16 Besar";
  if (sisa === 4) return "32 Besar";
  return `Babak ${babak}`;
}

export default async function HalamanDashboard() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [hasilProfil, hasilTurnamen] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, username")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("tournaments")
      .select(
        "id, title, slug, game_mode, early_round_format, semifinal_format, final_format, prize_pool, entry_fee, max_teams, status, start_date, created_at"
      )
      .eq("organizer_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const namaAdmin =
    hasilProfil.data?.full_name?.trim() ||
    hasilProfil.data?.username?.trim() ||
    "Admin";

  const listTurnamen = (hasilTurnamen.data ?? []) as BarisTurnamen[];
  const daftarIdTurnamen = listTurnamen.map((t) => t.id);

  let listPeserta: BarisPeserta[] = [];
  let listMatch: BarisMatch[] = [];
  let pesanError: string | null = hasilTurnamen.error?.message ?? null;

  if (daftarIdTurnamen.length > 0 && !pesanError) {
    const [hasilPeserta, hasilMatch] = await Promise.all([
      supabase
        .from("tournament_participants")
        .select("id, tournament_id, team_id, status, registered_at")
        .in("tournament_id", daftarIdTurnamen)
        .order("registered_at", { ascending: false }),
      supabase
        .from("matches")
        .select(
          "id, tournament_id, round, match_number, next_match_id, team_a_id, team_b_id, score_a, score_b, proof_url_a, proof_url_b, match_proof_urls, best_of, winner_id, status, scheduled_at"
        )
        .in("tournament_id", daftarIdTurnamen)
        .order("round", { ascending: true })
        .order("match_number", { ascending: true }),
    ]);

    pesanError =
      hasilPeserta.error?.message ?? hasilMatch.error?.message ?? null;
    listPeserta = (hasilPeserta.data ?? []) as BarisPeserta[];
    listMatch = (hasilMatch.data ?? []) as BarisMatch[];
  }

  // Ambil nama & logo tim untuk antrean verifikasi dan match
  const setIdTim = new Set<string>();
  for (const p of listPeserta) setIdTim.add(p.team_id);
  for (const m of listMatch) {
    if (m.team_a_id) setIdTim.add(m.team_a_id);
    if (m.team_b_id) setIdTim.add(m.team_b_id);
    if (m.winner_id) setIdTim.add(m.winner_id);
  }

  const petaTim = new Map<string, InfoTim>();
  if (setIdTim.size > 0) {
    const { data: barisTim } = await supabase
      .from("teams")
      .select("id, name, tag, logo_url")
      .in("id", Array.from(setIdTim));

    for (const tm of barisTim ?? []) {
      petaTim.set(tm.id, {
        id: tm.id,
        name: tm.name,
        tag: tm.tag,
        logo_url: tm.logo_url,
      });
    }
  }

  const petaTurnamen = new Map(listTurnamen.map((t) => [t.id, t]));

  // Hitung statistik per turnamen & global
  const pendingTimPerTurnamen = new Map<string, number>();
  const approvedTimPerTurnamen = new Map<string, number>();
  let totalTimPending = 0;
  let totalTimApproved = 0;

  for (const p of listPeserta) {
    if (p.status === "pending") {
      totalTimPending += 1;
      pendingTimPerTurnamen.set(
        p.tournament_id,
        (pendingTimPerTurnamen.get(p.tournament_id) ?? 0) + 1
      );
    } else if (p.status === "approved") {
      totalTimApproved += 1;
      approvedTimPerTurnamen.set(
        p.tournament_id,
        (approvedTimPerTurnamen.get(p.tournament_id) ?? 0) + 1
      );
    }
  }

  const totalBabakPerTurnamen = new Map<string, number>();
  const matchNonByePerTurnamen = new Map<string, number>();
  const matchSelesaiPerTurnamen = new Map<string, number>();
  const skorPerluCekPerTurnamen = new Map<string, number>();
  let totalSkorPerluCek = 0;
  let totalMatchLive = 0;

  for (const m of listMatch) {
    const lama = totalBabakPerTurnamen.get(m.tournament_id) ?? 0;
    if (m.round > lama) totalBabakPerTurnamen.set(m.tournament_id, m.round);

    if (cekAdalahBye(m)) continue;

    matchNonByePerTurnamen.set(
      m.tournament_id,
      (matchNonByePerTurnamen.get(m.tournament_id) ?? 0) + 1
    );

    if (m.status === "completed") {
      matchSelesaiPerTurnamen.set(
        m.tournament_id,
        (matchSelesaiPerTurnamen.get(m.tournament_id) ?? 0) + 1
      );
    } else {
      if (m.status === "live") totalMatchLive += 1;
      if (m.status === "live" || punyaBuktiSkor(m)) {
        totalSkorPerluCek += 1;
        skorPerluCekPerTurnamen.set(
          m.tournament_id,
          (skorPerluCekPerTurnamen.get(m.tournament_id) ?? 0) + 1
        );
      }
    }
  }

  const totalTurnamenAktif = listTurnamen.filter(
    (t) =>
      t.status === "open" || t.status === "closed" || t.status === "ongoing"
  ).length;

  // Turnamen prioritas untuk sorotan utama
  const turnamenUtama =
    [...listTurnamen].sort((a, b) => {
      const uA = META_STATUS[a.status]?.urutan ?? 99;
      const uB = META_STATUS[b.status]?.urutan ?? 99;
      if (uA !== uB) return uA - uB;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    })[0] ?? null;

  const antreanTim = listPeserta
    .filter((p) => p.status === "pending")
    .slice(0, 5);

  const antreanMatch = listMatch
    .filter((m) => !cekAdalahBye(m) && m.status !== "completed")
    .map((m) => {
      const adaBukti = punyaBuktiSkor(m);
      const siap = Boolean(m.team_a_id && m.team_b_id);
      const prioritas =
        m.status === "live" ? 0 : adaBukti ? 1 : siap ? 2 : 3;
      const waktu = m.scheduled_at
        ? new Date(m.scheduled_at).getTime()
        : Number.MAX_SAFE_INTEGER;
      return { match: m, adaBukti, siap, prioritas, waktu };
    })
    .sort((a, b) => a.prioritas - b.prioritas || a.waktu - b.waktu)
    .slice(0, 5);

  const totalSlotAktif = listTurnamen
    .filter(
      (t) =>
        t.status === "open" || t.status === "closed" || t.status === "ongoing"
    )
    .reduce((acc, t) => acc + t.max_teams, 0);

  return (
    <div className="space-y-6">
      {/* Sapaan + tombol cepat */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            Halo, {namaAdmin}
          </h1>
          <p className="mt-1 text-[13px] text-slate-400">
            Ringkasan turnamen, verifikasi tim, jadwal, dan validasi skor dari
            data terbaru.
          </p>
        </div>

        <Link
          href="/dashboard/tournaments/new"
          className="inline-flex w-fit shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] shadow-md shadow-cyan-500/15 transition hover:bg-cyan-300"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          <span>Turnamen Baru</span>
        </Link>
      </section>

      {pesanError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
          Gagal memuat data dashboard: {pesanError}
        </div>
      )}

      {/* 4 Kartu Statistik Live */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/dashboard/tournaments"
          className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4 transition hover:border-[#00DCFF]/40"
        >
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Turnamen Aktif
            </p>
            <p className="mt-2.5 text-[30px] font-bold leading-none tabular-nums text-[#00DCFF]">
              {totalTurnamenAktif}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              dari {listTurnamen.length} total turnamen
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00DCFF]/20 bg-[#00DCFF]/10 text-[#00DCFF]">
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path
                d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M17 6h2a2 2 0 0 1 0 4h-2M7 6H5a2 2 0 0 0 0 4h2"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </Link>

        <Link
          href="/dashboard/verifications"
          className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4 transition hover:border-amber-500/40"
        >
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Perlu Verifikasi Tim
            </p>
            <p className="mt-2.5 text-[30px] font-bold leading-none tabular-nums text-[#F59E0B]">
              {totalTimPending}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              pendaftar menunggu dicek
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-[#F59E0B]">
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path
                d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
                strokeLinecap="round"
              />
              <circle cx="9" cy="7" r="4" />
              <path
                d="m16 11 2 2 4-4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </Link>

        <Link
          href="/dashboard/scores"
          className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4 transition hover:border-emerald-500/40"
        >
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Skor Perlu Validasi
            </p>
            <p className="mt-2.5 text-[30px] font-bold leading-none tabular-nums text-emerald-400">
              {totalSkorPerluCek}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              {totalMatchLive > 0
                ? `${totalMatchLive} match sedang live`
                : "live atau ada bukti skor"}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path
                d="M9 12l2 2 4-4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </span>
        </Link>

        <Link
          href="/dashboard/verifications"
          className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4 transition hover:border-indigo-400/40"
        >
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Tim Disetujui
            </p>
            <p className="mt-2.5 text-[30px] font-bold leading-none tabular-nums text-white">
              {totalTimApproved}
            </p>
            <p className="mt-2 text-[11.5px] text-slate-500">
              {totalSlotAktif > 0
                ? `dari ${totalSlotAktif} slot aktif`
                : "peserta siap bertanding"}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-300">
            <svg
              className="h-[18px] w-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            >
              <path
                d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"
                strokeLinecap="round"
              />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" strokeLinecap="round" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
            </svg>
          </span>
        </Link>
      </section>

      {/* Sorotan Turnamen Prioritas */}
      {!turnamenUtama ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-[#0E1626]/70 px-6 py-16 text-center">
          <h2 className="text-[17px] font-bold text-white">
            Belum ada turnamen yang dibuat
          </h2>
          <p className="mt-1 text-[13px] text-slate-400">
            Buat turnamen pertamamu supaya pendaftaran, bracket, dan validasi
            skor mulai terisi otomatis.
          </p>
          <Link
            href="/dashboard/tournaments/new"
            className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
          >
            + Turnamen Baru
          </Link>
        </section>
      ) : (
        (() => {
          const meta = META_STATUS[turnamenUtama.status] ?? META_STATUS.draft;
          const approved = approvedTimPerTurnamen.get(turnamenUtama.id) ?? 0;
          const pending = pendingTimPerTurnamen.get(turnamenUtama.id) ?? 0;
          const totalMatch = matchNonByePerTurnamen.get(turnamenUtama.id) ?? 0;
          const selesaiMatch =
            matchSelesaiPerTurnamen.get(turnamenUtama.id) ?? 0;
          const perluSkor = skorPerluCekPerTurnamen.get(turnamenUtama.id) ?? 0;
          const persenTim =
            turnamenUtama.max_teams > 0
              ? Math.min(
                  100,
                  Math.round((approved / turnamenUtama.max_teams) * 100)
                )
              : 0;
          const persenMatch =
            totalMatch > 0
              ? Math.min(100, Math.round((selesaiMatch / totalMatch) * 100))
              : 0;

          return (
            <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#101C31] via-[#0E1626] to-[#0B1220] p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Turnamen Sorotan
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${meta.titik}`}
                      />
                      {meta.label}
                    </span>
                  </div>

                  <h2 className="truncate text-[22px] font-bold tracking-tight text-white">
                    {turnamenUtama.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-slate-400">
                    <span className="text-slate-500">
                      dawndesk.id/t/{turnamenUtama.slug}
                    </span>
                    <span>•</span>
                    <span className="text-cyan-200">
                      {formatBertingkat(turnamenUtama)}
                    </span>
                    <span>•</span>
                    <span>{formatWibTanggal(turnamenUtama.start_date)}</span>
                    <span>•</span>
                    <span>Biaya {formatBiaya(turnamenUtama.entry_fee)}</span>
                    <span>•</span>
                    <span>
                      Hadiah{" "}
                      <span className="font-semibold text-[#F59E0B]">
                        {formatHadiah(turnamenUtama.prize_pool)}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/dashboard/verifications?tournamentId=${turnamenUtama.id}`}
                    className={`rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition ${
                      pending > 0
                        ? "border-amber-500/50 bg-amber-500/15 text-[#F59E0B] hover:bg-amber-500/25"
                        : "border-slate-700 bg-[#080F1D] text-slate-200 hover:border-[#00DCFF]/50 hover:text-[#00DCFF]"
                    }`}
                  >
                    Verifikasi Tim ({pending})
                  </Link>
                  <Link
                    href={`/dashboard/schedule?tournamentId=${turnamenUtama.id}`}
                    className="rounded-xl border border-slate-700 bg-[#080F1D] px-3.5 py-2 text-[12px] font-semibold text-slate-200 transition hover:border-[#00DCFF]/50 hover:text-[#00DCFF]"
                  >
                    Jadwal &amp; Bracket
                  </Link>
                  <Link
                    href={`/dashboard/scores?tournamentId=${turnamenUtama.id}`}
                    className="rounded-xl bg-[#00DCFF] px-3.5 py-2 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300"
                  >
                    Validasi Skor ({perluSkor})
                  </Link>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-5 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800/80 bg-[#080F1D]/70 p-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-slate-400">
                      Kuota Tim Terverifikasi
                    </span>
                    <span className="font-bold tabular-nums text-white">
                      {approved} / {turnamenUtama.max_teams} Tim
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#00DCFF] transition-all"
                      style={{ width: `${persenTim}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800/80 bg-[#080F1D]/70 p-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-slate-400">
                      Progres Pertandingan
                    </span>
                    <span className="font-bold tabular-nums text-white">
                      {totalMatch > 0
                        ? `${selesaiMatch} / ${totalMatch} Match Selesai`
                        : "Bracket belum dibuat"}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{ width: `${persenMatch}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>
          );
        })()
      )}

      {/* 2 Kolom Antrean Kerja */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Kiri: Antrean Verifikasi Tim */}
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-bold text-white">
                Antrean Verifikasi Tim
              </h2>
              <p className="mt-0.5 text-[12px] text-slate-400">
                Pendaftar terbaru yang menunggu persetujuan
              </p>
            </div>
            <Link
              href="/dashboard/verifications"
              className="text-[12px] font-semibold text-[#00DCFF] hover:text-cyan-300"
            >
              Lihat semua →
            </Link>
          </div>

          {antreanTim.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[13.5px] font-semibold text-slate-200">
                Belum ada tim yang menunggu verifikasi
              </p>
              <p className="mt-1 text-[12px] text-slate-500">
                Pendaftar baru bakal otomatis muncul di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {antreanTim.map((p) => {
                const tim = petaTim.get(p.team_id);
                const turnamen = petaTurnamen.get(p.tournament_id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-800/20"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {urlAman(tim?.logo_url) ? (
                        <img
                          src={tim.logo_url}
                          alt={tim.name}
                          className="h-9 w-9 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-[#080F1D] text-[11px] font-bold text-[#00DCFF]">
                          {(tim?.tag || tim?.name || "?")
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-white">
                          {tim?.name ?? "Tim"}{" "}
                          {tim?.tag ? (
                            <span className="text-[11.5px] text-slate-400">
                              [{tim.tag}]
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-[11.5px] text-slate-400">
                          {turnamen?.title ?? "Turnamen"} •{" "}
                          {formatWib(p.registered_at)}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/dashboard/verifications?tournamentId=${p.tournament_id}`}
                      className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#F59E0B] transition hover:bg-amber-500/20"
                    >
                      Cek
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kanan: Match Live / Jadwal Terdekat */}
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-bold text-white">
                Match Live &amp; Terdekat
              </h2>
              <p className="mt-0.5 text-[12px] text-slate-400">
                Prioritas pertandingan yang perlu dipantau atau divalidasi
              </p>
            </div>
            <Link
              href="/dashboard/scores"
              className="text-[12px] font-semibold text-[#00DCFF] hover:text-cyan-300"
            >
              Validasi skor →
            </Link>
          </div>

          {antreanMatch.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[13.5px] font-semibold text-slate-200">
                Belum ada match aktif atau terjadwal
              </p>
              <p className="mt-1 text-[12px] text-slate-500">
                Buat bracket di halaman Jadwal &amp; Bracket buat mulai.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {antreanMatch.map(({ match: m, adaBukti, siap }) => {
                const timA = m.team_a_id ? petaTim.get(m.team_a_id) : null;
                const timB = m.team_b_id ? petaTim.get(m.team_b_id) : null;
                const turnamen = petaTurnamen.get(m.tournament_id);
                const totalBabak = totalBabakPerTurnamen.get(m.tournament_id) ?? m.round;
                const labelBabak = `${namaBabak(m.round, totalBabak)} M${m.match_number}`;

                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-800/20"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-cyan-300">
                          {labelBabak}
                        </span>
                        {m.status === "live" ? (
                          <span className="rounded border border-red-500/45 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">
                            LIVE
                          </span>
                        ) : adaBukti ? (
                          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                            Ada Bukti
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            BO{m.best_of ?? 1}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 truncate text-[13px] font-semibold text-white">
                        {timA?.name ?? "TBD"}{" "}
                        <span className="font-normal text-slate-500">vs</span>{" "}
                        {timB?.name ?? "TBD"}
                      </p>
                      <p className="truncate text-[11.5px] text-slate-400">
                        {turnamen?.title ?? "Turnamen"} •{" "}
                        {formatWib(m.scheduled_at)}
                      </p>
                    </div>

                    <Link
                      href={
                        siap
                          ? `/dashboard/scores?tournamentId=${m.tournament_id}`
                          : `/dashboard/schedule?tournamentId=${m.tournament_id}`
                      }
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition ${
                        m.status === "live" || adaBukti
                          ? "bg-[#00DCFF] text-[#06111F] hover:bg-cyan-300"
                          : "border border-slate-700 bg-[#080F1D] text-slate-200 hover:border-[#00DCFF]/50 hover:text-[#00DCFF]"
                      }`}
                    >
                      {siap ? "Skor" : "Jadwal"}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Daftar Ringkas Turnamen */}
      {listTurnamen.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
            <h2 className="text-[15px] font-bold text-white">
              Semua Turnamen Terbaru
            </h2>
            <Link
              href="/dashboard/tournaments"
              className="text-[12px] font-semibold text-[#00DCFF] hover:text-cyan-300"
            >
              Kelola semua →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-800 bg-[#131C30]/60 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3">Turnamen</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Tim Lolos</th>
                  <th className="px-4 py-3 text-center">Verif</th>
                  <th className="px-4 py-3 text-center">Cek Skor</th>
                  <th className="px-5 py-3 text-right">Pintasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {listTurnamen.slice(0, 5).map((t) => {
                  const meta = META_STATUS[t.status] ?? META_STATUS.draft;
                  const approved = approvedTimPerTurnamen.get(t.id) ?? 0;
                  const pending = pendingTimPerTurnamen.get(t.id) ?? 0;
                  const skorCek = skorPerluCekPerTurnamen.get(t.id) ?? 0;

                  return (
                    <tr key={t.id} className="hover:bg-slate-800/20">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-white">{t.title}</p>
                        <p className="text-[11.5px] text-slate-500">
                          {formatBertingkat(t)} • {formatWibTanggal(t.start_date)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.titik}`}
                          />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums text-slate-200">
                        {approved}/{t.max_teams}
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums">
                        <span
                          className={
                            pending > 0
                              ? "font-bold text-[#F59E0B]"
                              : "text-slate-500"
                          }
                        >
                          {pending}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums">
                        <span
                          className={
                            skorCek > 0
                              ? "font-bold text-emerald-400"
                              : "text-slate-500"
                          }
                        >
                          {skorCek}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/dashboard/schedule?tournamentId=${t.id}`}
                            className="rounded-lg border border-slate-700 bg-[#080F1D] px-2.5 py-1 text-[11.5px] font-medium text-slate-200 hover:border-[#00DCFF]/50 hover:text-[#00DCFF]"
                          >
                            Bracket
                          </Link>
                          <Link
                            href={`/dashboard/scores?tournamentId=${t.id}`}
                            className="rounded-lg border border-slate-700 bg-[#080F1D] px-2.5 py-1 text-[11.5px] font-medium text-slate-200 hover:border-[#00DCFF]/50 hover:text-[#00DCFF]"
                          >
                            Skor
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}