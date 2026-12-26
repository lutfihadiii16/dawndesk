import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

const upcomingMatches = [
  { time: "Hari Ini, 16:00", teamA: "RRQ Hoshi", teamB: "ONIC Esports", format: "BO3" },
  { time: "Hari Ini, 18:30", teamA: "EVOS Glory", teamB: "Team Liquid ID", format: "BO3" },
  { time: "Besok, 13:00", teamA: "Alter Ego", teamB: "Bigetron Alpha", format: "BO3" },
];

const verificationQueue = [
  {
    name: "RRQ Sena Academy [RRQ]",
    meta: "Dawndesk MLBB Open Cup S4 • Bukti Transfer",
  },
  {
    name: "Garudaku Esport [GRD]",
    meta: "Dawndesk MLBB Open Cup S4 • Bukti Transfer",
  },
  {
    name: "Evos Nova [EVS]",
    meta: "Dawndesk MLBB Open Cup S4 • Bukti Transfer",
  },
];

function CardIcon({ name }: { name: "trophy" | "shield" | "swords" }) {
  switch (name) {
    case "trophy":
      return (
        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "shield":
      return (
        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "swords":
      return (
        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

function Sparkline({ color }: { color: string }) {
  return (
    <svg
      className="pointer-events-none h-9 w-24 shrink-0 opacity-80"
      viewBox="0 0 100 36"
      fill="none"
    >
      <path
        d="M2 30 C16 29, 22 18, 36 22 C48 25, 56 10, 72 16 C82 20, 90 12, 98 6"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M2 30 C16 29, 22 18, 36 22 C48 25, 56 10, 72 16 C82 20, 90 12, 98 6 L98 36 L2 36 Z"
        fill={color}
        fillOpacity="0.1"
      />
    </svg>
  );
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username")
    .eq("id", user.id)
    .maybeSingle();

  const displayName =
    profile?.full_name ||
    profile?.username ||
    user.email?.split("@")[0] ||
    "Admin Panitia";

  return (
    <div className="space-y-5">
      {/* Row 1: Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626] px-7 py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_right,rgba(0,220,255,0.22),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-2/5 opacity-25 [background-image:linear-gradient(to_right,#00DCFF_1px,transparent_1px),linear-gradient(to_bottom,#00DCFF_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <h1 className="text-[26px] font-bold tracking-tight text-white sm:text-[28px]">
            Selamat Datang, {displayName}!
          </h1>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#00DCFF]/30 bg-[#071829]/80 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#00DCFF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00DCFF]" />
            Dawndesk Esports
          </span>
        </div>
      </section>

      {/* Row 2: 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626] p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-[#00DCFF]">
              <CardIcon name="trophy" />
            </div>
            <div className="min-w-0">
              <p className="text-[28px] font-bold leading-none text-white">3</p>
              <p className="mt-1.5 text-[13px] font-medium text-slate-300">
                Turnamen Aktif
              </p>
              <p className="mt-1 text-[12px] text-[#00DCFF]">+1 bulan ini</p>
            </div>
          </div>
          <div className="mt-1 flex justify-end">
            <Sparkline color="#00DCFF" />
          </div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626] p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-[#F59E0B]">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[28px] font-bold leading-none text-[#F59E0B]">
                4 Tim
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-slate-300">
                Menunggu Verifikasi
              </p>
              <p className="mt-1 text-[12px] text-amber-400">Perlu ditinjau</p>
            </div>
          </div>
          <div className="mt-1 flex justify-end">
            <Sparkline color="#F59E0B" />
          </div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626] p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-[#00DCFF]">
              <CardIcon name="swords" />
            </div>
            <div className="min-w-0">
              <p className="text-[28px] font-bold leading-none text-[#00DCFF]">
                2 Match
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-slate-300">
                Skor Belum Validasi
              </p>
              <p className="mt-1 text-[12px] text-[#00DCFF]">
                Menunggu tindakan
              </p>
            </div>
          </div>
          <div className="mt-1 flex justify-end">
            <Sparkline color="#00DCFF" />
          </div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626] p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-[#10B981]">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="m16 11 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[28px] font-bold leading-none text-[#10B981]">
                40
              </p>
              <p className="mt-1.5 text-[13px] font-medium text-slate-300">
                Total Tim Terdaftar
              </p>
              <p className="mt-1 text-[12px] text-emerald-400">
                +8 minggu ini
              </p>
            </div>
          </div>
          <div className="mt-1 flex justify-end">
            <Sparkline color="#10B981" />
          </div>
        </div>
      </section>

      {/* Row 3: Turnamen Aktif + Jadwal Pertandingan Terdekat */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#0E1626] p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-white">
              <span className="text-[#00DCFF]">
                <CardIcon name="trophy" />
              </span>
              <h2 className="text-[16px] font-semibold">Turnamen Aktif</h2>
            </div>
            <button
              type="button"
              className="text-[13px] font-medium text-[#00DCFF] transition hover:text-cyan-300"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="relative mt-4 flex flex-1 flex-col justify-center overflow-hidden rounded-xl border border-slate-800 bg-[#081224] px-6 py-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_75%_50%,rgba(0,220,255,0.28),transparent_65%)]"
            />
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 top-1/2 h-40 w-40 -translate-y-1/2 text-[#00DCFF]/20"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M18 2H6v2H3a1 1 0 0 0-1 1v2a4 4 0 0 0 4 4h.2A6 6 0 0 0 11 14.92V18H8v2H6v2h12v-2h-2v-2h-3v-3.08A6 6 0 0 0 17.8 11H18a4 4 0 0 0 4-4V5a1 1 0 0 0-1-1h-3V2Zm-12 7a2 2 0 0 1-2-2V6h2v3Zm14-2a2 2 0 0 1-2 2V6h2v1Z" />
            </svg>

            <div className="relative z-10 max-w-[75%]">
              <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-medium text-emerald-400">
                Pendaftaran Buka
              </span>
              <h3 className="mt-3 text-[20px] font-extrabold uppercase tracking-wide text-white">
                Dawndesk MLBB Open Cup S4
              </h3>
              <p className="mt-1 text-[13px] font-medium text-[#F59E0B]">
                Road to Greater Glory
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-slate-300">
              <span>24/32 Tim</span>
              <span className="text-slate-600">•</span>
              <span>27 Des 2026 – 29 Des 2026</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-slate-800 sm:block">
                <div className="h-full w-3/4 rounded-full bg-[#00DCFF]" />
              </div>
              <button
                type="button"
                className="rounded-lg bg-[#00DCFF] px-4 py-2 text-[13px] font-semibold text-[#06111F] transition hover:bg-cyan-300"
              >
                Kelola Turnamen →
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#0E1626] p-5 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-white">
              <span className="text-[#00DCFF]">
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
                </svg>
              </span>
              <h2 className="text-[16px] font-semibold">
                Jadwal Pertandingan Terdekat
              </h2>
            </div>
            <button
              type="button"
              className="shrink-0 text-[13px] font-medium text-[#00DCFF] transition hover:text-cyan-300"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
            {upcomingMatches.map((match) => (
              <div
                key={`${match.time}-${match.teamA}`}
                className="grid grid-cols-[96px_minmax(0,1fr)_44px] items-center gap-3 rounded-xl border border-slate-800/80 bg-[#131C30] px-3.5 py-3.5"
              >
                <span className="text-[11px] font-medium text-slate-300">
                  {match.time}
                </span>
                <div className="flex min-w-0 items-center justify-center gap-2 text-[12.5px] font-semibold text-white">
                  <span className="truncate text-right">{match.teamA}</span>
                  <span className="shrink-0 text-[10px] font-normal uppercase text-slate-400">
                    vs
                  </span>
                  <span className="truncate text-left">{match.teamB}</span>
                </div>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 py-0.5 text-center text-[11px] font-semibold text-[#00DCFF]">
                  {match.format}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Row 4: Antrean Verifikasi Tim + Buat Turnamen Promo */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-[#0E1626] p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-white">
              <span className="text-[#F59E0B]">
                <CardIcon name="shield" />
              </span>
              <h2 className="text-[16px] font-semibold">
                Antrean Verifikasi Tim
              </h2>
            </div>
            <button
              type="button"
              className="text-[13px] font-medium text-[#00DCFF] transition hover:text-cyan-300"
            >
              Lihat Semua →
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {verificationQueue.map((team) => (
              <div
                key={team.name}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#131C30] px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-white">
                    {team.name}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-slate-400">
                    {team.meta}
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-1.5 text-[12px] font-semibold text-[#F59E0B] transition hover:bg-amber-500/20"
                >
                  Tinjau
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex flex-col justify-center overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1628] p-6 xl:col-span-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-3/5 bg-[radial-gradient(circle_at_80%_50%,rgba(0,220,255,0.28),transparent_65%)]"
          />
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 top-1/2 h-48 w-48 -translate-y-1/2 text-[#00DCFF]/20"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M18 2H6v2H3a1 1 0 0 0-1 1v2a4 4 0 0 0 4 4h.2A6 6 0 0 0 11 14.92V18H8v2H6v2h12v-2h-2v-2h-3v-3.08A6 6 0 0 0 17.8 11H18a4 4 0 0 0 4-4V5a1 1 0 0 0-1-1h-3V2Zm-12 7a2 2 0 0 1-2-2V6h2v3Zm14-2a2 2 0 0 1-2 2V6h2v1Z" />
          </svg>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1628] via-[#0B1628]/85 to-transparent"
          />

          <div className="relative z-10 max-w-[78%]">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/15 text-[#00DCFF]">
              <CardIcon name="trophy" />
            </span>
            <h2 className="mt-4 text-[20px] font-bold leading-snug text-white">
              Buat Turnamen Lebih Mudah &amp; Profesional
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              Atur jadwal, slot peserta, dan bracket kompetisi dalam satu
              platform.
            </p>
            <button
              type="button"
              className="mt-5 rounded-lg bg-[#00DCFF] px-4 py-2.5 text-[13px] font-semibold text-[#06111F] transition hover:bg-cyan-300"
            >
              Buat Turnamen Baru →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}