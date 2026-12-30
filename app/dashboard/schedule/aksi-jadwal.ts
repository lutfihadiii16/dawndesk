"use server";

import { randomInt, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export type FormatMatch = "bo1" | "bo3" | "bo5";
export type StatusMatch = "scheduled" | "live" | "completed";
export type ModeUrutan = "urut" | "acak";

export type HasilJadwal =
  | { ok: true; pesan: string }
  | { ok: false; error: string };

async function cekAksesAdmin() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Sesi login habis, silakan masuk ulang." };
  }

  const { data: profil, error: errProfil } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (errProfil || !profil || profil.role !== "admin") {
    return {
      ok: false as const,
      error: "Akses ditolak. Cuma admin yang bisa atur jadwal dan bracket.",
    };
  }

  return { ok: true as const, supabase, user };
}

function pesanErrorDb(kode?: string, cadangan?: string) {
  if (kode === "42501") {
    return "Ditolak aturan database (RLS). Pastikan kamu panitia turnamen ini.";
  }
  if (kode === "23514") {
    return "Nilai best_of atau status match nggak sesuai aturan tabel.";
  }
  if (kode === "22P02") {
    return "Format ID nggak valid.";
  }
  return cadangan || "Ada gangguan waktu nyimpan ke database.";
}

function segarkanSemua() {
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/tournaments");
  revalidatePath("/dashboard/verifications");
  revalidatePath("/dashboard/scores");
  revalidatePath("/dashboard");
}

function keBestOf(format: FormatMatch | string | null | undefined): number {
  if (format === "bo5") return 5;
  if (format === "bo3") return 3;
  return 1;
}

function hitungUkuranBracket(jumlahTim: number): number {
  let ukuran = 2;
  while (ukuran < jumlahTim) {
    ukuran *= 2;
  }
  return ukuran;
}

function urutanSeed(ukuran: number): number[] {
  let susunan = [1, 2];
  while (susunan.length < ukuran) {
    const jumlahLawan = susunan.length * 2 + 1;
    const baru: number[] = [];
    for (const s of susunan) {
      baru.push(s, jumlahLawan - s);
    }
    susunan = baru;
  }
  return susunan;
}

