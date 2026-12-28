"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  createTournament,
  updateTournament,
  type MatchFormat,
  type TournamentStatus,
} from "@/app/dashboard/tournaments/actions";
import type { TournamentRow } from "@/components/TournamentsManager";

const GAME_MODES = ["5v5 Custom Draft Pick", "5v5 Tournament Mode"] as const;

const MAX_TEAM_OPTIONS = [4, 8, 16, 32, 64] as const;

const MATCH_FORMAT_SHORT: Record<MatchFormat, string> = {
  bo1: "BO1",
  bo3: "BO3",
  bo5: "BO5",
};

function getEarlyRoundLabel(maxTeams: number): string {
  if (maxTeams === 8) return "Babak Awal (Perempat Final)";
  if (maxTeams === 16) return "Babak Awal (16 & 8 Besar)";
  if (maxTeams === 32) return "Babak Awal (32, 16 & 8 Besar)";
  return "Babak Awal (64–8 Besar)";
}

function buildRoundPreview(
  maxTeams: number,
  earlyFormat: MatchFormat,
  semiFormat: MatchFormat,
  finalFormat: MatchFormat
) {
  const rounds: { name: string; matches: number; format: MatchFormat }[] = [];
  let teamsLeft = maxTeams;

  while (teamsLeft >= 2) {
    const matches = teamsLeft / 2;
    let name = `${teamsLeft} Besar`;
    let format: MatchFormat = earlyFormat;

    if (teamsLeft === 2) {
      name = "Final";
      format = finalFormat;
    } else if (teamsLeft === 4) {
      name = "Semifinal";
      format = semiFormat;
    } else if (teamsLeft === 8) {
      name = "Perempat Final";
      format = earlyFormat;
    }

    rounds.push({ name, matches, format });
    teamsLeft = matches;
  }

  return rounds;
}

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function TournamentForm({
  mode,
  initialData,
}: {
  mode: "create" | "edit";
  initialData?: TournamentRow;
}) {
  const router = useRouter();
  const isEdit = mode === "edit" && Boolean(initialData);

  const initialGameMode = GAME_MODES.includes(
    initialData?.game_mode as (typeof GAME_MODES)[number]
  )
    ? (initialData?.game_mode as (typeof GAME_MODES)[number])
    : "5v5 Custom Draft Pick";

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [gameMode, setGameMode] = useState<string>(initialGameMode);
  const [earlyRoundFormat, setEarlyRoundFormat] = useState<MatchFormat>(
    initialData?.early_round_format ?? "bo1"
  );
  const [semifinalFormat, setSemifinalFormat] = useState<MatchFormat>(
    initialData?.semifinal_format ?? "bo3"
  );
  const [finalFormat, setFinalFormat] = useState<MatchFormat>(
    initialData?.final_format ?? "bo5"
  );
  const [maxTeams, setMaxTeams] = useState<number>(initialData?.max_teams ?? 16);
  const [prizePool, setPrizePool] = useState(initialData?.prize_pool ?? "");
  const [entryFee, setEntryFee] = useState(String(initialData?.entry_fee ?? 0));
  const [startDate, setStartDate] = useState(
    toDateTimeLocal(initialData?.start_date ?? null)
  );
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toDateTimeLocal(initialData?.registration_deadline ?? null)
  );
  const [bannerUrl, setBannerUrl] = useState(initialData?.banner_url ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [rules, setRules] = useState(initialData?.rules ?? "");
  const [status, setStatus] = useState<TournamentStatus>(
    initialData?.status ?? "draft"
  );

  const [error, setError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState<
    "draft" | "open" | "save" | null
  >(null);

  const isSubmitting = submittingAction !== null;

  const roundPreview = useMemo(
    () =>
      buildRoundPreview(
        maxTeams,
        earlyRoundFormat,
        semifinalFormat,
        finalFormat
      ),
    [maxTeams, earlyRoundFormat, semifinalFormat, finalFormat]
  );

  const totalMatches = useMemo(
    () => roundPreview.reduce((sum, round) => sum + round.matches, 0),
    [roundPreview]
  );

  async function handleSave(targetAction: "draft" | "open" | "save") {
    setError(null);

    if (title.trim().length < 3) {
      setError("Nama turnamen minimal 3 karakter.");
      return;
    }

    if (!startDate) {
      setError("Jadwal mulai turnamen wajib diisi.");
      return;
    }

    const startObj = new Date(startDate);
    if (Number.isNaN(startObj.getTime())) {
      setError("Format jadwal mulai tidak valid.");
      return;
    }

    let deadlineIso: string | null = null;
    if (registrationDeadline) {
      const dlObj = new Date(registrationDeadline);
      if (Number.isNaN(dlObj.getTime())) {
        setError("Format batas pendaftaran tidak valid.");
        return;
      }
      if (dlObj.getTime() > startObj.getTime()) {
        setError("Batas pendaftaran tidak boleh melewati jadwal mulai.");
        return;
      }
      deadlineIso = dlObj.toISOString();
    }

    const finalStatus: TournamentStatus =
      targetAction === "draft"
        ? "draft"
        : targetAction === "open"
          ? "open"
          : status;

    setSubmittingAction(targetAction);
    try {
      const payload = {
        title,
        slug,
        game_mode: gameMode,
        early_round_format: earlyRoundFormat,
        semifinal_format: semifinalFormat,
        final_format: finalFormat,
        description,
        rules,
        banner_url: bannerUrl,
        prize_pool: prizePool,
        entry_fee: entryFee,
        max_teams: maxTeams,
        status: finalStatus,
        start_date_iso: startObj.toISOString(),
        registration_deadline_iso: deadlineIso,
      };

      const res =
        isEdit && initialData
          ? await updateTournament(initialData.id, payload)
          : await createTournament(payload);

      if (!res.ok) {
        setError(res.error);
        setSubmittingAction(null);
        return;
      }

      router.push("/dashboard/tournaments");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan saat menyimpan turnamen. Coba lagi.");
      setSubmittingAction(null);
    }
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-slate-700/80 bg-[#080F1D] px-3.5 text-[13px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF] disabled:opacity-60";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link
          href="/dashboard/tournaments"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-400 transition hover:text-[#00DCFF]"
        >
          <span>&larr;</span>
          <span>Kembali ke Kelola Turnamen</span>
        </Link>

        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00DCFF]">
          Penyelenggara • Konfigurasi Turnamen
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight text-white">
          {isEdit ? "Edit Turnamen" : "Buat Turnamen Baru"}
        </h1>
        <p className="mt-1 text-[13.5px] text-slate-400">
          Tentukan format bracket Single Elimination, kuota tim, dan jadwal
          pertandingan Mobile Legends sebelum dipublikasikan.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSave(isEdit ? "save" : "open");
        }}
        className="space-y-7 rounded-2xl border border-slate-800 bg-[#0E1626] p-6 sm:p-8"
      >
        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
            {error}
          </div>
        )}

        {/* Bagian 1: Informasi Dasar */}
        <section className="space-y-4">
          <h2 className="border-b border-slate-800 pb-3 text-[16px] font-bold text-white">
            Informasi Dasar
          </h2>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
              Nama Turnamen *
            </label>
            <input
              type="text"
              disabled={isSubmitting}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Dawndesk MLBB Open Cup S5"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Tautan Turnamen (Slug)
              </label>
              <div className="flex h-11 items-center overflow-hidden rounded-xl border border-slate-700/80 bg-[#080F1D] transition focus-within:border-[#00DCFF]">
                <span className="shrink-0 border-r border-slate-800 px-3 text-[12.5px] text-slate-500">
                  dawndesk.id/t/
                </span>
                <input
                  type="text"
                  disabled={isSubmitting}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="mlbb-open-s5 (otomatis jika kosong)"
                  className="h-full w-full bg-transparent px-3 text-[13px] text-white placeholder-slate-500 outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Mode Permainan
              </label>
              <select
                disabled={isSubmitting}
                value={gameMode}
                onChange={(e) => setGameMode(e.target.value)}
                className={inputClass}
              >
                {GAME_MODES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Bagian 2: Format Bracket & Kuota */}
        <section className="space-y-5">
          <h2 className="border-b border-slate-800 pb-3 text-[16px] font-bold text-white">
            Format Bracket &amp; Kuota
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Tipe Bracket
              </label>
              <select
                disabled
                value="single_elimination"
                className="h-11 w-full rounded-xl border border-slate-800 bg-[#131C30]/80 px-3.5 text-[13px] text-slate-300"
              >
                <option value="single_elimination">Single Elimination</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Maksimal Tim *
              </label>
              <select
                disabled={isSubmitting}
                value={maxTeams}
                onChange={(e) => setMaxTeams(Number(e.target.value))}
                className={inputClass}
              >
                {MAX_TEAM_OPTIONS.map((num) => (
                  <option key={num} value={num}>
                    {num} Tim
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Format Pertandingan Default per Babak */}
          <div className="space-y-3 rounded-xl border border-slate-800/90 bg-[#0A1120] p-4">
            <div>
              <p className="text-[13px] font-semibold text-white">
                Format Pertandingan (Default per Babak)
              </p>
              <p className="mt-0.5 text-[12px] text-slate-400">
                {maxTeams === 4
                  ? "Karena slot 4 tim, turnamen langsung dimulai dari Semifinal."
                  : "Otomatis diterapkan saat bagan dibuat. Jika peserta kurang atau ganjil, sistem otomatis menyesuaikan ukuran bagan & BYE."}
              </p>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                maxTeams === 4 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              {maxTeams > 4 && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                    {getEarlyRoundLabel(maxTeams)}
                  </label>
                  <select
                    disabled={isSubmitting}
                    value={earlyRoundFormat}
                    onChange={(e) =>
                      setEarlyRoundFormat(e.target.value as MatchFormat)
                    }
                    className={inputClass}
                  >
                    <option value="bo1">Best of 1 (BO1)</option>
                    <option value="bo3">Best of 3 (BO3)</option>
                    <option value="bo5">Best of 5 (BO5)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                  Semifinal
                </label>
                <select
                  disabled={isSubmitting}
                  value={semifinalFormat}
                  onChange={(e) =>
                    setSemifinalFormat(e.target.value as MatchFormat)
                  }
                  className={inputClass}
                >
                  <option value="bo1">Best of 1 (BO1)</option>
                  <option value="bo3">Best of 3 (BO3)</option>
                  <option value="bo5">Best of 5 (BO5)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                  Final
                </label>
                <select
                  disabled={isSubmitting}
                  value={finalFormat}
                  onChange={(e) =>
                    setFinalFormat(e.target.value as MatchFormat)
                  }
                  className={inputClass}
                >
                  <option value="bo1">Best of 1 (BO1)</option>
                  <option value="bo3">Best of 3 (BO3)</option>
                  <option value="bo5">Best of 5 (BO5)</option>
                </select>
              </div>
            </div>

            {/* Simulasi Alur Babak */}
            <div className="rounded-xl border border-slate-800 bg-[#080F1D]/90 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-slate-200">
                  Simulasi Alur Babak ({maxTeams} Tim • Total {totalMatches}{" "}
                  Match)
                </p>
                <p className="text-[11px] text-slate-500">
                  BO1 = 1 menang • BO3 = 2 menang • BO5 = 3 menang
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {roundPreview.map((round, idx) => (
                  <div key={round.name} className="flex items-center gap-2">
                    <div className="rounded-lg border border-slate-700/80 bg-[#0E1626] px-3 py-2">
                      <p className="text-[11.5px] font-semibold text-white">
                        {round.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {round.matches} match •{" "}
                        <span className="font-semibold text-[#00DCFF]">
                          {MATCH_FORMAT_SHORT[round.format]}
                        </span>
                      </p>
                    </div>
                    {idx < roundPreview.length - 1 && (
                      <span className="text-slate-600">&rarr;</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Total Hadiah (Rp)
              </label>
              <input
                type="text"
                disabled={isSubmitting}
                value={prizePool}
                onChange={(e) => setPrizePool(e.target.value)}
                placeholder="Contoh: 10.000.000"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Biaya Daftar / Tim (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                disabled={isSubmitting}
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                placeholder="0 untuk gratis"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Jadwal Mulai *
              </label>
              <input
                type="datetime-local"
                disabled={isSubmitting}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputClass} [color-scheme:dark]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Batas Pendaftaran (opsional)
              </label>
              <input
                type="datetime-local"
                disabled={isSubmitting}
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
                className={`${inputClass} [color-scheme:dark]`}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                URL Banner (opsional)
              </label>
              <input
                type="text"
                disabled={isSubmitting}
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                placeholder="https://... atau /banner.png"
                className={inputClass}
              />
            </div>
          </div>

          {isEdit && (
            <div className="sm:max-w-[260px]">
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Status Turnamen
              </label>
              <select
                disabled={isSubmitting}
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className={inputClass}
              >
                <option value="draft">Draf</option>
                <option value="open">Pendaftaran Buka</option>
                <option value="closed">Pendaftaran Ditutup</option>
                <option value="ongoing">Sedang Berlangsung</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Deskripsi Singkat (opsional)
              </label>
              <textarea
                rows={4}
                disabled={isSubmitting}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ringkasan informasi turnamen untuk peserta..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#080F1D] px-3.5 py-2.5 text-[13px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF] disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-slate-300">
                Peraturan &amp; Ketentuan (opsional)
              </label>
              <textarea
                rows={4}
                disabled={isSubmitting}
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                placeholder="Terbuka untuk umum. Wajib check-in 30 menit sebelum pertandingan dimulai. Dilarang menggunakan program pihak ketiga atau joki."
                className="w-full rounded-xl border border-slate-700/80 bg-[#080F1D] px-3.5 py-2.5 text-[13px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF] disabled:opacity-60"
              />
            </div>
          </div>
        </section>

        {/* Tombol Bawah */}
        <div className="flex flex-col-reverse items-stretch justify-end gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center">
          {isEdit ? (
            <>
              <Link
                href="/dashboard/tournaments"
                className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-5 py-2.5 text-[13px] font-semibold text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </Link>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave("save")}
                className="rounded-xl bg-[#00DCFF] px-6 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction === "save"
                  ? "Menyimpan..."
                  : "Simpan Perubahan"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave("draft")}
                className="rounded-xl border border-slate-700 bg-[#131C30] px-5 py-2.5 text-[13px] font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction === "draft" ? "Menyimpan..." : "Simpan Draf"}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave("open")}
                className="rounded-xl bg-[#00DCFF] px-6 py-2.5 text-[13px] font-bold uppercase tracking-wide text-[#06111F] shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 disabled:opacity-60 cursor-pointer"
              >
                {submittingAction === "open"
                  ? "Menerbitkan..."
                  : "TERBITKAN TURNAMEN"}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}