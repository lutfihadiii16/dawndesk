"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  batalkanSkorMatch,
  selesaikanTurnamen,
  simpanSkorMatch,
} from "@/app/dashboard/scores/aksi-cek-skor";

export type StatusMatchSkor = "scheduled" | "live" | "completed";

export type InfoTurnamenSkor = {
  id: string;
  title: string;
  slug: string;
  status: string;
  max_teams: number;
};

export type InfoTimSkor = {
  id: string;
  name: string;
  tag: string;
  logo_url: string | null;
};

export type DataMatchSkor = {
  id: string;
  tournament_id: string;
  round: number;
  match_number: number;
  next_match_id: string | null;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number;
  score_b: number;
  proof_url_a: string | null;
  proof_url_b: string | null;
  match_proof_urls: unknown;
  best_of: number;
  winner_id: string | null;
  status: StatusMatchSkor;
  scheduled_at: string | null;
};

type TabFilter = "antrean" | "siap" | "completed" | "semua";

type ItemBukti = {
  url: string;
  label: string;
};

const BATAS_BARIS = 8;

function urlAman(url: string | null | undefined): url is string {
  if (!url) return false;
  const bersih = url.trim();
  return (
    bersih.startsWith("https://") ||
    bersih.startsWith("http://") ||
    bersih.startsWith("/")
  );
}

