"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export type HasilSkor =
  | { ok: true; pesan: string }
  | { ok: false; error: string };

async function cekAksesAdmin() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Sesi login habis, silakan masuk ulang.",
    };
  }

  const { data: profil, error: errProfil } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (errProfil || !profil || profil.role !== "admin") {
    return {
      ok: false as const,
      error: "Akses ditolak. Cuma admin yang bisa validasi skor.",
    };
  }

  return { ok: true as const, supabase, user };
}

function pesanErrorDb(kode?: string, cadangan?: string) {
  if (kode === "42501") {
    return "Ditolak aturan database (RLS). Pastikan kamu panitia turnamen ini.";
  }
  if (kode === "23514") {
    return "Status atau nilai match nggak sesuai aturan tabel.";
  }
  if (kode === "22P02") {
    return "Format ID nggak valid.";
  }
  return cadangan || "Ada gangguan waktu nyimpan ke database.";
}

function segarkanHalaman() {
  revalidatePath("/dashboard/scores");
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/tournaments");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard");
}

function cekAdalahBye(match: {
  round: number;
  team_a_id: string | null;
  team_b_id: string | null;
  status: string;
}) {
  return (
    match.round === 1 &&
    Boolean(match.team_a_id) !== Boolean(match.team_b_id) &&
    match.status === "completed"
  );
}

async function ambilMatchMilikAdmin(
  supabase: ReturnType<typeof createClient>,
  idUser: string,
  idMatch: string
) {
  const { data: match, error: errMatch } = await supabase
    .from("matches")
    .select(
      "id, tournament_id, round, match_number, next_match_id, team_a_id, team_b_id, score_a, score_b, best_of, winner_id, status"
    )
    .eq("id", idMatch)
    .maybeSingle();

  if (errMatch) {
    return {
      ok: false as const,
      error: pesanErrorDb(errMatch.code, errMatch.message),
    };
  }

  if (!match) {
    return { ok: false as const, error: "Match nggak ketemu." };
  }

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select("id, title, organizer_id, status")
    .eq("id", match.tournament_id)
    .maybeSingle();

  if (errTurnamen) {
    return {
      ok: false as const,
      error: pesanErrorDb(errTurnamen.code, errTurnamen.message),
    };
  }

  if (!turnamen || turnamen.organizer_id !== idUser) {
    return {
      ok: false as const,
      error: "Akses ditolak. Bukan organizer turnamen ini.",
    };
  }

  return { ok: true as const, match, turnamen };
}

export async function simpanSkorMatch(masukan: {
  idMatch: string;
  skorA: number;
  skorB: number;
  pakaiWo?: boolean;
}): Promise<HasilSkor> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  const { idMatch, skorA, skorB, pakaiWo } = masukan;
  if (!idMatch) {
    return { ok: false, error: "ID match kosong." };
  }

  if (
    !Number.isInteger(skorA) ||
    !Number.isInteger(skorB) ||
    skorA < 0 ||
    skorB < 0
  ) {
    return { ok: false, error: "Skor harus berupa angka bulat 0 atau lebih." };
  }

  const { supabase, user } = akses;
  const hasil = await ambilMatchMilikAdmin(supabase, user.id, idMatch);
  if (!hasil.ok) return { ok: false, error: hasil.error };

  const { match, turnamen } = hasil;

  if (turnamen.status === "completed" || turnamen.status === "cancelled") {
    return {
      ok: false,
      error: "Skor nggak bisa diubah karena turnamen udah selesai atau batal.",
    };
  }

  if (cekAdalahBye(match)) {
    return {
      ok: false,
      error: "Match BYE otomatis lolos dan nggak perlu validasi skor.",
    };
  }

  if (!match.team_a_id || !match.team_b_id) {
    return {
      ok: false,
      error: "Kedua tim harus terisi dulu sebelum skor bisa divalidasi.",
    };
  }

  const bestOf = match.best_of || 1;
  const targetMenang = Math.ceil(bestOf / 2);

  if (skorA === skorB) {
    return { ok: false, error: "Skor nggak boleh seri di Single Elimination." };
  }

  const aValid = skorA === targetMenang && skorB < targetMenang;
  const bValid = skorB === targetMenang && skorA < targetMenang;

  if (!aValid && !bValid) {
    return {
      ok: false,
      error: `Untuk BO${bestOf}, pemenang harus dapat skor tepat ${targetMenang} dan lawan kurang dari ${targetMenang}.`,
    };
  }

  const idPemenang = skorA > skorB ? match.team_a_id : match.team_b_id;

  // Cek apakah match babak berikutnya masih aman buat diubah
  const kolomTujuan: "team_a_id" | "team_b_id" =
    match.match_number % 2 === 1 ? "team_a_id" : "team_b_id";

  if (match.next_match_id) {
    const { data: matchBerikut, error: errBerikut } = await supabase
      .from("matches")
      .select("id, status")
      .eq("id", match.next_match_id)
      .maybeSingle();

    if (errBerikut) {
      return {
        ok: false,
        error: pesanErrorDb(errBerikut.code, errBerikut.message),
      };
    }

    if (
      matchBerikut &&
      (matchBerikut.status === "completed" || matchBerikut.status === "live")
    ) {
      return {
        ok: false,
        error:
          "Match babak selanjutnya udah berjalan atau selesai. Reset match babak itu dulu sebelum ngubah pemenang di sini.",
      };
    }
  }

  // Simpan snapshot untuk rollback jika update next_match_id gagal
  const nilaiLama = {
    score_a: match.score_a,
    score_b: match.score_b,
    winner_id: match.winner_id,
    status: match.status,
  };

  const { error: errUpdate } = await supabase
    .from("matches")
    .update({
      score_a: skorA,
      score_b: skorB,
      winner_id: idPemenang,
      status: "completed",
    })
    .eq("id", match.id);

  if (errUpdate) {
    return {
      ok: false,
      error: pesanErrorDb(errUpdate.code, errUpdate.message),
    };
  }

  if (match.next_match_id) {
    const payloadTujuan =
      kolomTujuan === "team_a_id"
        ? { team_a_id: idPemenang }
        : { team_b_id: idPemenang };

    const { error: errNaik } = await supabase
      .from("matches")
      .update(payloadTujuan)
      .eq("id", match.next_match_id);

    if (errNaik) {
      // Kembalikan match saat ini biar bracket nggak belang
      await supabase.from("matches").update(nilaiLama).eq("id", match.id);
      return {
        ok: false,
        error: pesanErrorDb(errNaik.code, errNaik.message),
      };
    }
  }

  segarkanHalaman();

  if (!match.next_match_id) {
    return {
      ok: true,
      pesan: pakaiWo
        ? "Skor Final (WO) disimpan! Juara udah ditentukan."
        : "Skor Final disimpan! Sekarang turnamen bisa ditandai Selesai.",
    };
  }

  return {
    ok: true,
    pesan: pakaiWo
      ? "Pemenang WO disimpan dan otomatis naik ke babak berikutnya."
      : "Skor tervalidasi dan pemenang otomatis naik ke babak berikutnya.",
  };
}

