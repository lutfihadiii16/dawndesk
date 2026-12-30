"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export type StatusPeserta = "pending" | "approved" | "rejected";

export type HasilAksi =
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
      error: "Akses ditolak. Cuma admin yang bisa verifikasi tim.",
    };
  }

  return { ok: true as const, supabase, user };
}

function pesanErrorDb(kode?: string, cadangan?: string) {
  if (kode === "42501") {
    return "Ditolak aturan database (RLS). Pastikan kamu panitia turnamen ini.";
  }
  if (kode === "23514") {
    return "Status peserta nggak sesuai aturan tabel.";
  }
  if (kode === "22P02") {
    return "Format ID pendaftaran nggak valid.";
  }
  return cadangan || "Ada gangguan waktu nyimpan ke database.";
}

async function ambilDataPeserta(
  supabase: ReturnType<typeof createClient>,
  idUser: string,
  idPeserta: string
) {
  const { data: peserta, error: errPeserta } = await supabase
    .from("tournament_participants")
    .select("id, tournament_id, team_id, status")
    .eq("id", idPeserta)
    .maybeSingle();

  if (errPeserta) {
    return { ok: false as const, error: pesanErrorDb(errPeserta.code, errPeserta.message) };
  }

  if (!peserta) {
    return { ok: false as const, error: "Data pendaftaran nggak ketemu." };
  }

  const { data: turnamen, error: errTurnamen } = await supabase
    .from("tournaments")
    .select("id, title, organizer_id, max_teams, status")
    .eq("id", peserta.tournament_id)
    .maybeSingle();

  if (errTurnamen) {
    return { ok: false as const, error: pesanErrorDb(errTurnamen.code, errTurnamen.message) };
  }

  if (!turnamen || turnamen.organizer_id !== idUser) {
    return {
      ok: false as const,
      error: "Akses ditolak. Bukan organizer turnamen ini.",
    };
  }

  return { ok: true as const, peserta, turnamen };
}

function segarkanHalaman() {
  revalidatePath("/dashboard/verifications");
  revalidatePath("/dashboard/tournaments");
  revalidatePath("/dashboard");
}

export async function terimaTim(idPeserta: string): Promise<HasilAksi> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  if (!idPeserta) {
    return { ok: false, error: "ID pendaftaran kosong." };
  }

  const { supabase, user } = akses;
  const hasil = await ambilDataPeserta(supabase, user.id, idPeserta);
  if (!hasil.ok) return { ok: false, error: hasil.error };

  const { peserta, turnamen } = hasil;

  if (peserta.status === "approved") {
    return { ok: true, pesan: "Tim ini udah terverifikasi." };
  }

  if (
    turnamen.status === "ongoing" ||
    turnamen.status === "completed" ||
    turnamen.status === "cancelled"
  ) {
    return {
      ok: false,
      error: "Nggak bisa setujui tim karena turnamen udah jalan, kelar, atau batal.",
    };
  }

  const { count: jumlahMasuk, error: errHitung } = await supabase
    .from("tournament_participants")
    .select("id", { count: "exact", head: true })
    .eq("tournament_id", turnamen.id)
    .eq("status", "approved");

  if (errHitung) {
    return { ok: false, error: pesanErrorDb(errHitung.code, errHitung.message) };
  }

  if ((jumlahMasuk ?? 0) >= turnamen.max_teams) {
    return {
      ok: false,
      error: `Slot tim udah penuh (${jumlahMasuk}/${turnamen.max_teams}).`,
    };
  }

  const { error: errUpdate } = await supabase
    .from("tournament_participants")
    .update({
      status: "approved",
      rejection_reason: null,
    })
    .eq("id", peserta.id);

  if (errUpdate) {
    return { ok: false, error: pesanErrorDb(errUpdate.code, errUpdate.message) };
  }

  segarkanHalaman();
  return { ok: true, pesan: "Tim disetujui dan masuk daftar peserta." };
}

export async function tolakTim(
  idPeserta: string,
  alasan: string
): Promise<HasilAksi> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  if (!idPeserta) {
    return { ok: false, error: "ID pendaftaran kosong." };
  }

  const alasanBersih = alasan.trim();
  if (alasanBersih.length < 3) {
    return {
      ok: false,
      error: "Alasan tolak minimal 3 huruf biar kapten tim ngerti.",
    };
  }

  const { supabase, user } = akses;
  const hasil = await ambilDataPeserta(supabase, user.id, idPeserta);
  if (!hasil.ok) return { ok: false, error: hasil.error };

  const { peserta, turnamen } = hasil;

  if (
    peserta.status === "approved" &&
    (turnamen.status === "ongoing" ||
      turnamen.status === "completed" ||
      turnamen.status === "cancelled")
  ) {
    return {
      ok: false,
      error: "Tim yang udah lolos nggak bisa ditolak kalau turnamen udah jalan/kelar.",
    };
  }

  if (peserta.status === "approved") {
    const { count: jumlahMatch, error: errMatch } = await supabase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", turnamen.id);

    if (errMatch) {
      return { ok: false, error: pesanErrorDb(errMatch.code, errMatch.message) };
    }

    if ((jumlahMatch ?? 0) > 0) {
      return {
        ok: false,
        error: "Bracket udah kebentuk. Hapus bracket dulu kalau mau tolak tim ini.",
      };
    }
  }

  const { error: errUpdate } = await supabase
    .from("tournament_participants")
    .update({
      status: "rejected",
      rejection_reason: alasanBersih,
    })
    .eq("id", peserta.id);

  if (errUpdate) {
    return { ok: false, error: pesanErrorDb(errUpdate.code, errUpdate.message) };
  }

  segarkanHalaman();
  return { ok: true, pesan: "Pendaftaran ditolak, alasan udah disimpan." };
}

export async function kembalikanMenunggu(idPeserta: string): Promise<HasilAksi> {
  const akses = await cekAksesAdmin();
  if (!akses.ok) return { ok: false, error: akses.error };

  if (!idPeserta) {
    return { ok: false, error: "ID pendaftaran kosong." };
  }

  const { supabase, user } = akses;
  const hasil = await ambilDataPeserta(supabase, user.id, idPeserta);
  if (!hasil.ok) return { ok: false, error: hasil.error };

  const { peserta, turnamen } = hasil;

  if (
    peserta.status === "approved" &&
    (turnamen.status === "ongoing" ||
      turnamen.status === "completed" ||
      turnamen.status === "cancelled")
  ) {
    return {
      ok: false,
      error: "Nggak bisa diubah ke menunggu karena turnamen udah kekunci.",
    };
  }

  if (peserta.status === "approved") {
    const { count: jumlahMatch, error: errMatch } = await supabase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("tournament_id", turnamen.id);

    if (errMatch) {
      return { ok: false, error: pesanErrorDb(errMatch.code, errMatch.message) };
    }

    if ((jumlahMatch ?? 0) > 0) {
      return {
        ok: false,
        error: "Bracket udah kebentuk. Hapus bracket dulu sebelum ubah status tim.",
      };
    }
  }

  const { error: errUpdate } = await supabase
    .from("tournament_participants")
    .update({
      status: "pending",
      rejection_reason: null,
    })
    .eq("id", peserta.id);

  if (errUpdate) {
    return { ok: false, error: pesanErrorDb(errUpdate.code, errUpdate.message) };
  }

  segarkanHalaman();
  return { ok: true, pesan: "Status tim dibalikin ke Menunggu." };
}