function cekAdalahBye(m: DataMatchSkor): boolean {
  return (
    m.round === 1 &&
    Boolean(m.team_a_id) !== Boolean(m.team_b_id) &&
    m.status === "completed"
  );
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

function kumpulkanBukti(
  m: DataMatchSkor,
  timA: InfoTimSkor | null,
  timB: InfoTimSkor | null
): ItemBukti[] {
  const hasil: ItemBukti[] = [];
  const sudahAda = new Set<string>();

  const tambah = (urlMentah: unknown, label: string) => {
    if (typeof urlMentah !== "string") return;
    const bersih = urlMentah.trim();
    if (!urlAman(bersih) || sudahAda.has(bersih)) return;
    sudahAda.add(bersih);
    hasil.push({ url: bersih, label });
  };

  if (m.proof_url_a) {
    tambah(m.proof_url_a, `Bukti ${timA?.tag || "Tim A"}`);
  }
  if (m.proof_url_b) {
    tambah(m.proof_url_b, `Bukti ${timB?.tag || "Tim B"}`);
  }

  if (Array.isArray(m.match_proof_urls)) {
    m.match_proof_urls.forEach((item, idx) => {
      if (typeof item === "string") {
        tambah(item, `Screenshot #${idx + 1}`);
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const label =
          typeof obj.label === "string" && obj.label.trim()
            ? obj.label.trim()
            : typeof obj.game === "number" || typeof obj.game === "string"
              ? `Game ${obj.game}`
              : `Screenshot #${idx + 1}`;
        tambah(obj.url, label);
      }
    });
  }

  return hasil;
}

const LABEL_STATUS_TURNAMEN: Record<string, string> = {
  draft: "Draf",
  open: "Pendaftaran Buka",
  closed: "Pendaftaran Ditutup",
  ongoing: "Sedang Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

const GAYA_STATUS: Record<StatusMatchSkor, { teks: string; kelas: string }> = {
  scheduled: {
    teks: "Terjadwal",
    kelas: "border-slate-700 bg-slate-800/70 text-slate-300",
  },
  live: {
    teks: "Live",
    kelas: "border-red-500/45 bg-red-500/15 text-red-400",
  },
  completed: {
    teks: "Selesai",
    kelas: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  },
};

export default function PanelCekSkor({
  listTurnamen,
  listMatch,
  petaTim,
  idAwal,
  pesanError,
}: {
  listTurnamen: InfoTurnamenSkor[];
  listMatch: DataMatchSkor[];
  petaTim: Record<string, InfoTimSkor>;
  idAwal: string;
  pesanError: string | null;
}) {
  const defaultId =
    idAwal && listTurnamen.some((t) => t.id === idAwal)
      ? idAwal
      : listTurnamen[0]?.id ?? "";

  const [turnamenDipilih, setTurnamenDipilih] = useState(defaultId);

  const hitungTabAwal = (idT: string): TabFilter => {
    const sesuai = listMatch.filter(
      (m) => m.tournament_id === idT && !cekAdalahBye(m)
    );
    const adaAntrean = sesuai.some((m) => {
      if (m.status === "completed") return false;
      const bukti = kumpulkanBukti(
        m,
        m.team_a_id ? petaTim[m.team_a_id] ?? null : null,
        m.team_b_id ? petaTim[m.team_b_id] ?? null : null
      );
      return m.status === "live" || bukti.length > 0;
    });
    if (adaAntrean) return "antrean";
    if (
      sesuai.some(
        (m) => m.status !== "completed" && m.team_a_id && m.team_b_id
      )
    ) {
      return "siap";
    }
    return "semua";
  };

  const [tabAktif, setTabAktif] = useState<TabFilter>(() =>
    hitungTabAwal(defaultId)
  );
  const [cari, setCari] = useState("");
  const [hal, setHal] = useState(1);

  const [lagiProses, setLagiProses] = useState(false);

  // Modal preview bukti
  const [matchBukti, setMatchBukti] = useState<DataMatchSkor | null>(null);
  const [indeksBukti, setIndeksBukti] = useState(0);

  // Modal input / edit skor
  const [matchInput, setMatchInput] = useState<DataMatchSkor | null>(null);
  const [inputA, setInputA] = useState(0);
  const [inputB, setInputB] = useState(0);
  const [tandaWo, setTandaWo] = useState(false);

  // Modal reset skor
  const [matchReset, setMatchReset] = useState<DataMatchSkor | null>(null);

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
      if (matchReset) setMatchReset(null);
      else if (matchBukti) setMatchBukti(null);
      else if (matchInput) setMatchInput(null);
    };
    window.addEventListener("keydown", tekanEsc);
    return () => window.removeEventListener("keydown", tekanEsc);
  }, [lagiProses, matchReset, matchBukti, matchInput]);

  const turnamenAktif = useMemo(
    () => listTurnamen.find((t) => t.id === turnamenDipilih) ?? null,
    [listTurnamen, turnamenDipilih]
  );

  const matchPerTurnamen = useMemo(
    () =>
      listMatch
        .filter((m) => m.tournament_id === turnamenDipilih && !cekAdalahBye(m))
        .sort((a, b) => a.round - b.round || a.match_number - b.match_number),
    [listMatch, turnamenDipilih]
  );

  const totalBabak = useMemo(
    () =>
      listMatch
        .filter((m) => m.tournament_id === turnamenDipilih)
        .reduce((maks, m) => Math.max(maks, m.round), 0),
    [listMatch, turnamenDipilih]
  );

  const matchFinal = useMemo(
    () => matchPerTurnamen.find((m) => m.next_match_id === null) ?? null,
    [matchPerTurnamen]
  );

  const petaMatchById = useMemo(() => {
    const peta = new Map<string, DataMatchSkor>();
    for (const m of listMatch) peta.set(m.id, m);
    return peta;
  }, [listMatch]);

  function timDariId(id: string | null): InfoTimSkor | null {
    if (!id) return null;
    return petaTim[id] ?? null;
  }

  function daftarBukti(m: DataMatchSkor): ItemBukti[] {
    return kumpulkanBukti(m, timDariId(m.team_a_id), timDariId(m.team_b_id));
  }

  function cekLanjutanTerkunci(m: DataMatchSkor): boolean {
    if (!m.next_match_id) return false;
    const berikut = petaMatchById.get(m.next_match_id);
    if (!berikut) return false;
    return berikut.status === "completed" || berikut.status === "live";
  }

  const hitungan = useMemo(() => {
    let antrean = 0;
    let siap = 0;
    let selesai = 0;
    for (const m of matchPerTurnamen) {
      if (m.status === "completed") {
        selesai += 1;
      } else {
        const adaBukti = daftarBukti(m).length > 0;
        if (m.status === "live" || adaBukti) antrean += 1;
        if (m.team_a_id && m.team_b_id) siap += 1;
      }
    }
    return {
      antrean,
      siap,
      completed: selesai,
      semua: matchPerTurnamen.length,
    };
  }, [matchPerTurnamen, petaTim]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return matchPerTurnamen.filter((m) => {
      if (tabAktif === "antrean") {
        if (m.status === "completed") return false;
        const adaBukti = daftarBukti(m).length > 0;
        if (m.status !== "live" && !adaBukti) return false;
      } else if (tabAktif === "siap") {
        if (m.status === "completed" || !m.team_a_id || !m.team_b_id) {
          return false;
        }
      } else if (tabAktif === "completed") {
        if (m.status !== "completed") return false;
      }

      if (!q) return true;
      const timA = timDariId(m.team_a_id);
      const timB = timDariId(m.team_b_id);
      const babak = namaBabak(m.round, totalBabak).toLowerCase();
      return (
        babak.includes(q) ||
        `m${m.match_number}`.includes(q) ||
        (timA?.name ?? "").toLowerCase().includes(q) ||
        (timA?.tag ?? "").toLowerCase().includes(q) ||
        (timB?.name ?? "").toLowerCase().includes(q) ||
        (timB?.tag ?? "").toLowerCase().includes(q)
      );
    });
  }, [matchPerTurnamen, tabAktif, cari, totalBabak, petaTim]);

  const totalHal = Math.max(1, Math.ceil(tersaring.length / BATAS_BARIS));
  const halAktif = Math.min(hal, totalHal);
  const indeksAwal = (halAktif - 1) * BATAS_BARIS;
  const barisTampil = tersaring.slice(indeksAwal, indeksAwal + BATAS_BARIS);

  function gantiTurnamen(idBaru: string) {
    setTurnamenDipilih(idBaru);
    setTabAktif(hitungTabAwal(idBaru));
    setCari("");
    setHal(1);
    setMatchInput(null);
    setMatchBukti(null);
    setMatchReset(null);
  }

  function bukaModalBukti(m: DataMatchSkor) {
    setIndeksBukti(0);
    setMatchBukti(m);
  }

  function bukaModalSkor(m: DataMatchSkor) {
    setMatchInput(m);
    setInputA(m.score_a);
    setInputB(m.score_b);
    setTandaWo(false);
  }

  function aturWo(sisi: "a" | "b") {
    if (!matchInput) return;
    const target = Math.ceil((matchInput.best_of || 1) / 2);
    if (sisi === "a") {
      setInputA(target);
      setInputB(0);
    } else {
      setInputA(0);
      setInputB(target);
    }
    setTandaWo(true);
  }

  async function kirimSkor() {
    if (!matchInput) return;
    setLagiProses(true);
    try {
      const res = await simpanSkorMatch({
        idMatch: matchInput.id,
        skorA: inputA,
        skorB: inputB,
        pakaiWo: tandaWo,
      });
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setMatchInput(null);
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal menyimpan skor match." });
    } finally {
      setLagiProses(false);
    }
  }

  async function kirimResetSkor() {
    if (!matchReset) return;
    setLagiProses(true);
    try {
      const res = await batalkanSkorMatch(matchReset.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setMatchReset(null);
      setMatchInput(null);
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal mereset skor match." });
    } finally {
      setLagiProses(false);
    }
  }

  async function prosesTandaiSelesai() {
    if (!turnamenAktif) return;
    setLagiProses(true);
    try {
      const res = await selesaikanTurnamen(turnamenAktif.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal menyelesaikan turnamen." });
    } finally {
      setLagiProses(false);
    }
  }

  const turnamenTerkunci =
    turnamenAktif?.status === "completed" ||
    turnamenAktif?.status === "cancelled";

  const finalSudahBerwinner =
    matchFinal !== null &&
    matchFinal.status === "completed" &&
    Boolean(matchFinal.winner_id);

  const timJuara = finalSudahBerwinner
    ? timDariId(matchFinal!.winner_id)
    : null;

  const daftarTab: { kunci: TabFilter; label: string; jumlah: number }[] = [
    { kunci: "antrean", label: "Ada Bukti / Live", jumlah: hitungan.antrean },
    { kunci: "siap", label: "Belum Selesai", jumlah: hitungan.siap },
    { kunci: "completed", label: "Selesai", jumlah: hitungan.completed },
    { kunci: "semua", label: "Semua Match", jumlah: hitungan.semua },
  ];

  const nomorHal = useMemo(() => {
    const arr: number[] = [];
    let mulai = Math.max(1, halAktif - 2);
    const akhir = Math.min(totalHal, mulai + 4);
    mulai = Math.max(1, akhir - 4);
    for (let i = mulai; i <= akhir; i += 1) arr.push(i);
    return arr;
  }, [halAktif, totalHal]);

  return (
    <div className="space-y-5">
      {/* Notifikasi mengambang */}
      {notif && (
        <div
          className={`fixed bottom-5 right-5 z-[80] flex max-w-sm items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] shadow-2xl backdrop-blur ${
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

      {/* Baris atas: pilih turnamen + ringkasan angka */}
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
              <span className="text-[#00DCFF]">Validasi Skor</span>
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
                <Link
                  href={`/dashboard/schedule?tournamentId=${turnamenAktif.id}`}
                  className="font-medium text-[#00DCFF] hover:underline"
                >
                  Lihat Bracket ↗
                </Link>
              </span>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-800 rounded-2xl border border-slate-800 bg-[#0E1626]">
          <button
            type="button"
            onClick={() => {
              setTabAktif("antrean");
              setHal(1);
            }}
            className="cursor-pointer rounded-l-2xl px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Perlu Cek
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#F59E0B]">
              {hitungan.antrean}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabAktif("siap");
              setHal(1);
            }}
            className="cursor-pointer px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Belum Selesai
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#00DCFF]">
              {hitungan.siap}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabAktif("completed");
              setHal(1);
            }}
            className="cursor-pointer rounded-r-2xl px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Selesai
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-emerald-400">
              {hitungan.completed}
            </p>
          </button>
        </div>
      </section>

      {/* Banner Final selesai / Juara */}
      {finalSudahBerwinner && turnamenAktif && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-[#1E1A0E] via-[#0E1626] to-[#0E1626] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
              Babak Final Selesai
            </p>
            <h3 className="mt-1 text-[16px] font-bold text-white">
              Juara {turnamenAktif.title}:{" "}
              <span className="text-[#00DCFF]">
                {timJuara ? `${timJuara.name} [${timJuara.tag}]` : "Pemenang"}
              </span>
            </h3>
            <p className="mt-0.5 text-[12.5px] text-slate-400">
              {turnamenAktif.status === "completed"
                ? "Turnamen sudah resmi berstatus Selesai dan skor terkunci."
                : "Kalau hasil Final sudah benar, tandai turnamen sebagai Selesai supaya bracket terkunci."}
            </p>
          </div>
          {turnamenAktif.status !== "completed" &&
            turnamenAktif.status !== "cancelled" && (
              <button
                type="button"
                disabled={lagiProses}
                onClick={prosesTandaiSelesai}
                className="shrink-0 cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-[13px] font-bold text-[#051811] transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {lagiProses ? "Memproses..." : "Tandai Turnamen Selesai"}
              </button>
            )}
        </section>
      )}

      {pesanError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
          Gagal memuat data match: {pesanError}
        </div>
      )}

      {listTurnamen.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-[#0E1626]/70 px-6 py-16 text-center">
          <h3 className="text-[16px] font-semibold text-white">
            Belum ada turnamen
          </h3>
          <p className="mt-1 text-[13px] text-slate-400">
            Bikin turnamen dan bracket dulu sebelum mulai validasi skor.
          </p>
          <Link
            href="/dashboard/tournaments/new"
            className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
          >
            + Turnamen Baru
          </Link>
        </section>
      ) : matchPerTurnamen.length === 0 && turnamenAktif ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-[#0E1626]/70 px-6 py-16 text-center">
          <h3 className="text-[16px] font-semibold text-white">
            Bracket belum dibuat untuk turnamen ini
          </h3>
          <p className="mt-1 text-[13px] text-slate-400">
            Susun bagan pertandingan di halaman Jadwal &amp; Bracket dulu supaya
            daftar match muncul di sini.
          </p>
          <Link
            href={`/dashboard/schedule?tournamentId=${turnamenAktif.id}`}
            className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
          >
            Buka Jadwal &amp; Bracket
          </Link>
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
          {/* Tab status + cari */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-800/90 px-5 py-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-1.5">
              {daftarTab.map((tab) => {
                const nyala = tabAktif === tab.kunci;
                return (
                  <button
                    key={tab.kunci}
                    type="button"
                    onClick={() => {
                      setTabAktif(tab.kunci);
                      setHal(1);
                    }}
                    className={`relative cursor-pointer rounded-lg px-3.5 py-2 text-[12.5px] font-medium transition ${
                      nyala
                        ? "border border-[#00DCFF]/45 bg-[#071828] text-[#00DCFF]"
                        : "border border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`ml-1.5 tabular-nums ${
                        nyala ? "text-[#00DCFF]" : "text-slate-500"
                      }`}
                    >
                      ({tab.jumlah})
                    </span>
                    {nyala && (
                      <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-[#00DCFF]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-[270px]">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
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
                value={cari}
                onChange={(e) => {
                  setCari(e.target.value);
                  setHal(1);
                }}
                placeholder="Cari tim, babak, atau M1..."
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#080F1D] pl-9 pr-3 text-[12.5px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF]/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <h2 className="text-[15px] font-bold text-white">
              Daftar Pertandingan
            </h2>
            <p className="text-[12px] text-slate-400">
              Menampilkan{" "}
              <span className="font-semibold text-slate-200">
                {barisTampil.length}
              </span>{" "}
              dari{" "}
              <span className="font-semibold text-slate-200">
                {tersaring.length}
              </span>{" "}
              match
            </p>
          </div>

          {barisTampil.length === 0 ? (
            <div className="border-t border-slate-800/80 px-6 py-16 text-center">
              <h3 className="text-[15px] font-semibold text-white">
                {tabAktif === "antrean"
                  ? "Nggak ada match live atau bukti skor baru"
                  : "Nggak ada match yang cocok"}
              </h3>
              <p className="mt-1 text-[13px] text-slate-400">
                {tabAktif === "antrean"
                  ? "Pindah ke tab Belum Selesai atau Semua Match buat input skor manual."
                  : "Coba ganti tab status atau hapus kata kunci pencarian."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCari("");
                  setTabAktif("semua");
                  setHal(1);
                }}
                className="mt-4 cursor-pointer rounded-xl border border-slate-700 bg-[#131C30] px-4 py-2 text-[12.5px] font-semibold text-slate-200 transition hover:border-slate-500"
              >
                Lihat Semua Match
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-slate-800 bg-[#131C30]/75 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-5 py-3">Babak &amp; Match</th>
                    <th className="px-4 py-3">Pertandingan</th>
                    <th className="px-4 py-3 text-center">Skor</th>
                    <th className="px-4 py-3">Bukti Skor</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {barisTampil.map((m) => {
                    const timA = timDariId(m.team_a_id);
                    const timB = timDariId(m.team_b_id);
                    const bukti = daftarBukti(m);
                    const siapInput = Boolean(m.team_a_id && m.team_b_id);
                    const badge = GAYA_STATUS[m.status];
                    const lanjutanTerkunci = cekLanjutanTerkunci(m);
                    const bisaUbah =
                      siapInput && !turnamenTerkunci && !lanjutanTerkunci;
                    const menangA =
                      m.status === "completed" && m.winner_id === m.team_a_id;
                    const menangB =
                      m.status === "completed" && m.winner_id === m.team_b_id;

                    return (
                      <tr
                        key={m.id}
                        className="transition hover:bg-slate-800/20"
                      >
                        {/* Babak & Match */}
                        <td className="px-5 py-4">
                          <p className="text-[13px] font-bold text-white">
                            {namaBabak(m.round, totalBabak)}{" "}
                            <span className="tabular-nums text-[#00DCFF]">
                              M{m.match_number}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11.5px] tabular-nums text-slate-400">
                            BO{m.best_of} • {formatWibPendek(m.scheduled_at)}
                          </p>
                        </td>

                        {/* Pertandingan */}
                        <td className="px-4 py-4">
                          <div className="space-y-1 text-[13px]">
                            <div className="flex items-center gap-2">
                              {timA ? (
                                <span
                                  className={
                                    menangA
                                      ? "font-bold text-emerald-400"
                                      : menangB
                                        ? "text-slate-500"
                                        : "font-semibold text-white"
                                  }
                                >
                                  {timA.name}{" "}
                                  <span className="text-[11.5px] text-slate-400">
                                    [{timA.tag}]
                                  </span>
                                </span>
                              ) : (
                                <span className="italic text-slate-500">
                                  Menunggu pemenang
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {timB ? (
                                <span
                                  className={
                                    menangB
                                      ? "font-bold text-emerald-400"
                                      : menangA
                                        ? "text-slate-500"
                                        : "font-semibold text-white"
                                  }
                                >
                                  {timB.name}{" "}
                                  <span className="text-[11.5px] text-slate-400">
                                    [{timB.tag}]
                                  </span>
                                </span>
                              ) : (
                                <span className="italic text-slate-500">
                                  Menunggu pemenang
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Skor */}
                        <td className="px-4 py-4 text-center">
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#080F1D] px-3 py-1.5 text-[14px] font-bold tabular-nums">
                            <span
                              className={
                                menangA
                                  ? "text-emerald-400"
                                  : m.status === "scheduled" && m.score_a === 0
                                    ? "text-slate-500"
                                    : "text-white"
                              }
                            >
                              {m.score_a}
                            </span>
                            <span className="text-slate-600">:</span>
                            <span
                              className={
                                menangB
                                  ? "text-emerald-400"
                                  : m.status === "scheduled" && m.score_b === 0
                                    ? "text-slate-500"
                                    : "text-white"
                              }
                            >
                              {m.score_b}
                            </span>
                          </div>
                        </td>

                        {/* Bukti Skor */}
                        <td className="px-4 py-4">
                          {bukti.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => bukaModalBukti(m)}
                              className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-medium text-[#00DCFF] transition hover:text-cyan-300"
                            >
                              <span>↗</span>
                              <span>Lihat Bukti ({bukti.length})</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-slate-500">
                              Belum ada
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-4 text-center">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full border px-3 py-1 text-[11.5px] font-semibold ${badge.kelas}`}
                          >
                            {badge.teks}
                          </span>
                        </td>

                        {/* Aksi */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            {!siapInput ? (
                              <span className="text-[11.5px] italic text-slate-500">
                                Tunggu lawan
                              </span>
                            ) : m.status === "completed" ? (
                              <>
                                <button
                                  type="button"
                                  disabled={!bisaUbah}
                                  title={
                                    turnamenTerkunci
                                      ? "Turnamen sudah selesai/dibatalkan"
                                      : lanjutanTerkunci
                                        ? "Match babak berikutnya sudah berjalan/selesai"
                                        : "Ubah skor match"
                                  }
                                  onClick={() => bukaModalSkor(m)}
                                  className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-700 bg-[#080F1D] px-3 py-1.5 text-[12px] font-medium text-slate-200 transition hover:border-[#00DCFF]/60 hover:text-[#00DCFF] disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  Edit Skor
                                </button>
                                {bisaUbah && (
                                  <button
                                    type="button"
                                    onClick={() => setMatchReset(m)}
                                    className="cursor-pointer whitespace-nowrap rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-[12px] font-semibold text-red-400 transition hover:bg-red-500/20"
                                  >
                                    Reset
                                  </button>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={!bisaUbah}
                                onClick={() => bukaModalSkor(m)}
                                className="cursor-pointer whitespace-nowrap rounded-lg bg-[#00DCFF] px-3.5 py-1.5 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                Validasi Skor
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {tersaring.length > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-800/90 px-5 py-3.5 sm:flex-row">
              <p className="text-[12px] text-slate-400">
                Menampilkan{" "}
                <span className="tabular-nums text-slate-200">
                  {indeksAwal + 1}–
                  {Math.min(indeksAwal + BATAS_BARIS, tersaring.length)}
                </span>{" "}
                dari{" "}
                <span className="tabular-nums text-slate-200">
                  {tersaring.length}
                </span>{" "}
                match
              </p>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={halAktif <= 1}
                  onClick={() => setHal((p) => Math.max(1, p - 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ‹
                </button>
                {nomorHal.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setHal(n)}
                    className={`flex h-8 min-w-[32px] cursor-pointer items-center justify-center rounded-lg px-2 text-[12px] font-semibold tabular-nums transition ${
                      n === halAktif
                        ? "border border-[#00DCFF]/40 bg-[#00DCFF]/15 text-[#00DCFF]"
                        : "text-slate-400 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={halAktif >= totalHal}
                  onClick={() => setHal((p) => Math.min(totalHal, p + 1))}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modal Preview Bukti Match */}
      {matchBukti && (() => {
        const list = daftarBukti(matchBukti);
        const aktif = list[indeksBukti] ?? list[0];
        if (!aktif) return null;
        const timA = timDariId(matchBukti.team_a_id);
        const timB = timDariId(matchBukti.team_b_id);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setMatchBukti(null)}
          >
            <div
              className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0E1626] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-bold text-white">
                    Bukti Skor — {namaBabak(matchBukti.round, totalBabak)} M
                    {matchBukti.match_number}
                  </h3>
                  <p className="mt-0.5 truncate text-[12px] text-slate-400">
                    {timA?.name ?? "TBD"} vs {timB?.name ?? "TBD"} • BO
                    {matchBukti.best_of}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMatchBukti(null)}
                  className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 text-[12px] text-slate-300 transition hover:bg-slate-800"
                >
                  Tutup
                </button>
              </div>

              {list.length > 1 && (
                <div className="flex flex-wrap gap-2 border-b border-slate-800 bg-[#0B1220] px-5 py-2.5">
                  {list.map((b, i) => (
                    <button
                      key={b.url}
                      type="button"
                      onClick={() => setIndeksBukti(i)}
                      className={`cursor-pointer rounded-lg border px-3 py-1 text-[12px] font-medium transition ${
                        i === indeksBukti
                          ? "border-[#00DCFF]/50 bg-[#00DCFF]/15 text-[#00DCFF]"
                          : "border-slate-700 bg-[#0E1626] text-slate-400 hover:text-white"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex max-h-[62vh] items-center justify-center overflow-auto bg-[#070C16] p-4">
                <img
                  src={aktif.url}
                  alt={aktif.label}
                  className="max-h-[58vh] rounded-xl border border-slate-800 object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-3.5">
                <a
                  href={aktif.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12.5px] font-medium text-[#00DCFF] hover:underline"
                >
                  ↗ Buka ukuran penuh ({aktif.label})
                </a>

                {matchBukti.team_a_id &&
                  matchBukti.team_b_id &&
                  !turnamenTerkunci &&
                  !cekLanjutanTerkunci(matchBukti) && (
                    <button
                      type="button"
                      onClick={() => {
                        const sasaran = matchBukti;
                        setMatchBukti(null);
                        bukaModalSkor(sasaran);
                      }}
                      className="cursor-pointer rounded-lg bg-[#00DCFF] px-4 py-2 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300"
                    >
                      Input / Validasi Skor
                    </button>
                  )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Input / Validasi Skor */}
      {matchInput && (() => {
        const timA = timDariId(matchInput.team_a_id);
        const timB = timDariId(matchInput.team_b_id);
        const target = Math.ceil((matchInput.best_of || 1) / 2);
        const bukti = daftarBukti(matchInput);
        const valid =
          (inputA === target && inputB >= 0 && inputB < target) ||
          (inputB === target && inputA >= 0 && inputA < target);
        const pemenang = valid ? (inputA > inputB ? timA : timB) : null;

        return (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => !lagiProses && setMatchInput(null)}
          >
            <div
              className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0E1626] p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[17px] font-bold text-white">
                    Validasi Skor — {namaBabak(matchInput.round, totalBabak)} M
                    {matchInput.match_number}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-slate-400">
                    Format{" "}
                    <span className="font-semibold text-cyan-300">
                      BO{matchInput.best_of}
                    </span>{" "}
                    • Tim menang butuh tepat{" "}
                    <span className="font-semibold text-white">{target}</span>{" "}
                    poin
                  </p>
                </div>
                {bukti.length > 0 && (
                  <button
                    type="button"
                    onClick={() => bukaModalBukti(matchInput)}
                    className="shrink-0 cursor-pointer rounded-lg border border-[#00DCFF]/40 bg-[#00DCFF]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#00DCFF] hover:bg-[#00DCFF]/20"
                  >
                    Bukti ({bukti.length})
                  </button>
                )}
              </div>

              {/* Input Skor Tim A vs Tim B */}
              <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#080F1D] p-3.5 text-center">
                  <p className="truncate text-[13px] font-bold text-white">
                    {timA?.name ?? "Tim A"}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    [{timA?.tag ?? "A"}]
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInputA((v) => Math.max(0, v - 1));
                        setTandaWo(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#0E1626] text-base text-slate-200 hover:border-slate-500"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={target}
                      value={inputA}
                      onChange={(e) => {
                        const angka = Number.parseInt(e.target.value, 10);
                        setInputA(Number.isNaN(angka) ? 0 : Math.max(0, angka));
                        setTandaWo(false);
                      }}
                      className="h-10 w-14 rounded-lg border border-slate-700 bg-[#0E1626] text-center text-[18px] font-bold tabular-nums text-white outline-none focus:border-[#00DCFF]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setInputA((v) => Math.min(target, v + 1));
                        setTandaWo(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#0E1626] text-base text-slate-200 hover:border-slate-500"
                    >
                      +
                    </button>
                  </div>
                </div>

                <span className="text-sm font-bold text-slate-600">VS</span>

                <div className="rounded-xl border border-slate-800 bg-[#080F1D] p-3.5 text-center">
                  <p className="truncate text-[13px] font-bold text-white">
                    {timB?.name ?? "Tim B"}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    [{timB?.tag ?? "B"}]
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInputB((v) => Math.max(0, v - 1));
                        setTandaWo(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#0E1626] text-base text-slate-200 hover:border-slate-500"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={target}
                      value={inputB}
                      onChange={(e) => {
                        const angka = Number.parseInt(e.target.value, 10);
                        setInputB(Number.isNaN(angka) ? 0 : Math.max(0, angka));
                        setTandaWo(false);
                      }}
                      className="h-10 w-14 rounded-lg border border-slate-700 bg-[#0E1626] text-center text-[18px] font-bold tabular-nums text-white outline-none focus:border-[#00DCFF]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setInputB((v) => Math.min(target, v + 1));
                        setTandaWo(false);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#0E1626] text-base text-slate-200 hover:border-slate-500"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Pintasan WO */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11.5px] text-slate-500">
                  Pintasan WO:
                </span>
                <button
                  type="button"
                  onClick={() => aturWo("a")}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-[#080F1D] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  Menang WO {timA?.tag ?? "A"} ({target}–0)
                </button>
                <button
                  type="button"
                  onClick={() => aturWo("b")}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-[#080F1D] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300"
                >
                  Menang WO {timB?.tag ?? "B"} (0–{target})
                </button>
              </div>

              {/* Ringkasan pemenang */}
              <div
                className={`mt-4 rounded-xl border px-4 py-2.5 text-center text-[12.5px] ${
                  valid
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                    : "border-slate-800 bg-[#080F1D] text-slate-400"
                }`}
              >
                {valid && pemenang ? (
                  <>
                    Pemenang:{" "}
                    <span className="font-bold text-white">
                      {pemenang.name} [{pemenang.tag}]
                    </span>
                    {tandaWo ? " (WO)" : ""} —{" "}
                    {matchInput.next_match_id
                      ? "otomatis naik ke babak berikutnya."
                      : "menjadi Juara turnamen."}
                  </>
                ) : (
                  <>
                    Masukkan skor valid BO{matchInput.best_of} (salah satu tim
                    harus mencapai tepat {target} poin).
                  </>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  {matchInput.status === "completed" && (
                    <button
                      type="button"
                      disabled={lagiProses}
                      onClick={() => setMatchReset(matchInput)}
                      className="cursor-pointer rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-[12.5px] font-semibold text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
                    >
                      Reset Skor
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={lagiProses}
                    onClick={() => setMatchInput(null)}
                    className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={lagiProses || !valid}
                    onClick={kirimSkor}
                    className="cursor-pointer rounded-xl bg-[#00DCFF] px-5 py-2 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {lagiProses ? "Menyimpan..." : "Simpan & Validasi"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Konfirmasi Reset Skor */}
      {matchReset && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !lagiProses && setMatchReset(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0E1626] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-white">
              Reset Skor Match Ini?
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
              Skor{" "}
              <span className="font-semibold text-white">
                {namaBabak(matchReset.round, totalBabak)} M
                {matchReset.match_number}
              </span>{" "}
              bakal dikembalikan ke <b className="tabular-nums">0–0</b> (status
              Terjadwal)
              {matchReset.next_match_id
                ? " dan pemenang yang sudah naik ke babak berikutnya ikut dikosongkan."
                : "."}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={lagiProses}
                onClick={() => setMatchReset(null)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={lagiProses}
                onClick={kirimResetSkor}
                className="cursor-pointer rounded-xl bg-red-500 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-red-400 disabled:opacity-60"
              >
                {lagiProses ? "Mereset..." : "Ya, Reset Skor"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}