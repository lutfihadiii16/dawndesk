"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  kembalikanMenunggu,
  terimaTim,
  tolakTim,
  type StatusPeserta,
} from "@/app/dashboard/verifications/aksi-cek-tim";

export type InfoTurnamenVerif = {
  id: string;
  title: string;
  slug: string;
  max_teams: number;
  entry_fee: number;
  status: string;
  sudahAdaBracket: boolean;
};

export type InfoTimVerif = {
  id: string;
  captain_id: string;
  name: string;
  tag: string;
  captain_whatsapp: string;
  logo_url: string | null;
  roster: unknown;
};

export type DataPendaftar = {
  id: string;
  tournament_id: string;
  team_id: string;
  payment_proof_url: string | null;
  status: StatusPeserta;
  rejection_reason: string | null;
  seed: number | null;
  registered_at: string;
  turnamen: InfoTurnamenVerif;
  tim: InfoTimVerif;
  namaKapten: string | null;
};

type PemainRoster = {
  nick: string;
  idGame: string;
  server: string;
  role: string;
  cadangan: boolean;
};

type TabStatus = "semua" | StatusPeserta;

const BATAS_BARIS = 6;

const PILIHAN_TOLAK = [
  "Bukti transfer nggak jelas atau buram",
  "Nominal transfer kurang / nggak sesuai",
  "ID / Server MLBB ada yang salah",
  "Roster belum lengkap (minimal 5 inti)",
  "Kuota peserta udah penuh",
];

function urlAman(url: string | null | undefined): url is string {
  if (!url) return false;
  const bersih = url.trim();
  return (
    bersih.startsWith("https://") ||
    bersih.startsWith("http://") ||
    bersih.startsWith("/")
  );
}

function bacaRoster(mentah: unknown): PemainRoster[] {
  if (!Array.isArray(mentah)) return [];
  return mentah
    .map((item, idx): PemainRoster | null => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const teks = (v: unknown) =>
        typeof v === "string" || typeof v === "number" ? String(v).trim() : "";

      const nick =
        teks(obj.nickname) ||
        teks(obj.ign) ||
        teks(obj.in_game_name) ||
        teks(obj.name) ||
        teks(obj.username) ||
        `Pemain ${idx + 1}`;

      const idGame =
        teks(obj.user_id) ||
        teks(obj.game_id) ||
        teks(obj.mlbb_id) ||
        teks(obj.player_id) ||
        teks(obj.id);

      const server =
        teks(obj.server_id) ||
        teks(obj.zone_id) ||
        teks(obj.server) ||
        teks(obj.zone);

      const role = teks(obj.role) || teks(obj.lane) || teks(obj.position) || "-";

      const tipeRaw = teks(obj.type || obj.status).toLowerCase();
      const tandaSub =
        obj.is_substitute === true ||
        obj.isSubstitute === true ||
        obj.substitute === true ||
        tipeRaw === "substitute" ||
        tipeRaw === "cadangan" ||
        tipeRaw === "sub";

      const cadangan = tandaSub || (!("is_substitute" in obj) && idx >= 5);

      return { nick, idGame, server, role, cadangan };
    })
    .filter((p): p is PemainRoster => p !== null);
}

function ringkasRoster(pemain: PemainRoster[]) {
  if (pemain.length === 0) return "Roster belum diisi";
  const inti = pemain.filter((p) => !p.cadangan).length;
  const sub = pemain.filter((p) => p.cadangan).length;
  return sub > 0 ? `${inti} Inti + ${sub} Cadangan` : `${inti} Inti`;
}

function kodeDaftar(id: string, waktu: string) {
  const tgl = new Date(waktu);
  const tahun = Number.isNaN(tgl.getTime()) ? "2026" : String(tgl.getFullYear());
  const potong = id.replace(/-/g, "").slice(0, 4).toUpperCase();
  return `#DW-${tahun}-${potong}`;
}

