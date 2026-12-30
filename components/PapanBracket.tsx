"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buatBracketOtomatis,
  hapusBracket,
  mulaiTurnamen,
  simpanJadwalMatch,
  type FormatMatch,
  type ModeUrutan,
  type StatusMatch,
} from "@/app/dashboard/schedule/aksi-jadwal";

export type InfoTurnamenJadwal = {
  id: string;
  title: string;
  slug: string;
  status: string;
  max_teams: number;
  start_date: string;
  early_round_format: FormatMatch;
  semifinal_format: FormatMatch;
  final_format: FormatMatch;
};

export type InfoTimRingkas = {
  id: string;
  name: string;
  tag: string;
  logo_url: string | null;
};

export type PesertaLolos = {
  id: string;
  tournament_id: string;
  team_id: string;
  seed: number | null;
  registered_at: string;
  tim: InfoTimRingkas;
};

export type DataMatch = {
  id: string;
  tournament_id: string;
  round: number;
  match_number: number;
  next_match_id: string | null;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number;
  score_b: number;
  best_of: number;
  winner_id: string | null;
  status: StatusMatch;
  scheduled_at: string | null;
};

type ModeTampil = "bracket" | "daftar";

function urlAman(url: string | null | undefined): url is string {
  if (!url) return false;
  const bersih = url.trim();
  return (
    bersih.startsWith("https://") ||
    bersih.startsWith("http://") ||
    bersih.startsWith("/")
  );
}

function ukuranBracket(jumlahTim: number): number {
  let ukuran = 2;
  while (ukuran < jumlahTim) ukuran *= 2;
  return ukuran;
}

function namaBabak(babak: number, totalBabak: number): string {
  const sisa = totalBabak - babak;
  if (sisa === 0) return "Final";
  if (sisa === 1) return "Semifinal";
  if (sisa === 2) return "Perempat Final";
  if (sisa === 3) return "Babak 16 Besar";
  if (sisa === 4) return "Babak 32 Besar";
  return `Babak ${babak}`;
}

