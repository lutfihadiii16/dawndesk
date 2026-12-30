"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  deleteTournament,
  updateTournamentStatus,
  type MatchFormat,
  type TournamentStatus,
} from "@/app/dashboard/tournaments/actions";

export type TournamentRow = {
  id: string;
  organizer_id: string;
  title: string;
  slug: string;
  game_mode: string;
  early_round_format: MatchFormat;
  semifinal_format: MatchFormat;
  final_format: MatchFormat;
  description: string | null;
  rules: string | null;
  banner_url: string | null;
  prize_pool: string | null;
  entry_fee: number;
  max_teams: number;
  format_type: string;
  status: TournamentStatus;
  registration_deadline: string | null;
  start_date: string;
  created_at: string;
  updated_at: string;
};

const STATUS_META: Record<
  TournamentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  draft: {
    label: "Draf",
    badgeClass: "border-slate-600/50 bg-slate-500/15 text-slate-300",
    dotClass: "bg-slate-400",
  },
  open: {
    label: "Pendaftaran Buka",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-400",
    dotClass: "bg-emerald-400",
  },
  closed: {
    label: "Pendaftaran Ditutup",
    badgeClass: "border-indigo-400/40 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
  },
  ongoing: {
    label: "Sedang Berlangsung",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-400",
    dotClass: "bg-amber-400",
  },
  completed: {
    label: "Selesai",
    badgeClass: "border-slate-600/60 bg-slate-700/30 text-slate-300",
    dotClass: "bg-slate-400",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "border-red-500/35 bg-red-500/15 text-red-400",
    dotClass: "bg-red-400",
  },
};

const MATCH_FORMAT_LABEL: Record<MatchFormat, string> = {
  bo1: "BO1",
  bo3: "BO3",
  bo5: "BO5",
};

function formatMatchSchedule(t: TournamentRow): string {
  const early = MATCH_FORMAT_LABEL[t.early_round_format] ?? "BO1";
  const semi = MATCH_FORMAT_LABEL[t.semifinal_format] ?? "BO3";
  const final = MATCH_FORMAT_LABEL[t.final_format] ?? "BO5";

  if (t.max_teams === 4) {
    return semi === final ? `Semua ${semi}` : `Semi ${semi} → Final ${final}`;
  }

  if (early === semi && semi === final) {
    return `Semua ${early}`;
  }

  return `Awal ${early} → Semi ${semi} → Final ${final}`;
}

function formatDateWIB(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  );
}

function formatFee(fee: number): string {
  if (!fee || fee <= 0) return "Gratis";
  return `Rp ${fee.toLocaleString("id-ID")}`;
}

function formatPrize(prize: string | null): string {
  if (!prize) return "-";
  const trimmed = prize.trim();
  if (!trimmed) return "-";
  return /^rp/i.test(trimmed) ? trimmed : `Rp ${trimmed}`;
}