export async function batalkanSkorMatch(idMatch: string): Promise<HasilSkor> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  if (!idMatch) {
    return { ok: false, error: "ID match kosong." };
  }

  const { supabase, user } = akses;
  const hasil = await ambilMatchMilikAdmin(supabase, user.id, idMatch);
  if (!hasil.ok) return { ok: false, error: hasil.error };

  const { match, turnamen } = hasil;

  if (turnamen.status === "completed" || turnamen.status === "cancelled") {
    return {
      ok: false,
      error: "Skor nggak bisa direset karena turnamen udah selesai atau batal.",
    };
  }

  if (cekAdalahBye(match)) {
    return {
      ok: false,
      error: "Match BYE nggak bisa direset dari sini.",
    };
  }

  if (match.status !== "completed") {
    return { ok: false, error: "Match ini belum berstatus selesai." };
  }

  const kolomTujuan: "team_a_id" | "team_b_id" =
    match.match_number % 2 === 1 ? "team_a_id" : "team_b_id";

  if (match.next_match_id) {
    const { data: matchBerikut, error: errBerikut } = await supabase
      .from("matches")
      .select("id, status")
      .eq("id", match.next_match_id)
      .maybeSingle();

    if (errBerikut) {
      return {
        ok: false,
        error: pesanErrorDb(errBerikut.code, errBerikut.message),
      };
    }

    if (
      matchBerikut &&
      (matchBerikut.status === "completed" || matchBerikut.status === "live")
    ) {
      return {
        ok: false,
        error:
          "Reset match babak selanjutnya dulu sebelum ngebatalin hasil match ini.",
      };
    }
  }

  const nilaiLama = {
    score_a: match.score_a,
    score_b: match.score_b,
    winner_id: match.winner_id,
    status: match.status,
  };

  const { error: errReset } = await supabase
    .from("matches")
    .update({
      score_a: 0,
      score_b: 0,
      winner_id: null,
      status: "scheduled",
    })
    .eq("id", match.id);

  if (errReset) {
    return { ok: false, error: pesanErrorDb(errReset.code, errReset.message) };
  }

  if (match.next_match_id) {
    const payloadKosong =
      kolomTujuan === "team_a_id" ? { team_a_id: null } : { team_b_id: null };

    const { error: errTurun } = await supabase
      .from("matches")
      .update(payloadKosong)
      .eq("id", match.next_match_id);

    if (errTurun) {
      await supabase.from("matches").update(nilaiLama).eq("id", match.id);
      return {
        ok: false,
        error: pesanErrorDb(errTurun.code, errTurun.message),
      };
    }
  }

  segarkanHalaman();
  return {
    ok: true,
    pesan: "Skor direset ke 0–0 dan slot babak selanjutnya ikut dikosongkan.",
  };
}

export async function selesaikanTurnamen(
  idTurnamen: string
): Promise<HasilSkor> {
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

  if (turnamen.status === "completed") {
    return { ok: true, pesan: "Turnamen ini udah berstatus Selesai." };
  }

  if (turnamen.status === "cancelled" || turnamen.status === "draft") {
    return {
      ok: false,
      error: "Turnamen berstatus Draf atau Batal nggak bisa ditandai Selesai.",
    };
  }

  const { data: matchFinal, error: errFinal } = await supabase
    .from("matches")
    .select("id, status, winner_id")
    .eq("tournament_id", turnamen.id)
    .is("next_match_id", null)
    .maybeSingle();

  if (errFinal) {
    return { ok: false, error: pesanErrorDb(errFinal.code, errFinal.message) };
  }

  if (!matchFinal || matchFinal.status !== "completed" || !matchFinal.winner_id) {
    return {
      ok: false,
      error: "Validasi skor babak Final dulu sampai juaranya keluar.",
    };
  }

  const { error: errUpdate } = await supabase
    .from("tournaments")
    .update({ status: "completed" })
    .eq("id", turnamen.id);

  if (errUpdate) {
    return {
      ok: false,
      error: pesanErrorDb(errUpdate.code, errUpdate.message),
    };
  }

  segarkanHalaman();
  return {
    ok: true,
    pesan: "Turnamen resmi ditandai Selesai!",
  };
}