function acakArray<T>(data: T[]): T[] {
  const hasil = [...data];
  for (let i = hasil.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

function hitungSlotWaktu(
  mulaiIso: string | null,
  jedaMenit: number | null,
  urutan: number
): string | null {
  if (!mulaiIso || !jedaMenit || jedaMenit <= 0) return null;
  const dasar = new Date(mulaiIso);
  if (Number.isNaN(dasar.getTime())) return null;
  return new Date(dasar.getTime() + urutan * jedaMenit * 60_000).toISOString();
}

export async function buatBracketOtomatis(masukan: {
  idTurnamen: string;
  modeUrutan: ModeUrutan;
  jedaMenit: number | null;
}): Promise<HasilJadwal> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  const { idTurnamen, modeUrutan, jedaMenit } = masukan;
  if (!idTurnamen) {
    return { ok: false, error: "ID turnamen kosong." };
  }

  const jedaValid =
    jedaMenit === 60 || jedaMenit === 90 || jedaMenit === 120
      ? jedaMenit
      : null;

  const { supabase, user } = akses;

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select(
      "id, organizer_id, title, status, start_date, early_round_format, semifinal_format, final_format"
    )
    .eq("id", idTurnamen)
    .maybeSingle();

  if (errTurnamen) {
    return { ok: false, error: pesanErrorDb(errTurnamen.code, errTurnamen.message) };
  }

  if (!turnamen || turnamen.organizer_id !== user.id) {
    return {
      ok: false,
      error: "Akses ditolak. Bukan organizer turnamen ini.",
    };
  }

  if (
    turnamen.status === "draft" ||
    turnamen.status === "ongoing" ||
    turnamen.status === "completed" ||
    turnamen.status === "cancelled"
  ) {
    return {
      ok: false,
      error:
        "Bracket cuma bisa dibuat saat turnamen berstatus Pendaftaran Buka atau Ditutup.",
    };
  }

  const { count: sudahAda, error: errCek } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("tournament_id", turnamen.id);

  if (errCek) {
    return { ok: false, error: pesanErrorDb(errCek.code, errCek.message) };
  }

  if ((sudahAda ?? 0) > 0) {
    return {
      ok: false,
      error: "Bracket udah ada. Reset bracket dulu kalau mau bikin ulang.",
    };
  }

  const { data: pesertaRows, error: errPeserta } = await supabase
    .from("tournament_participants")
    .select("id, team_id, seed, registered_at")
    .eq("tournament_id", turnamen.id)
    .eq("status", "approved")
    .order("seed", { ascending: true, nullsFirst: false })
    .order("registered_at", { ascending: true });

  if (errPeserta) {
    return { ok: false, error: pesanErrorDb(errPeserta.code, errPeserta.message) };
  }

  const pesertaAwal = pesertaRows ?? [];
  if (pesertaAwal.length < 2) {
    return {
      ok: false,
      error: "Minimal butuh 2 tim terverifikasi buat bikin bracket.",
    };
  }

  const pesertaBerurut =
    modeUrutan === "acak" ? acakArray(pesertaAwal) : pesertaAwal;

  const ukuran = hitungUkuranBracket(pesertaBerurut.length);
  const totalBabak = Math.log2(ukuran);

  const petaSeed = new Map<number, string>();
  pesertaBerurut.forEach((p, idx) => {
    petaSeed.set(idx + 1, p.team_id);
  });

  type BarisMatchBaru = {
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

  const perBabak: BarisMatchBaru[][] = [];

  for (let r = 1; r <= totalBabak; r += 1) {
    const jumlahMatch = ukuran / Math.pow(2, r);
    let formatBabak: string = turnamen.early_round_format;
    if (r === totalBabak) {
      formatBabak = turnamen.final_format;
    } else if (r === totalBabak - 1 && totalBabak >= 2) {
      formatBabak = turnamen.semifinal_format;
    }

    const daftar: BarisMatchBaru[] = [];
    for (let m = 1; m <= jumlahMatch; m += 1) {
      daftar.push({
        id: randomUUID(),
        tournament_id: turnamen.id,
        round: r,
        match_number: m,
        next_match_id: null,
        team_a_id: null,
        team_b_id: null,
        score_a: 0,
        score_b: 0,
        best_of: keBestOf(formatBabak),
        winner_id: null,
        status: "scheduled",
        scheduled_at: null,
      });
    }
    perBabak.push(daftar);
  }

  // Sambungkan next_match_id dari babak awal ke babak berikutnya
  for (let r = 0; r < totalBabak - 1; r += 1) {
    const sekarang = perBabak[r];
    const berikut = perBabak[r + 1];
    sekarang.forEach((match, idx) => {
      match.next_match_id = berikut[Math.floor(idx / 2)].id;
    });
  }

  // Isi pasangan Babak 1 berdasarkan urutan seed standar + BYE otomatis
  const polaSeed = urutanSeed(ukuran);
  const babakPertama = perBabak[0];
  let nomorSlotJadwal = 0;

  babakPertama.forEach((match, idx) => {
    const timA = petaSeed.get(polaSeed[idx * 2]) ?? null;
    const timB = petaSeed.get(polaSeed[idx * 2 + 1]) ?? null;

    match.team_a_id = timA;
    match.team_b_id = timB;

    const cumaSatuTim = Boolean(timA) !== Boolean(timB);
    if (cumaSatuTim) {
      const lolos = timA ?? timB;
      match.status = "completed";
      match.winner_id = lolos;
      match.scheduled_at = null;

      if (perBabak[1]) {
        const matchBerikut = perBabak[1][Math.floor(idx / 2)];
        if (idx % 2 === 0) {
          matchBerikut.team_a_id = lolos;
        } else {
          matchBerikut.team_b_id = lolos;
        }
      }
    } else {
      match.scheduled_at = hitungSlotWaktu(
        turnamen.start_date,
        jedaValid,
        nomorSlotJadwal
      );
      nomorSlotJadwal += 1;
    }
  });

  // Auto-isi jadwal untuk babak selanjutnya (lewati BYE karena nggak ada di babak >= 2)
  for (let r = 1; r < totalBabak; r += 1) {
    for (const match of perBabak[r]) {
      match.scheduled_at = hitungSlotWaktu(
        turnamen.start_date,
        jedaValid,
        nomorSlotJadwal
      );
      nomorSlotJadwal += 1;
    }
  }

  // Masukkan dari Final ke Babak 1 supaya FK next_match_id selalu valid
  for (let r = totalBabak - 1; r >= 0; r -= 1) {
    const { error: errInsert } = await supabase
      .from("matches")
      .insert(perBabak[r]);

    if (errInsert) {
      await supabase.from("matches").delete().eq("tournament_id", turnamen.id);
      return {
        ok: false,
        error: pesanErrorDb(errInsert.code, errInsert.message),
      };
    }
  }

  // Simpan nomor seed peserta
  await Promise.all(
    pesertaBerurut.map((p, idx) =>
      supabase
        .from("tournament_participants")
        .update({ seed: idx + 1 })
        .eq("id", p.id)
    )
  );

  segarkanSemua();

  const jumlahBye = ukuran - pesertaBerurut.length;
  const infoBye = jumlahBye > 0 ? ` (${jumlahBye} slot BYE otomatis lolos)` : "";
  return {
    ok: true,
    pesan: `Bracket ${ukuran} slot berhasil dibuat untuk ${pesertaBerurut.length} tim${infoBye}.`,
  };
}

export async function simpanJadwalMatch(masukan: {
  idMatch: string;
  waktuWib: string;
  bestOf: number;
  status: "scheduled" | "live";
}): Promise<HasilJadwal> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  const { idMatch, waktuWib, bestOf, status } = masukan;
  if (!idMatch) {
    return { ok: false, error: "ID match kosong." };
  }

  if (![1, 3, 5, 7].includes(bestOf)) {
    return { ok: false, error: "Format match cuma boleh BO1, BO3, BO5, atau BO7." };
  }

  let scheduledIso: string | null = null;
  const bersih = waktuWib.trim();
  if (bersih) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(bersih)) {
      return { ok: false, error: "Format tanggal dan jam nggak valid." };
    }
    const parsed = new Date(`${bersih}:00+07:00`);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Tanggal atau jam nggak bisa dibaca." };
    }
    scheduledIso = parsed.toISOString();
  }

  const { supabase, user } = akses;

  const { data: match, error: errMatch } = await supabase
    .from("matches")
    .select("id, tournament_id, team_a_id, team_b_id, status")
    .eq("id", idMatch)
    .maybeSingle();

  if (errMatch) {
    return { ok: false, error: pesanErrorDb(errMatch.code, errMatch.message) };
  }

  if (!match) {
    return { ok: false, error: "Match nggak ketemu." };
  }

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select("id, organizer_id, status")
    .eq("id", match.tournament_id)
    .maybeSingle();

  if (errTurnamen) {
    return { ok: false, error: pesanErrorDb(errTurnamen.code, errTurnamen.message) };
  }

  if (!turnamen || turnamen.organizer_id !== user.id) {
    return { ok: false, error: "Akses ditolak. Bukan organizer turnamen ini." };
  }

  if (match.status === "completed") {
    return {
      ok: false,
      error: "Match yang udah selesai atau BYE nggak bisa diubah jadwalnya.",
    };
  }

  if (status === "live" && (!match.team_a_id || !match.team_b_id)) {
    return {
      ok: false,
      error: "Nggak bisa ubah ke Live sebelum kedua tim terisi.",
    };
  }

  const { error: errUpdate } = await supabase
    .from("matches")
    .update({
      scheduled_at: scheduledIso,
      best_of: bestOf,
      status,
    })
    .eq("id", match.id);

  if (errUpdate) {
    return { ok: false, error: pesanErrorDb(errUpdate.code, errUpdate.message) };
  }

  segarkanSemua();
  return { ok: true, pesan: "Jadwal dan pengaturan match berhasil disimpan." };
}