export default function TournamentsManager({
  tournaments,
  currentUserId,
  pendingCountsByTournament = {},
  pendingScoreCountsByTournament = {},
  loadError,
}: {
  tournaments: TournamentRow[];
  currentUserId: string;
  pendingCountsByTournament?: Record<string, number>;
  pendingScoreCountsByTournament?: Record<string, number>;
  loadError: string | null;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TournamentStatus>(
    "all"
  );
  const [deleteTarget, setDeleteTarget] = useState<TournamentRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleting]);

  const activeCount = useMemo(
    () =>
      tournaments.filter(
        (t) =>
          t.status === "open" ||
          t.status === "closed" ||
          t.status === "ongoing"
      ).length,
    [tournaments]
  );

  const totalPendingCount = useMemo(
    () =>
      Object.values(pendingCountsByTournament).reduce(
        (sum, count) => sum + count,
        0
      ),
    [pendingCountsByTournament]
  );

  const totalPendingScoreCount = useMemo(
    () =>
      Object.values(pendingScoreCountsByTournament).reduce(
        (sum, count) => sum + count,
        0
      ),
    [pendingScoreCountsByTournament]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tournaments.filter((t) => {
      const matchStatus = statusFilter === "all" || t.status === statusFilter;
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [tournaments, search, statusFilter]);

  async function handleCloseRegistration(t: TournamentRow) {
    setTogglingId(t.id);
    try {
      const res = await updateTournamentStatus(t.id, "closed");
      if (!res.ok) {
        setToast({ type: "error", text: res.error });
      } else {
        setToast({ type: "success", text: res.message });
      }
    } catch {
      setToast({ type: "error", text: "Gagal menutup pendaftaran." });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteTournament(deleteTarget.id);
      if (!res.ok) {
        setToast({ type: "error", text: res.error });
      } else {
        setToast({ type: "success", text: res.message });
      }
      setDeleteTarget(null);
    } catch {
      setToast({ type: "error", text: "Gagal menghapus turnamen." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] ${
            toast.type === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/35 bg-red-500/10 text-red-300"
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="cursor-pointer text-xs opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
          Gagal memuat data turnamen: {loadError}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4">
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Turnamen Aktif
            </p>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-[30px] font-bold leading-none tabular-nums text-[#00DCFF]">
                {activeCount}
              </span>
              <span className="text-[12.5px] text-slate-400">Turnamen</span>
            </div>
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
        </div>

        <Link
          href="/dashboard/verifications"
          className="flex items-start justify-between rounded-2xl border border-slate-800 bg-[#0E1626] px-5 py-4 transition hover:border-amber-500/40"
        >
          <div>
            <p className="text-[12.5px] font-medium text-slate-400">
              Perlu Verifikasi Tim
            </p>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-[30px] font-bold leading-none tabular-nums text-[#F59E0B]">
                {totalPendingCount}
              </span>
              <span className="text-[12.5px] text-slate-400">Tim</span>
            </div>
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
              Skor Menunggu Validasi
            </p>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-[30px] font-bold leading-none tabular-nums text-emerald-400">
                {totalPendingScoreCount}
              </span>
              <span className="text-[12.5px] text-slate-400">Match</span>
            </div>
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
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-800/70 pb-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari turnamen..."
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#080F1D] pl-9 pr-3 text-[12.5px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF]/60 sm:w-[230px]"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | TournamentStatus)
                }
                className="h-10 w-full appearance-none rounded-xl border border-slate-800 bg-[#080F1D] pl-3.5 pr-9 text-[12.5px] text-slate-200 outline-none transition focus:border-[#00DCFF]/60 sm:w-auto"
              >
                <option value="all" className="bg-[#0E1626]">
                  Semua Status
                </option>
                <option value="draft" className="bg-[#0E1626]">
                  Draf
                </option>
                <option value="open" className="bg-[#0E1626]">
                  Pendaftaran Buka
                </option>
                <option value="closed" className="bg-[#0E1626]">
                  Pendaftaran Ditutup
                </option>
                <option value="ongoing" className="bg-[#0E1626]">
                  Sedang Berlangsung
                </option>
                <option value="completed" className="bg-[#0E1626]">
                  Selesai
                </option>
                <option value="cancelled" className="bg-[#0E1626]">
                  Dibatalkan
                </option>
              </select>
              <svg
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  d="m6 9 6 6 6-6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <span className="inline-flex w-fit items-center rounded-full border border-slate-800 bg-[#0E1626] px-3 py-1 text-[12px] font-medium tabular-nums text-slate-400">
              {filtered.length} turnamen
            </span>
          </div>

          <Link
            href="/dashboard/tournaments/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] shadow-md shadow-cyan-500/15 transition hover:bg-cyan-300"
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
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700/80 bg-[#0E1626]/60 px-6 py-16 text-center">
            <h3 className="text-[16px] font-semibold text-white">
              {tournaments.length === 0
                ? "Belum ada turnamen yang dibuat"
                : "Tidak ada turnamen yang cocok"}
            </h3>
            <p className="mt-1 text-[13px] text-slate-400">
              {tournaments.length === 0
                ? "Mulai dengan membuat turnamen pertamamu menggunakan format Single Elimination."
                : "Coba ubah kata kunci pencarian atau filter status."}
            </p>
            {tournaments.length === 0 && (
              <Link
                href="/dashboard/tournaments/new"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
              >
                <span>+ Turnamen Baru</span>
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filtered.map((t) => {
              const statusInfo = STATUS_META[t.status] ?? STATUS_META.draft;
              const isOwner = t.organizer_id === currentUserId;
              const isToggling = togglingId === t.id;
              const pendingCount = pendingCountsByTournament[t.id] ?? 0;
              const pendingScoreCount =
                pendingScoreCountsByTournament[t.id] ?? 0;
              const hasWorkflowButtons =
                t.status === "open" ||
                t.status === "closed" ||
                t.status === "ongoing" ||
                t.status === "completed";

              return (
                <article
                  key={t.id}
                  className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-[#0E1626] p-5 transition hover:border-slate-700 xl:flex-row xl:items-center"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    {t.banner_url ? (
                      <div className="hidden h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-[#081224] sm:block">
                        <img
                          src={t.banner_url}
                          alt={t.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-gradient-to-br from-[#0F243A] to-[#08111F] text-[#00DCFF] sm:flex">
                        <svg
                          className="h-6 w-6"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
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
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`}
                          />
                          {statusInfo.label}
                        </span>
                        <span className="truncate text-[11.5px] font-medium text-slate-500">
                          dawndesk.id/t/{t.slug}
                        </span>
                      </div>

                      <h3 className="mt-1.5 truncate text-[19px] font-bold tracking-tight text-white">
                        {t.title}
                      </h3>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-slate-700/70 bg-[#080F1D] px-2 py-0.5 text-[11.5px] font-medium text-slate-300">
                          Single Elimination
                        </span>
                        <span className="rounded-md border border-[#00DCFF]/25 bg-[#00DCFF]/5 px-2 py-0.5 text-[11.5px] font-medium text-cyan-200">
                          {formatMatchSchedule(t)}
                        </span>
                        <span className="rounded-md border border-slate-700/70 bg-[#080F1D] px-2 py-0.5 text-[11.5px] font-medium text-slate-300">
                          {t.game_mode || "5v5 Custom Draft Pick"}
                        </span>
                        <span className="rounded-md border border-slate-700/70 bg-[#080F1D] px-2 py-0.5 text-[11.5px] font-medium text-slate-300">
                          Kuota {t.max_teams} Tim
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5 text-slate-500"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <rect x="3" y="4" width="18" height="18" rx="2" />
                            <path d="M16 2v4M8 2v4M3 10h18" />
                          </svg>
                          <span>{formatDateWIB(t.start_date)}</span>
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5 text-slate-500"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                            <path d="M13 5v2M13 17v2M13 11v2" />
                          </svg>
                          <span>
                            Biaya{" "}
                            <span className="font-medium text-slate-200">
                              {formatFee(t.entry_fee)}
                            </span>
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5 text-[#F59E0B]/80"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                          </svg>
                          <span>
                            Hadiah{" "}
                            <span className="font-semibold text-[#F59E0B]">
                              {formatPrize(t.prize_pool)}
                            </span>
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3.5 xl:justify-end xl:border-t-0 xl:pt-0">
                    {t.status === "open" && (
                      <>
                        <Link
                          href={`/dashboard/verifications?tournamentId=${t.id}`}
                          className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-[12px] font-semibold transition ${
                            pendingCount > 0
                              ? "border-amber-500/50 bg-amber-500/15 text-[#F59E0B] hover:bg-amber-500/25"
                              : "border-[#00DCFF]/45 bg-[#00DCFF]/10 text-[#00DCFF] hover:bg-[#00DCFF]/20"
                          }`}
                        >
                          Verifikasi Tim ({pendingCount})
                        </Link>
                        {isOwner && (
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleCloseRegistration(t)}
                            className="cursor-pointer whitespace-nowrap rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-3.5 py-2 text-[12px] font-semibold text-indigo-300 transition hover:bg-indigo-500/25 disabled:opacity-60"
                          >
                            {isToggling ? "Menutup..." : "Tutup Pendaftaran"}
                          </button>
                        )}
                      </>
                    )}

                    {t.status === "closed" && (
                      <>
                        <Link
                          href={`/dashboard/verifications?tournamentId=${t.id}`}
                          className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-[12px] font-semibold transition ${
                            pendingCount > 0
                              ? "border-amber-500/50 bg-amber-500/15 text-[#F59E0B] hover:bg-amber-500/25"
                              : "border-[#00DCFF]/45 bg-[#00DCFF]/10 text-[#00DCFF] hover:bg-[#00DCFF]/20"
                          }`}
                        >
                          Verifikasi Tim ({pendingCount})
                        </Link>
                        <Link
                          href={`/dashboard/schedule?tournamentId=${t.id}`}
                          className="whitespace-nowrap rounded-lg bg-[#00DCFF] px-3.5 py-2 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300"
                        >
                          Atur Bracket &amp; Jadwal
                        </Link>
                      </>
                    )}

                    {t.status === "ongoing" && (
                      <>
                        <Link
                          href={`/dashboard/scores?tournamentId=${t.id}`}
                          className="whitespace-nowrap rounded-lg bg-[#00DCFF] px-3.5 py-2 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300"
                        >
                          Validasi Skor ({pendingScoreCount})
                        </Link>
                        <Link
                          href={`/dashboard/schedule?tournamentId=${t.id}`}
                          className="whitespace-nowrap rounded-lg border border-slate-700 bg-[#131C30] px-3.5 py-2 text-[12px] font-semibold text-slate-200 transition hover:border-slate-500"
                        >
                          Lihat Bracket
                        </Link>
                      </>
                    )}

                    {t.status === "completed" && (
                      <Link
                        href={`/dashboard/scores?tournamentId=${t.id}`}
                        className="whitespace-nowrap rounded-lg border border-slate-700 bg-[#131C30] px-3.5 py-2 text-[12px] font-semibold text-slate-200 transition hover:border-slate-500"
                      >
                        Lihat Hasil Akhir
                      </Link>
                    )}

                    {hasWorkflowButtons && isOwner && (
                      <span className="mx-1 hidden h-6 w-px bg-slate-800 xl:block" />
                    )}

                    {isOwner && (
                      <>
                        <Link
                          href={`/dashboard/tournaments/${t.id}/edit`}
                          className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-[12px] font-semibold transition ${
                            t.status === "draft"
                              ? "bg-[#00DCFF] text-[#06111F] hover:bg-cyan-300"
                              : "border border-slate-700 bg-[#131C30] text-slate-300 hover:border-[#00DCFF]/60 hover:text-[#00DCFF]"
                          }`}
                        >
                          {t.status === "draft" ? "Edit & Terbitkan" : "Edit"}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="cursor-pointer whitespace-nowrap rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-[12px] font-semibold text-red-400 transition hover:bg-red-500/20"
                        >
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0E1626] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-white">
              Hapus Turnamen?
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              Kamu yakin ingin menghapus{" "}
              <span className="font-semibold text-white">
                {deleteTarget.title}
              </span>
              ? Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="cursor-pointer rounded-xl bg-red-500 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-red-400 disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}