function formatWibPendek(iso: string | null): string {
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

function isoKeInputWib(iso: string | null): string {
  if (!iso) return "";
  const tgl = new Date(iso);
  if (Number.isNaN(tgl.getTime())) return "";
  const bagian = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(tgl);
  const ambil = (tipe: string) =>
    bagian.find((b) => b.type === tipe)?.value ?? "";
  let jam = ambil("hour");
  if (jam === "24") jam = "00";
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}T${jam}:${ambil("minute")}`;
}

function cekMatchBye(m: DataMatch): boolean {
  return (
    m.round === 1 &&
    Boolean(m.team_a_id) !== Boolean(m.team_b_id) &&
    m.status === "completed"
  );
}

const LABEL_STATUS_TURNAMEN: Record<string, string> = {
  draft: "Draf",
  open: "Pendaftaran Buka",
  closed: "Pendaftaran Ditutup",
  ongoing: "Sedang Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

const GAYA_STATUS_MATCH: Record<StatusMatch, { label: string; kelas: string }> = {
  scheduled: {
    label: "Terjadwal",
    kelas: "border-slate-700 bg-slate-800/70 text-slate-300",
  },
  live: {
    label: "Live",
    kelas: "border-red-500/45 bg-red-500/15 text-red-400",
  },
  completed: {
    label: "Selesai",
    kelas: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  },
};

export default function PapanBracket({
  listTurnamen,
  listPeserta,
  listMatch,
  petaTimAwal,
  idAwal,
  pesanError,
}: {
  listTurnamen: InfoTurnamenJadwal[];
  listPeserta: PesertaLolos[];
  listMatch: DataMatch[];
  petaTimAwal: Record<string, InfoTimRingkas>;
  idAwal: string;
  pesanError: string | null;
}) {
  const defaultId =
    idAwal && listTurnamen.some((t) => t.id === idAwal)
      ? idAwal
      : listTurnamen[0]?.id ?? "";

  const [turnamenDipilih, setTurnamenDipilih] = useState(defaultId);
  const [modeTampil, setModeTampil] = useState<ModeTampil>("bracket");

  // Pengaturan generate bracket
  const [modeUrutan, setModeUrutan] = useState<ModeUrutan>("urut");
  const [jedaMenit, setJedaMenit] = useState<string>("90");

  // Status proses & modal
  const [lagiProses, setLagiProses] = useState(false);
  const [bukaReset, setBukaReset] = useState(false);
  const [matchEdit, setMatchEdit] = useState<DataMatch | null>(null);
  const [editWaktu, setEditWaktu] = useState("");
  const [editBo, setEditBo] = useState(1);
  const [editStatus, setEditStatus] = useState<"scheduled" | "live">("scheduled");

  const [notif, setNotif] = useState<{
    jenis: "ok" | "gagal";
    teks: string;
  } | null>(null);

  useEffect(() => {
    if (!notif) return;
    const t = setTimeout(() => setNotif(null), 4000);
    return () => clearTimeout(t);
  }, [notif]);

  useEffect(() => {
    const tekanEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || lagiProses) return;
      if (matchEdit) setMatchEdit(null);
      else if (bukaReset) setBukaReset(false);
    };
    window.addEventListener("keydown", tekanEsc);
    return () => window.removeEventListener("keydown", tekanEsc);
  }, [lagiProses, matchEdit, bukaReset]);

  const turnamenAktif = useMemo(
    () => listTurnamen.find((t) => t.id === turnamenDipilih) ?? null,
    [listTurnamen, turnamenDipilih]
  );

  const timAktif = useMemo(
    () =>
      listPeserta
        .filter((p) => p.tournament_id === turnamenDipilih)
        .sort((a, b) => {
          if (a.seed !== null && b.seed !== null) return a.seed - b.seed;
          if (a.seed !== null) return -1;
          if (b.seed !== null) return 1;
          return (
            new Date(a.registered_at).getTime() -
            new Date(b.registered_at).getTime()
          );
        }),
    [listPeserta, turnamenDipilih]
  );

  const matchAktif = useMemo(
    () =>
      listMatch
        .filter((m) => m.tournament_id === turnamenDipilih)
        .sort((a, b) => a.round - b.round || a.match_number - b.match_number),
    [listMatch, turnamenDipilih]
  );

  const petaBabak = useMemo(() => {
    const total = matchAktif.reduce((maks, m) => Math.max(maks, m.round), 0);
    const kelompok: { babak: number; label: string; matches: DataMatch[] }[] = [];
    for (let r = 1; r <= total; r += 1) {
      kelompok.push({
        babak: r,
        label: namaBabak(r, total),
        matches: matchAktif.filter((m) => m.round === r),
      });
    }
    return { total, kelompok };
  }, [matchAktif]);

  const statistik = useMemo(() => {
    const matchAsli = matchAktif.filter((m) => !cekMatchBye(m));
    const terjadwal = matchAsli.filter((m) => Boolean(m.scheduled_at)).length;
    const skorTerisi = matchAsli.filter((m) => m.status === "completed").length;
    const live = matchAsli.filter((m) => m.status === "live").length;
    return {
      timLolos: timAktif.length,
      totalMatch: matchAsli.length,
      terjadwal,
      skorTerisi,
      live,
    };
  }, [timAktif, matchAktif]);

  function timDariId(id: string | null): InfoTimRingkas | null {
    if (!id) return null;
    return petaTimAwal[id] ?? null;
  }

  function gantiTurnamen(idBaru: string) {
    setTurnamenDipilih(idBaru);
    setMatchEdit(null);
    setBukaReset(false);
  }

  async function prosesBuatBracket() {
    if (!turnamenAktif) return;
    setLagiProses(true);
    try {
      const jedaAngka = jedaMenit === "kosong" ? null : Number(jedaMenit);
      const res = await buatBracketOtomatis({
        idTurnamen: turnamenAktif.id,
        modeUrutan,
        jedaMenit: Number.isFinite(jedaAngka) ? jedaAngka : null,
      });
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal membuat bracket." });
    } finally {
      setLagiProses(false);
    }
  }

  async function prosesMulai() {
    if (!turnamenAktif) return;
    setLagiProses(true);
    try {
      const res = await mulaiTurnamen(turnamenAktif.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal memulai turnamen." });
    } finally {
      setLagiProses(false);
    }
  }

  async function prosesReset() {
    if (!turnamenAktif) return;
    setLagiProses(true);
    try {
      const res = await hapusBracket(turnamenAktif.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setBukaReset(false);
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal mereset bracket." });
    } finally {
      setLagiProses(false);
    }
  }

  function bukaModalEdit(m: DataMatch) {
    setMatchEdit(m);
    setEditWaktu(isoKeInputWib(m.scheduled_at));
    setEditBo(m.best_of || 1);
    setEditStatus(m.status === "live" ? "live" : "scheduled");
  }

  async function kirimEditJadwal() {
    if (!matchEdit) return;
    setLagiProses(true);
    try {
      const res = await simpanJadwalMatch({
        idMatch: matchEdit.id,
        waktuWib: editWaktu,
        bestOf: editBo,
        status: editStatus,
      });
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setMatchEdit(null);
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal nyimpan jadwal." });
    } finally {
      setLagiProses(false);
    }
  }

  function barisTim(
    tim: InfoTimRingkas | null,
    idTim: string | null,
    skor: number,
    match: DataMatch,
    adalahBye: boolean
  ) {
    const menang = Boolean(idTim && match.winner_id && match.winner_id === idTim);
    const kalah = Boolean(
      match.status === "completed" &&
        match.winner_id &&
        idTim &&
        match.winner_id !== idTim
    );

    if (!idTim) {
      return (
        <div className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]">
          <span className="italic text-slate-500">
            {adalahBye ? "BYE (kosong)" : "Menunggu pemenang"}
          </span>
          <span className="text-[11px] tabular-nums text-slate-600">-</span>
        </div>
      );
    }

    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 ${
          menang ? "bg-[#00DCFF]/10" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {urlAman(tim?.logo_url) ? (
            <img
              src={tim.logo_url}
              alt={tim.name}
              className="h-5 w-5 shrink-0 rounded object-cover"
            />
          ) : (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-700 bg-[#080F1D] text-[9px] font-bold text-[#00DCFF]">
              {(tim?.tag || tim?.name || "?").slice(0, 2).toUpperCase()}
            </span>
          )}
          <span
            className={`truncate text-[12px] ${
              menang
                ? "font-bold text-white"
                : kalah
                  ? "text-slate-500"
                  : "font-medium text-slate-200"
            }`}
          >
            {tim?.name ?? "Tim"}{" "}
            {tim?.tag ? (
              <span className="text-[11px] text-slate-400">[{tim.tag}]</span>
            ) : null}
          </span>
        </div>

        <span
          className={`shrink-0 text-[12px] font-bold tabular-nums ${
            menang
              ? "text-[#00DCFF]"
              : kalah
                ? "text-slate-500"
                : "text-slate-300"
          }`}
        >
          {adalahBye ? "W" : match.status === "scheduled" && skor === 0 ? "-" : skor}
        </span>
      </div>
    );
  }

  const slotAuto = timAktif.length >= 2 ? ukuranBracket(timAktif.length) : 0;
  const jumlahByeRencana = slotAuto > 0 ? slotAuto - timAktif.length : 0;
  const bisaBikin =
    turnamenAktif !== null &&
    (turnamenAktif.status === "open" || turnamenAktif.status === "closed") &&
    timAktif.length >= 2;
  const bisaReset =
    turnamenAktif !== null &&
    turnamenAktif.status !== "completed" &&
    turnamenAktif.status !== "cancelled";
  const bisaMulai =
    turnamenAktif !== null &&
    matchAktif.length > 0 &&
    (turnamenAktif.status === "open" || turnamenAktif.status === "closed");

  return (
    <div className="space-y-5">
      {notif && (
        <div
          className={`fixed bottom-5 right-5 z-[70] flex max-w-sm items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] shadow-2xl backdrop-blur ${
            notif.jenis === "ok"
              ? "border-emerald-500/40 bg-[#0A1F1B]/95 text-emerald-300"
              : "border-red-500/40 bg-[#231015]/95 text-red-300"
          }`}
        >
          <span>{notif.teks}</span>
          <button
            type="button"
            onClick={() => setNotif(null)}
            className="cursor-pointer text-xs opacity-80 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Baris atas: pilih turnamen + 3 angka ringkasan */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-2.5">
          {turnamenAktif && (
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-400">
              <Link
                href="/dashboard/tournaments"
                className="transition hover:text-[#00DCFF]"
              >
                Kelola Turnamen
              </Link>
              <span className="text-slate-600">/</span>
              <span className="font-medium text-slate-200">
                {turnamenAktif.title}
              </span>
              <span className="text-slate-600">/</span>
              <span className="text-[#00DCFF]">Jadwal &amp; Bracket</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={turnamenDipilih}
                onChange={(e) => gantiTurnamen(e.target.value)}
                disabled={listTurnamen.length === 0}
                className="h-10 appearance-none rounded-xl border border-slate-700/80 bg-[#0E1626] pl-3.5 pr-9 text-[13px] font-medium text-white outline-none transition focus:border-[#00DCFF] disabled:opacity-50"
              >
                {listTurnamen.length === 0 ? (
                  <option value="">Belum ada turnamen</option>
                ) : (
                  listTurnamen.map((t) => (
                    <option key={t.id} value={t.id} className="bg-[#0E1626]">
                      {t.title}
                    </option>
                  ))
                )}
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

            {turnamenAktif && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0E1626] px-3 py-1 text-[12px] text-slate-300">
                <span>
                  {LABEL_STATUS_TURNAMEN[turnamenAktif.status] ??
                    turnamenAktif.status}
                </span>
                <span>•</span>
                <span className="text-cyan-300">
                  {turnamenAktif.early_round_format.toUpperCase()} →{" "}
                  {turnamenAktif.semifinal_format.toUpperCase()} →{" "}
                  {turnamenAktif.final_format.toUpperCase()}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-800 rounded-2xl border border-slate-800 bg-[#0E1626]">
          <div className="px-5 py-3.5 text-left">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Tim Lolos
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#00DCFF]">
              {statistik.timLolos}
            </p>
          </div>
          <div className="px-5 py-3.5 text-left">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Total Match
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-white">
              {statistik.totalMatch}
            </p>
          </div>
          <div className="px-5 py-3.5 text-left">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Terjadwal
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#F59E0B]">
              {statistik.terjadwal}
            </p>
          </div>
        </div>
      </section>

      {pesanError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
          Gagal memuat data bracket: {pesanError}
        </div>
      )}

      {listTurnamen.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-[#0E1626]/70 px-6 py-16 text-center">
          <h3 className="text-[16px] font-semibold text-white">
            Belum ada turnamen
          </h3>
          <p className="mt-1 text-[13px] text-slate-400">
            Bikin turnamen dulu buat mulai nyusun bracket dan jadwal.
          </p>
          <Link
            href="/dashboard/tournaments/new"
            className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
          >
            + Turnamen Baru
          </Link>
        </section>
      ) : matchAktif.length === 0 && turnamenAktif ? (
        /* Panel buat bracket otomatis */
        <section className="rounded-2xl border border-slate-800 bg-[#0E1626] p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-[17px] font-bold text-white">
                Siapkan Bracket Single Elimination
              </h2>
              <p className="mt-1 text-[13px] text-slate-400">
                Ukuran bracket menyesuaikan otomatis dengan jumlah tim yang
                sudah terverifikasi.
              </p>
            </div>
            <Link
              href={`/dashboard/verifications?tournamentId=${turnamenAktif.id}`}
              className="w-fit rounded-xl border border-slate-700 bg-[#080F1D] px-4 py-2 text-[12.5px] font-semibold text-slate-200 transition hover:border-[#00DCFF]/60 hover:text-[#00DCFF]"
            >
              Cek Verifikasi Tim ({timAktif.length})
            </Link>
          </div>

          {turnamenAktif.status === "open" && (
            <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-[12.5px] text-amber-200">
              Turnamen masih berstatus <b>Pendaftaran Buka</b>. Kalau bracket
              langsung dibuat sekarang, status tim yang terverifikasi bakal
              kekunci kecuali bracket direset.
            </div>
          )}

          {timAktif.length < 2 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-700 bg-[#080F1D] px-6 py-12 text-center">
              <p className="text-[14px] font-semibold text-white">
                Minimal butuh 2 tim terverifikasi (sekarang baru {timAktif.length})
              </p>
              <p className="mt-1 text-[12.5px] text-slate-400">
                Setujui minimal 2 tim dulu di halaman Verifikasi Tim sebelum
                membuat bracket.
              </p>
              <Link
                href={`/dashboard/verifications?tournamentId=${turnamenAktif.id}`}
                className="mt-4 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
              >
                Buka Verifikasi Tim
              </Link>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
              {/* Daftar tim lolos */}
              <div className="rounded-xl border border-slate-800 bg-[#080F1D] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-white">
                    Tim Siap Masuk Bracket ({timAktif.length})
                  </p>
                  <p className="text-[12px] text-slate-400">
                    Slot otomatis:{" "}
                    <span className="font-semibold text-[#00DCFF]">
                      {slotAuto}
                    </span>
                    {jumlahByeRencana > 0 ? (
                      <>
                        {" "}
                        •{" "}
                        <span className="font-semibold text-[#F59E0B]">
                          {jumlahByeRencana} BYE
                        </span>
                      </>
                    ) : (
                      " • Pas tanpa BYE"
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {timAktif.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#0E1626] px-3 py-2"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 text-[11px] font-bold tabular-nums text-slate-300">
                        {p.seed ?? idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-white">
                          {p.tim.name}{" "}
                          <span className="text-slate-400">[{p.tim.tag}]</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Opsi generate */}
              <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-800 bg-[#080F1D] p-4">
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-[12px] font-semibold text-slate-300">
                      Urutan Bagan
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setModeUrutan("urut")}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-[12px] font-semibold transition ${
                          modeUrutan === "urut"
                            ? "border-[#00DCFF]/60 bg-[#00DCFF]/15 text-[#00DCFF]"
                            : "border-slate-700 bg-[#0E1626] text-slate-400 hover:text-white"
                        }`}
                      >
                        Sesuai Urutan
                      </button>
                      <button
                        type="button"
                        onClick={() => setModeUrutan("acak")}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-[12px] font-semibold transition ${
                          modeUrutan === "acak"
                            ? "border-[#00DCFF]/60 bg-[#00DCFF]/15 text-[#00DCFF]"
                            : "border-slate-700 bg-[#0E1626] text-slate-400 hover:text-white"
                        }`}
                      >
                        Acak Bracket
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="jeda-jadwal"
                      className="mb-2 block text-[12px] font-semibold text-slate-300"
                    >
                      Jadwal Awal Otomatis
                    </label>
                    <select
                      id="jeda-jadwal"
                      value={jedaMenit}
                      onChange={(e) => setJedaMenit(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-700 bg-[#0E1626] px-3 text-[12.5px] text-white outline-none focus:border-[#00DCFF]"
                    >
                      <option value="60">Tiap 60 menit dari tgl mulai</option>
                      <option value="90">Tiap 90 menit dari tgl mulai</option>
                      <option value="120">Tiap 120 menit dari tgl mulai</option>
                      <option value="kosong">Kosongkan, atur manual nanti</option>
                    </select>
                  </div>

                  <p className="text-[11.5px] leading-relaxed text-slate-500">
                    Jika jumlah tim bukan 4/8/16/32, seed teratas otomatis
                    dapat BYE dan langsung masuk babak berikutnya.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!bisaBikin || lagiProses}
                  onClick={prosesBuatBracket}
                  className="w-full cursor-pointer rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {lagiProses ? "Membuat Bracket..." : "Buat Bracket Otomatis"}
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        /* Papan bracket & daftar jadwal */
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-800 px-5 py-4 lg:flex-row lg:items-center">
            <div className="inline-flex w-fit items-center rounded-xl border border-slate-800 bg-[#080F1D] p-1">
              <button
                type="button"
                onClick={() => setModeTampil("bracket")}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                  modeTampil === "bracket"
                    ? "bg-[#00DCFF]/15 text-[#00DCFF]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Pohon Bracket
              </button>
              <button
                type="button"
                onClick={() => setModeTampil("daftar")}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                  modeTampil === "daftar"
                    ? "bg-[#00DCFF]/15 text-[#00DCFF]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Daftar Jadwal
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {bisaMulai && (
                <button
                  type="button"
                  disabled={lagiProses}
                  onClick={prosesMulai}
                  className="cursor-pointer rounded-lg bg-emerald-500 px-3.5 py-2 text-[12px] font-bold text-[#051811] transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  Mulai Turnamen
                </button>
              )}
              {bisaReset && (
                <button
                  type="button"
                  disabled={lagiProses}
                  onClick={() => setBukaReset(true)}
                  className="cursor-pointer rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-[12px] font-semibold text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  Reset Bracket
                </button>
              )}
            </div>
          </div>

          {modeTampil === "bracket" ? (
            <div className="overflow-x-auto bg-[#080F1D]/60 p-5">
              <div className="flex min-w-max items-stretch">
                {petaBabak.kelompok.map((grp, rIdx) => {
                  const adalahAkhir = rIdx === petaBabak.total - 1;
                  const adalahAwal = rIdx === 0;
                  return (
                    <div
                      key={grp.babak}
                      className="flex w-[290px] shrink-0 flex-col"
                    >
                      {/* Header babak sejajar semua kolom */}
                      <div
                        className={`mb-3 flex h-8 items-center justify-between px-1 ${
                          adalahAwal ? "pr-5" : adalahAkhir ? "pl-4" : "pl-4 pr-5"
                        }`}
                      >
                        <span className="rounded-md border border-slate-700/80 bg-[#0E1626] px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-wider text-cyan-300">
                          {grp.label}
                        </span>
                        <span className="text-[11px] tabular-nums text-slate-500">
                          {grp.matches.length} match
                        </span>
                      </div>

                      {/* Baris kartu + garis penghubung */}
                      <div className="flex flex-1 flex-col">
                        {grp.matches.map((m, mIdx) => {
                          const adalahBye = cekMatchBye(m);
                          const badge = GAYA_STATUS_MATCH[m.status];
                          const timA = timDariId(m.team_a_id);
                          const timB = timDariId(m.team_b_id);

                          return (
                            <div
                              key={m.id}
                              className={`relative flex flex-1 items-center py-2.5 ${
                                adalahAwal
                                  ? "pr-5"
                                  : adalahAkhir
                                    ? "pl-4"
                                    : "pl-4 pr-5"
                              }`}
                            >
                              {/* Garis masuk dari babak sebelumnya */}
                              {!adalahAwal && (
                                <span className="pointer-events-none absolute left-0 top-1/2 h-px w-4 bg-slate-700" />
                              )}

                              {/* Kartu match */}
                              <div
                                className={`w-full overflow-hidden rounded-xl border bg-[#0E1626] transition ${
                                  m.status === "live"
                                    ? "border-red-500/50 shadow-[0_0_16px_rgba(239,68,68,0.12)]"
                                    : adalahBye
                                      ? "border-slate-800/70 opacity-85"
                                      : "border-slate-800 hover:border-slate-600"
                                }`}
                              >
                                <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#131C30]/60 px-3 py-1.5">
                                  <span className="text-[10.5px] font-bold tabular-nums text-slate-400">
                                    M{m.match_number} • BO{m.best_of}
                                  </span>
                                  {adalahBye ? (
                                    <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                      BYE
                                    </span>
                                  ) : (
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.kelas}`}
                                    >
                                      {badge.label}
                                    </span>
                                  )}
                                </div>

                                <div className="divide-y divide-slate-800/80">
                                  {barisTim(timA, m.team_a_id, m.score_a, m, adalahBye)}
                                  {barisTim(timB, m.team_b_id, m.score_b, m, adalahBye)}
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 bg-[#0B1220] px-3 py-1.5">
                                  <span className="truncate text-[10.5px] tabular-nums text-slate-400">
                                    {adalahBye
                                      ? "Otomatis lolos"
                                      : formatWibPendek(m.scheduled_at)}
                                  </span>
                                  {m.status !== "completed" && (
                                    <button
                                      type="button"
                                      onClick={() => bukaModalEdit(m)}
                                      className="shrink-0 cursor-pointer text-[11px] font-semibold text-[#00DCFF] hover:text-cyan-300"
                                    >
                                      Atur
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Garis keluar ke babak berikutnya */}
                              {!adalahAkhir && (
                                <>
                                  <span className="pointer-events-none absolute right-0 top-1/2 h-px w-5 bg-slate-700" />
                                  {mIdx % 2 === 0 ? (
                                    <span className="pointer-events-none absolute bottom-0 right-0 top-1/2 w-px bg-slate-700" />
                                  ) : (
                                    <span className="pointer-events-none absolute bottom-1/2 right-0 top-0 w-px bg-slate-700" />
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Tampilan daftar jadwal */
            <div className="divide-y divide-slate-800">
              {petaBabak.kelompok.map((grp) => (
                <div key={grp.babak} className="p-5">
                  <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-cyan-300">
                    {grp.label}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#080F1D]">
                    <table className="w-full min-w-[700px] border-collapse text-left text-[12.5px]">
                      <thead>
                        <tr className="border-b border-slate-800 bg-[#131C30]/60 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-2.5">Match</th>
                          <th className="px-4 py-2.5">Pertandingan</th>
                          <th className="px-3 py-2.5 text-center">Format</th>
                          <th className="px-4 py-2.5">Jadwal (WIB)</th>
                          <th className="px-3 py-2.5 text-center">Status</th>
                          <th className="px-4 py-2.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {grp.matches.map((m) => {
                          const adalahBye = cekMatchBye(m);
                          const timA = timDariId(m.team_a_id);
                          const timB = timDariId(m.team_b_id);
                          const badge = GAYA_STATUS_MATCH[m.status];

                          return (
                            <tr key={m.id} className="hover:bg-slate-800/20">
                              <td className="px-4 py-3 font-semibold tabular-nums text-slate-300">
                                M{m.match_number}
                              </td>
                              <td className="px-4 py-3 text-white">
                                <span className="font-semibold">
                                  {timA ? `${timA.name} [${timA.tag}]` : adalahBye ? "BYE" : "TBD"}
                                </span>
                                <span className="mx-2 text-slate-500">vs</span>
                                <span className="font-semibold">
                                  {timB ? `${timB.name} [${timB.tag}]` : adalahBye ? "BYE" : "TBD"}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span className="rounded-md border border-slate-700 bg-[#0E1626] px-2 py-0.5 text-[11px] font-semibold text-cyan-200">
                                  BO{m.best_of}
                                </span>
                              </td>
                              <td className="px-4 py-3 tabular-nums text-slate-300">
                                {adalahBye
                                  ? "Otomatis lolos"
                                  : formatWibPendek(m.scheduled_at)}
                              </td>
                              <td className="px-3 py-3 text-center">
                                {adalahBye ? (
                                  <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                                    BYE
                                  </span>
                                ) : (
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.kelas}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                {m.status === "completed" ? (
                                  <span className="text-[11.5px] text-slate-500">
                                    Terkunci
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => bukaModalEdit(m)}
                                    className="cursor-pointer rounded-lg border border-slate-700 bg-[#0E1626] px-3 py-1 text-[11.5px] font-semibold text-slate-200 transition hover:border-[#00DCFF]/60 hover:text-[#00DCFF]"
                                  >
                                    Atur Jadwal
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal atur jadwal match */}
      {matchEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !lagiProses && setMatchEdit(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0E1626] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-white">
              Atur Jadwal — {namaBabak(matchEdit.round, petaBabak.total)} M
              {matchEdit.match_number}
            </h3>
            <p className="mt-1 text-[12.5px] text-slate-400">
              {timDariId(matchEdit.team_a_id)?.name ?? "TBD"} vs{" "}
              {timDariId(matchEdit.team_b_id)?.name ?? "TBD"}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="input-waktu-match"
                    className="text-[12px] font-semibold text-slate-300"
                  >
                    Tanggal &amp; Jam (WIB)
                  </label>
                  {editWaktu && (
                    <button
                      type="button"
                      onClick={() => setEditWaktu("")}
                      className="cursor-pointer text-[11px] text-slate-400 hover:text-red-400"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
                <input
                  id="input-waktu-match"
                  type="datetime-local"
                  value={editWaktu}
                  onChange={(e) => setEditWaktu(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-700 bg-[#080F1D] px-3 text-[13px] text-white outline-none focus:border-[#00DCFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="select-bo"
                    className="mb-1.5 block text-[12px] font-semibold text-slate-300"
                  >
                    Format Match
                  </label>
                  <select
                    id="select-bo"
                    value={editBo}
                    onChange={(e) => setEditBo(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-slate-700 bg-[#080F1D] px-3 text-[13px] text-white outline-none focus:border-[#00DCFF]"
                  >
                    <option value={1}>BO1</option>
                    <option value={3}>BO3</option>
                    <option value={5}>BO5</option>
                    <option value={7}>BO7</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="select-status-match"
                    className="mb-1.5 block text-[12px] font-semibold text-slate-300"
                  >
                    Status Match
                  </label>
                  <select
                    id="select-status-match"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as "scheduled" | "live")
                    }
                    className="h-10 w-full rounded-xl border border-slate-700 bg-[#080F1D] px-3 text-[13px] text-white outline-none focus:border-[#00DCFF]"
                  >
                    <option value="scheduled">Terjadwal</option>
                    <option
                      value="live"
                      disabled={!matchEdit.team_a_id || !matchEdit.team_b_id}
                    >
                      Live
                    </option>
                  </select>
                </div>
              </div>
              <p className="text-[11.5px] text-slate-500">
                Status <b>Selesai</b> dan skor akhir diatur di halaman Validasi
                Skor.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={lagiProses}
                onClick={() => setMatchEdit(null)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={lagiProses}
                onClick={kirimEditJadwal}
                className="cursor-pointer rounded-xl bg-[#00DCFF] px-4 py-2 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:opacity-60"
              >
                {lagiProses ? "Menyimpan..." : "Simpan Jadwal"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal konfirmasi reset bracket */}
      {bukaReset && turnamenAktif && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !lagiProses && setBukaReset(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0E1626] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-white">Reset Bracket?</h3>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              Semua match dan jadwal di{" "}
              <span className="font-semibold text-white">
                {turnamenAktif.title}
              </span>{" "}
              bakal dihapus supaya kamu bisa bikin ulang bracket.
            </p>
            {(statistik.skorTerisi > 0 || statistik.live > 0) && (
              <p className="mt-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
                Perhatian: ada {statistik.skorTerisi} match selesai dan{" "}
                {statistik.live} match live yang ikut kehapus.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={lagiProses}
                onClick={() => setBukaReset(false)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={lagiProses}
                onClick={prosesReset}
                className="cursor-pointer rounded-xl bg-red-500 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-red-400 disabled:opacity-60"
              >
                {lagiProses ? "Mereset..." : "Ya, Reset"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}