function formatWib(iso: string) {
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

function bikinLinkWa(nomor: string) {
  const angka = nomor.replace(/\D/g, "");
  if (angka.length < 8) return null;
  if (angka.startsWith("0")) return `https://wa.me/62${angka.slice(1)}`;
  return `https://wa.me/${angka}`;
}

function formatBiaya(nominal: number) {
  if (!nominal || nominal <= 0) return "Gratis";
  return `Rp ${nominal.toLocaleString("id-ID")}`;
}

const GAYA_STATUS: Record<StatusPeserta, { teks: string; kelas: string }> = {
  pending: {
    teks: "Menunggu",
    kelas: "border-amber-500/40 bg-amber-500/15 text-[#F59E0B]",
  },
  approved: {
    teks: "Terverifikasi",
    kelas: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  },
  rejected: {
    teks: "Ditolak",
    kelas: "border-red-500/40 bg-red-500/15 text-red-400",
  },
};

export default function TabelCekTim({
  listTurnamen,
  listDaftar,
  idAwal,
  pesanError,
}: {
  listTurnamen: InfoTurnamenVerif[];
  listDaftar: DataPendaftar[];
  idAwal: string;
  pesanError: string | null;
}) {
  const awalValid =
    idAwal === "semua" || listTurnamen.some((t) => t.id === idAwal)
      ? idAwal
      : "semua";

  const [turnamenDipilih, setTurnamenDipilih] = useState(awalValid);
  const [tabAktif, setTabAktif] = useState<TabStatus>(() => {
    const sesuai =
      awalValid === "semua"
        ? listDaftar
        : listDaftar.filter((d) => d.tournament_id === awalValid);
    return sesuai.some((d) => d.status === "pending") ? "pending" : "semua";
  });
  const [cari, setCari] = useState("");
  const [hal, setHal] = useState(1);

  const [idProses, setIdProses] = useState<string | null>(null);
  const [bukaBukti, setBukaBukti] = useState<DataPendaftar | null>(null);
  const [bukaRoster, setBukaRoster] = useState<DataPendaftar | null>(null);
  const [bukaTolak, setBukaTolak] = useState<DataPendaftar | null>(null);
  const [isiAlasan, setIsiAlasan] = useState("");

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
    const tekanTombol = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || idProses) return;
      if (bukaTolak) setBukaTolak(null);
      else if (bukaBukti) setBukaBukti(null);
      else if (bukaRoster) setBukaRoster(null);
    };
    window.addEventListener("keydown", tekanTombol);
    return () => window.removeEventListener("keydown", tekanTombol);
  }, [idProses, bukaTolak, bukaBukti, bukaRoster]);

  const turnamenAktif = useMemo(
    () => listTurnamen.find((t) => t.id === turnamenDipilih) ?? null,
    [listTurnamen, turnamenDipilih]
  );

  const daftarTerpilih = useMemo(() => {
    if (turnamenDipilih === "semua") return listDaftar;
    return listDaftar.filter((d) => d.tournament_id === turnamenDipilih);
  }, [listDaftar, turnamenDipilih]);

  const hitungan = useMemo(() => {
    let menunggu = 0;
    let lolos = 0;
    let ditolak = 0;
    for (const d of daftarTerpilih) {
      if (d.status === "pending") menunggu += 1;
      else if (d.status === "approved") lolos += 1;
      else if (d.status === "rejected") ditolak += 1;
    }
    return {
      semua: daftarTerpilih.length,
      pending: menunggu,
      approved: lolos,
      rejected: ditolak,
    };
  }, [daftarTerpilih]);

  const lolosPerTurnamen = useMemo(() => {
    const peta: Record<string, number> = {};
    for (const d of listDaftar) {
      if (d.status === "approved") {
        peta[d.tournament_id] = (peta[d.tournament_id] ?? 0) + 1;
      }
    }
    return peta;
  }, [listDaftar]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return daftarTerpilih
      .filter((d) => {
        const cocokTab = tabAktif === "semua" || d.status === tabAktif;
        if (!cocokTab) return false;
        if (!q) return true;
        return (
          d.tim.name.toLowerCase().includes(q) ||
          d.tim.tag.toLowerCase().includes(q) ||
          (d.namaKapten ?? "").toLowerCase().includes(q) ||
          d.tim.captain_whatsapp.toLowerCase().includes(q) ||
          d.turnamen.title.toLowerCase().includes(q) ||
          kodeDaftar(d.id, d.registered_at).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const urutan: Record<StatusPeserta, number> = {
          pending: 0,
          approved: 1,
          rejected: 2,
        };
        if (tabAktif === "semua" && urutan[a.status] !== urutan[b.status]) {
          return urutan[a.status] - urutan[b.status];
        }
        return (
          new Date(b.registered_at).getTime() -
          new Date(a.registered_at).getTime()
        );
      });
  }, [daftarTerpilih, tabAktif, cari]);

  const totalHal = Math.max(1, Math.ceil(tersaring.length / BATAS_BARIS));
  const halAktif = Math.min(hal, totalHal);
  const indeksAwal = (halAktif - 1) * BATAS_BARIS;
  const barisTampil = tersaring.slice(indeksAwal, indeksAwal + BATAS_BARIS);

  function gantiTurnamen(idBaru: string) {
    setTurnamenDipilih(idBaru);
    setHal(1);
    const baru =
      idBaru === "semua"
        ? listDaftar
        : listDaftar.filter((d) => d.tournament_id === idBaru);
    setTabAktif(baru.some((d) => d.status === "pending") ? "pending" : "semua");
  }

  function bisaDiubah(item: DataPendaftar) {
    const t = item.turnamen;
    return (
      t.status !== "ongoing" &&
      t.status !== "completed" &&
      t.status !== "cancelled" &&
      !(item.status === "approved" && t.sudahAdaBracket)
    );
  }

  async function prosesTerima(item: DataPendaftar): Promise<boolean> {
    setIdProses(item.id);
    try {
      const res = await terimaTim(item.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return false;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
      if (bukaRoster?.id === item.id) setBukaRoster(null);
      return true;
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal menyetujui tim." });
      return false;
    } finally {
      setIdProses(null);
    }
  }

  function siapkanTolak(item: DataPendaftar) {
    setBukaTolak(item);
    setIsiAlasan(item.rejection_reason ?? "");
  }

  async function kirimTolak() {
    if (!bukaTolak) return;
    if (isiAlasan.trim().length < 3) {
      setNotif({
        jenis: "gagal",
        teks: "Pilih atau isi alasan penolakan minimal 3 huruf.",
      });
      return;
    }

    setIdProses(bukaTolak.id);
    try {
      const res = await tolakTim(bukaTolak.id, isiAlasan);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
      if (bukaRoster?.id === bukaTolak.id) setBukaRoster(null);
      setBukaTolak(null);
      setIsiAlasan("");
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal menolak tim." });
    } finally {
      setIdProses(null);
    }
  }

  async function prosesBalikinPending(item: DataPendaftar) {
    setIdProses(item.id);
    try {
      const res = await kembalikanMenunggu(item.id);
      if (!res.ok) {
        setNotif({ jenis: "gagal", teks: res.error });
        return;
      }
      setNotif({ jenis: "ok", teks: res.pesan });
      setBukaRoster(null);
    } catch {
      setNotif({ jenis: "gagal", teks: "Gagal ubah status tim." });
    } finally {
      setIdProses(null);
    }
  }

  const daftarTab: { kunci: TabStatus; label: string; jumlah: number }[] = [
    { kunci: "semua", label: "Semua", jumlah: hitungan.semua },
    { kunci: "pending", label: "Menunggu Verifikasi", jumlah: hitungan.pending },
    { kunci: "approved", label: "Terverifikasi", jumlah: hitungan.approved },
    { kunci: "rejected", label: "Ditolak", jumlah: hitungan.rejected },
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
      {/* Notifikasi mengambang biar tetap kelihatan walau modal kebuka */}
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

      {/* Baris atas: filter turnamen + ringkasan 3 status */}
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-2.5">
          {turnamenAktif ? (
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
              <span className="text-[#00DCFF]">Verifikasi Tim</span>
            </div>
          ) : (
            <p className="text-[12px] text-slate-400">
              Pendaftar dari semua turnamen yang kamu pegang
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={turnamenDipilih}
                onChange={(e) => gantiTurnamen(e.target.value)}
                className="h-10 appearance-none rounded-xl border border-slate-700/80 bg-[#0E1626] pl-3.5 pr-9 text-[13px] font-medium text-white outline-none transition focus:border-[#00DCFF]"
              >
                <option value="semua" className="bg-[#0E1626]">
                  Semua Turnamen ({listTurnamen.length})
                </option>
                {listTurnamen.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0E1626]">
                    {t.title} ({lolosPerTurnamen[t.id] ?? 0}/{t.max_teams})
                  </option>
                ))}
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
                <span>Kuota:</span>
                <span className="font-semibold tabular-nums text-[#00DCFF]">
                  {hitungan.approved}/{turnamenAktif.max_teams}
                </span>
                <span>•</span>
                <span className="text-slate-400">
                  {formatBiaya(turnamenAktif.entry_fee)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 divide-x divide-slate-800 rounded-2xl border border-slate-800 bg-[#0E1626]">
          <button
            type="button"
            onClick={() => {
              setTabAktif("pending");
              setHal(1);
            }}
            className="cursor-pointer rounded-l-2xl px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Menunggu
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#F59E0B]">
              {hitungan.pending}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabAktif("approved");
              setHal(1);
            }}
            className="cursor-pointer px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Terverifikasi
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#00DCFF]">
              {hitungan.approved}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabAktif("rejected");
              setHal(1);
            }}
            className="cursor-pointer rounded-r-2xl px-5 py-3.5 text-left transition hover:bg-slate-800/30"
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Ditolak
            </p>
            <p className="mt-1 text-[24px] font-bold leading-none tabular-nums text-red-400">
              {hitungan.rejected}
            </p>
          </button>
        </div>
      </section>

      {pesanError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] text-red-300">
          Gagal memuat data pendaftaran: {pesanError}
        </div>
      )}

      {/* Kotak utama tabel */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0E1626]">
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
              placeholder="Cari nama tim..."
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#080F1D] pl-9 pr-3 text-[12.5px] text-white placeholder-slate-500 outline-none transition focus:border-[#00DCFF]/60"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
          <h2 className="text-[15px] font-bold text-white">Daftar Pendaftar</h2>
          <p className="text-[12px] text-slate-400">
            Menampilkan{" "}
            <span className="font-semibold text-slate-200">
              {barisTampil.length}
            </span>{" "}
            tim • Total{" "}
            <span className="font-semibold text-slate-200">
              {tersaring.length}
            </span>{" "}
            pendaftar
          </p>
        </div>

        {listTurnamen.length === 0 ? (
          <div className="border-t border-slate-800/80 px-6 py-16 text-center">
            <h3 className="text-[15px] font-semibold text-white">
              Belum ada turnamen
            </h3>
            <p className="mt-1 text-[13px] text-slate-400">
              Bikin turnamen dulu supaya daftar peserta muncul di sini.
            </p>
            <Link
              href="/dashboard/tournaments/new"
              className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
            >
              + Turnamen Baru
            </Link>
          </div>
        ) : barisTampil.length === 0 ? (
          <div className="border-t border-slate-800/80 px-6 py-16 text-center">
            <h3 className="text-[15px] font-semibold text-white">
              {hitungan.semua === 0
                ? "Belum ada tim yang daftar"
                : "Nggak ada tim yang cocok"}
            </h3>
            <p className="mt-1 text-[13px] text-slate-400">
              {hitungan.semua === 0
                ? "Tim yang mendaftar bakal otomatis masuk ke tabel ini."
                : "Coba ganti tab status atau kata kunci pencariannya."}
            </p>
            {(cari || tabAktif !== "semua") && hitungan.semua > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCari("");
                  setTabAktif("semua");
                  setHal(1);
                }}
                className="mt-4 cursor-pointer rounded-xl border border-slate-700 bg-[#131C30] px-4 py-2 text-[12.5px] font-semibold text-slate-200 transition hover:border-slate-500"
              >
                Lihat Semua Pendaftar
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-y border-slate-800 bg-[#131C30]/75 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3">Tim &amp; Kode</th>
                  <th className="px-4 py-3">Kapten / Kontak</th>
                  <th className="px-4 py-3">Bukti Transfer</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {barisTampil.map((item) => {
                  const pemain = bacaRoster(item.tim.roster);
                  const teksRoster = ringkasRoster(pemain);
                  const badge = GAYA_STATUS[item.status];
                  const lagiProses = idProses === item.id;
                  const linkWa = bikinLinkWa(item.tim.captain_whatsapp);
                  const adaBukti = urlAman(item.payment_proof_url);
                  const gratis = item.turnamen.entry_fee <= 0;
                  const jumlahLolos = lolosPerTurnamen[item.tournament_id] ?? 0;
                  const penuh = jumlahLolos >= item.turnamen.max_teams;
                  const terkunci = !bisaDiubah(item);
                  const namaKapten =
                    item.namaKapten || pemain[0]?.nick || "Kapten Tim";

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-800/20"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {urlAman(item.tim.logo_url) ? (
                            <img
                              src={item.tim.logo_url}
                              alt={item.tim.name}
                              className="h-9 w-9 shrink-0 rounded-lg border border-slate-700/80 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-[#080F1D] text-[11px] font-bold text-[#00DCFF]">
                              {(item.tim.tag || item.tim.name)
                                .slice(0, 3)
                                .toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-white">
                              {item.tim.name}{" "}
                              <span className="font-semibold text-slate-400">
                                [{item.tim.tag}]
                              </span>
                            </p>
                            <p className="mt-0.5 truncate text-[11.5px] text-slate-500">
                              <span className="tabular-nums">
                                {kodeDaftar(item.id, item.registered_at)}
                              </span>{" "}
                              • {teksRoster}
                              {turnamenDipilih === "semua" && (
                                <>
                                  {" "}
                                  •{" "}
                                  <span className="text-slate-400">
                                    {item.turnamen.title}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p className="text-[13px] font-medium text-slate-200">
                          {namaKapten}
                        </p>
                        {linkWa ? (
                          <a
                            href={linkWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-block text-[11.5px] tabular-nums text-slate-400 transition hover:text-[#00DCFF]"
                          >
                            {item.tim.captain_whatsapp}
                          </a>
                        ) : (
                          <p className="mt-0.5 text-[11.5px] tabular-nums text-slate-400">
                            {item.tim.captain_whatsapp || "-"}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {adaBukti ? (
                          <button
                            type="button"
                            onClick={() => setBukaBukti(item)}
                            className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-[#00DCFF] transition hover:text-cyan-300"
                          >
                            <span className="text-[11px]">↗</span>
                            <span>Lihat Bukti</span>
                          </button>
                        ) : gratis ? (
                          <span className="inline-flex rounded-md border border-slate-700/70 bg-slate-800/50 px-2 py-0.5 text-[11.5px] text-slate-400">
                            Gratis
                          </span>
                        ) : (
                          <span className="text-[12px] text-slate-500">
                            Belum ada
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center whitespace-nowrap rounded-full border px-3 py-1 text-[11.5px] font-semibold ${badge.kelas}`}
                        >
                          {badge.teks}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {item.status === "pending" && (
                            <>
                              <button
                                type="button"
                                disabled={lagiProses || terkunci || penuh}
                                title={
                                  penuh
                                    ? "Slot tim udah penuh"
                                    : terkunci
                                      ? "Turnamen udah kekunci"
                                      : "Setujui tim ini"
                                }
                                onClick={() => prosesTerima(item)}
                                className="cursor-pointer whitespace-nowrap rounded-lg bg-[#00DCFF] px-3.5 py-1.5 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {lagiProses ? "..." : "Setujui"}
                              </button>
                              <button
                                type="button"
                                disabled={lagiProses}
                                onClick={() => siapkanTolak(item)}
                                className="cursor-pointer whitespace-nowrap rounded-lg bg-red-500/85 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setBukaRoster(item)}
                            className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-700 bg-[#080F1D] px-3.5 py-1.5 text-[12px] font-medium text-slate-200 transition hover:border-[#00DCFF]/60 hover:text-[#00DCFF]"
                          >
                            Detail Roster
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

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
              tim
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

      {/* Modal bukti transfer */}
      {bukaBukti && urlAman(bukaBukti.payment_proof_url) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setBukaBukti(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0E1626] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-[16px] font-bold text-white">
                  Bukti Transfer — {bukaBukti.tim.name} [{bukaBukti.tim.tag}]
                </h3>
                <p className="mt-0.5 text-[12px] text-slate-400">
                  {bukaBukti.turnamen.title} • Biaya{" "}
                  {formatBiaya(bukaBukti.turnamen.entry_fee)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBukaBukti(null)}
                className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 text-[12px] text-slate-300 transition hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>

            <div className="flex max-h-[65vh] items-center justify-center overflow-auto bg-[#070C16] p-4">
              <img
                src={bukaBukti.payment_proof_url}
                alt={`Bukti transfer ${bukaBukti.tim.name}`}
                className="max-h-[60vh] rounded-xl border border-slate-800 object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-3.5">
              <a
                href={bukaBukti.payment_proof_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[12.5px] font-medium text-[#00DCFF] hover:underline"
              >
                ↗ Buka ukuran penuh
              </a>

              {bukaBukti.status === "pending" && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={idProses === bukaBukti.id}
                    onClick={() => {
                      const sasaran = bukaBukti;
                      setBukaBukti(null);
                      siapkanTolak(sasaran);
                    }}
                    className="cursor-pointer rounded-lg bg-red-500/90 px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-red-500"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    disabled={
                      idProses === bukaBukti.id ||
                      !bisaDiubah(bukaBukti) ||
                      (lolosPerTurnamen[bukaBukti.tournament_id] ?? 0) >=
                        bukaBukti.turnamen.max_teams
                    }
                    onClick={async () => {
                      const berhasil = await prosesTerima(bukaBukti);
                      if (berhasil) setBukaBukti(null);
                    }}
                    className="cursor-pointer rounded-lg bg-[#00DCFF] px-4 py-2 text-[12px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:opacity-50"
                  >
                    Setujui Tim
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal detail roster */}
      {bukaRoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !idProses && setBukaRoster(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0E1626] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3.5">
                {urlAman(bukaRoster.tim.logo_url) ? (
                  <img
                    src={bukaRoster.tim.logo_url}
                    alt={bukaRoster.tim.name}
                    className="h-12 w-12 shrink-0 rounded-xl border border-slate-700 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#080F1D] text-sm font-bold text-[#00DCFF]">
                    {(bukaRoster.tim.tag || bukaRoster.tim.name)
                      .slice(0, 3)
                      .toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-[18px] font-bold text-white">
                      {bukaRoster.tim.name} [{bukaRoster.tim.tag}]
                    </h3>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        GAYA_STATUS[bukaRoster.status].kelas
                      }`}
                    >
                      {GAYA_STATUS[bukaRoster.status].teks}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-slate-400">
                    {bukaRoster.turnamen.title} • Daftar{" "}
                    {formatWib(bukaRoster.registered_at)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={idProses === bukaRoster.id}
                onClick={() => setBukaRoster(null)}
                className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 text-[12px] text-slate-300 transition hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-[#080F1D] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Kapten &amp; WhatsApp
                  </p>
                  <p className="mt-1 text-[13.5px] font-semibold text-white">
                    {bukaRoster.namaKapten || "Kapten Tim"}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[12.5px] tabular-nums text-slate-300">
                      {bukaRoster.tim.captain_whatsapp || "-"}
                    </span>
                    {bikinLinkWa(bukaRoster.tim.captain_whatsapp) && (
                      <a
                        href={bikinLinkWa(bukaRoster.tim.captain_whatsapp)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20"
                      >
                        Chat WA
                      </a>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#080F1D] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Kode &amp; Bukti Bayar
                  </p>
                  <p className="mt-1 text-[13.5px] font-semibold tabular-nums text-white">
                    {kodeDaftar(bukaRoster.id, bukaRoster.registered_at)}
                  </p>
                  <div className="mt-1">
                    {urlAman(bukaRoster.payment_proof_url) ? (
                      <button
                        type="button"
                        onClick={() => setBukaBukti(bukaRoster)}
                        className="cursor-pointer text-[12.5px] font-medium text-[#00DCFF] hover:underline"
                      >
                        ↗ Lihat Bukti Transfer
                      </button>
                    ) : bukaRoster.turnamen.entry_fee <= 0 ? (
                      <span className="text-[12.5px] text-slate-400">
                        Turnamen Gratis
                      </span>
                    ) : (
                      <span className="text-[12.5px] text-amber-400">
                        Bukti belum diunggah
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {bukaRoster.status === "rejected" &&
                bukaRoster.rejection_reason && (
                  <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
                      Alasan Penolakan
                    </p>
                    <p className="mt-1 text-[13px] text-red-200">
                      {bukaRoster.rejection_reason}
                    </p>
                  </div>
                )}

              <div>
                <p className="mb-2 text-[13px] font-semibold text-white">
                  Daftar Pemain MLBB
                </p>
                {(() => {
                  const pemain = bacaRoster(bukaRoster.tim.roster);
                  if (pemain.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed border-slate-700 bg-[#080F1D] px-4 py-6 text-center text-[12.5px] text-slate-400">
                        Roster pemain belum diisi.
                      </div>
                    );
                  }
                  return (
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#080F1D]">
                      <table className="w-full border-collapse text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-slate-800 bg-[#131C30]/60 text-[10.5px] uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-2.5">Nickname</th>
                            <th className="px-3 py-2.5">ID (Server)</th>
                            <th className="px-3 py-2.5">Role</th>
                            <th className="px-4 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {pemain.map((p, idx) => (
                            <tr key={`${p.nick}-${idx}`}>
                              <td className="px-4 py-2.5 font-semibold text-white">
                                {p.nick}
                              </td>
                              <td className="px-3 py-2.5 tabular-nums text-slate-300">
                                {p.idGame ? (
                                  <>
                                    {p.idGame}
                                    {p.server ? (
                                      <span className="text-slate-500">
                                        {" "}
                                        ({p.server})
                                      </span>
                                    ) : null}
                                  </>
                                ) : (
                                  <span className="text-slate-500">-</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-300">
                                {p.role}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <span
                                  className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                    p.cadangan
                                      ? "border-slate-700 bg-slate-800/60 text-slate-300"
                                      : "border-[#00DCFF]/30 bg-[#00DCFF]/10 text-[#00DCFF]"
                                  }`}
                                >
                                  {p.cadangan ? "Cadangan" : "Inti"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

              {!bisaDiubah(bukaRoster) && (
                <div className="rounded-xl border border-slate-700/80 bg-[#080F1D] px-4 py-2.5 text-[12px] text-slate-400">
                  {bukaRoster.turnamen.sudahAdaBracket &&
                  bukaRoster.status === "approved"
                    ? "Bracket udah dibuat, jadi status tim terverifikasi nggak bisa diubah."
                    : "Turnamen udah jalan, selesai, atau dibatalkan."}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-800 px-6 py-4">
              {bisaDiubah(bukaRoster) && (
                <>
                  {bukaRoster.status !== "pending" && (
                    <button
                      type="button"
                      disabled={idProses === bukaRoster.id}
                      onClick={() => prosesBalikinPending(bukaRoster)}
                      className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[12.5px] font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
                    >
                      Balikin ke Menunggu
                    </button>
                  )}

                  {bukaRoster.status !== "rejected" && (
                    <button
                      type="button"
                      disabled={idProses === bukaRoster.id}
                      onClick={() => siapkanTolak(bukaRoster)}
                      className="cursor-pointer rounded-xl bg-red-500/90 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
                    >
                      Tolak Tim
                    </button>
                  )}

                  {bukaRoster.status !== "approved" && (
                    <button
                      type="button"
                      disabled={
                        idProses === bukaRoster.id ||
                        (lolosPerTurnamen[bukaRoster.tournament_id] ?? 0) >=
                          bukaRoster.turnamen.max_teams
                      }
                      onClick={() => prosesTerima(bukaRoster)}
                      className="cursor-pointer rounded-xl bg-[#00DCFF] px-5 py-2 text-[12.5px] font-bold text-[#06111F] transition hover:bg-cyan-300 disabled:opacity-50"
                    >
                      {idProses === bukaRoster.id ? "Memproses..." : "Setujui"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal tolak tim */}
      {bukaTolak && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !idProses && setBukaTolak(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0E1626] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-bold text-white">
              Tolak Pendaftaran Tim
            </h3>
            <p className="mt-1 text-[13px] text-slate-400">
              Tulis alasan buat{" "}
              <span className="font-semibold text-white">
                {bukaTolak.tim.name} [{bukaTolak.tim.tag}]
              </span>{" "}
              supaya kaptennya tau bagian mana yang perlu dibenerin.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {PILIHAN_TOLAK.map((opsi) => (
                <button
                  key={opsi}
                  type="button"
                  onClick={() => setIsiAlasan(opsi)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition ${
                    isiAlasan === opsi
                      ? "border-red-400/60 bg-red-500/20 text-red-200"
                      : "border-slate-700 bg-[#080F1D] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  }`}
                >
                  {opsi}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={isiAlasan}
              onChange={(e) => setIsiAlasan(e.target.value)}
              placeholder="Contoh: Nominal transfer kurang Rp 10.000..."
              className="mt-3 w-full rounded-xl border border-slate-700 bg-[#080F1D] px-3.5 py-2.5 text-[13px] text-white placeholder-slate-500 outline-none transition focus:border-red-400"
            />

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={idProses === bukaTolak.id}
                onClick={() => setBukaTolak(null)}
                className="cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={idProses === bukaTolak.id}
                onClick={kirimTolak}
                className="cursor-pointer rounded-xl bg-red-500 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-red-400 disabled:opacity-60"
              >
                {idProses === bukaTolak.id ? "Menolak..." : "Tolak Tim"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}