export async function mulaiTurnamen(idTurnamen: string): Promise<HasilJadwal> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  const { supabase, user } = akses;

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select("id, organizer_id, status")
    .eq("id", idTurnamen)
    .maybeSingle();

  if (errTurnamen || !turnamen || turnamen.organizer_id !== user.id) {
    return { ok: false, error: "Akses ditolak atau turnamen nggak ketemu." };
  }

  if (turnamen.status !== "open" && turnamen.status !== "closed") {
    return {
      ok: false,
      error: "Turnamen cuma bisa dimulai dari status Buka atau Ditutup.",
    };
  }

  const { count: jumlahMatch, error: errCek } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("tournament_id", turnamen.id);

  if (errCek || (jumlahMatch ?? 0) === 0) {
    return { ok: false, error: "Buat bracket dulu sebelum mulai turnamen." };
  }

  const { error: errUpdate } = await supabase
    .from("tournaments")
    .update({ status: "ongoing" })
    .eq("id", turnamen.id);

  if (errUpdate) {
    return { ok: false, error: pesanErrorDb(errUpdate.code, errUpdate.message) };
  }

  segarkanSemua();
  return { ok: true, pesan: "Turnamen resmi dimulai! Status berubah ke Sedang Berlangsung." };
}

export async function hapusBracket(idTurnamen: string): Promise<HasilJadwal> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  const { supabase, user } = akses;

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select("id, organizer_id, status")
    .eq("id", idTurnamen)
    .maybeSingle();

  if (errTurnamen || !turnamen || turnamen.organizer_id !== user.id) {
    return { ok: false, error: "Akses ditolak atau turnamen nggak ketemu." };
  }

  if (turnamen.status === "completed" || turnamen.status === "cancelled") {
    return {
      ok: false,
      error: "Bracket turnamen yang udah selesai atau dibatalkan nggak bisa direset.",
    };
  }

  const { error: errHapus } = await supabase
    .from("matches")
    .delete()
    .eq("tournament_id", turnamen.id);

  if (errHapus) {
    return { ok: false, error: pesanErrorDb(errHapus.code, errHapus.message) };
  }

  if (turnamen.status === "ongoing") {
    await supabase
      .from("tournaments")
      .update({ status: "closed" })
      .eq("id", turnamen.id);
  }

  segarkanSemua();
  return { ok: true, pesan: "Bracket berhasil direset." };
}