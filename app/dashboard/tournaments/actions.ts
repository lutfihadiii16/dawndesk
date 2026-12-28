"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

const ALLOWED_STATUSES = [
  "draft",
  "open",
  "closed",
  "ongoing",
  "completed",
  "cancelled",
] as const;

const ALLOWED_GAME_MODES = [
  "5v5 Custom Draft Pick",
  "5v5 Tournament Mode",
] as const;

const ALLOWED_MAX_TEAMS = [4, 8, 16, 32, 64] as const;
const ALLOWED_MATCH_FORMATS = ["bo1", "bo3", "bo5"] as const;

export type TournamentStatus = (typeof ALLOWED_STATUSES)[number];
export type GameMode = (typeof ALLOWED_GAME_MODES)[number];
export type MatchFormat = (typeof ALLOWED_MATCH_FORMATS)[number];

export type TournamentInput = {
  title: string;
  slug: string;
  game_mode: string;
  early_round_format: string;
  semifinal_format: string;
  final_format: string;
  description: string;
  rules: string;
  banner_url: string;
  prize_pool: string;
  entry_fee: string;
  max_teams: number;
  status: string;
  registration_deadline_iso: string | null;
  start_date_iso: string;
};

export type ActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; error: string };

function slugify(value: string): string {
  const cleaned = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return cleaned || "turnamen";
}

function isValidBannerUrl(url: string): boolean {
  return (
    url.startsWith("https://") ||
    url.startsWith("http://") ||
    url.startsWith("/")
  );
}

async function requireAdmin() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi login berakhir. Silakan login ulang." } as const;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== "admin") {
    return {
      error: "Akses ditolak. Hanya admin yang bisa mengelola turnamen.",
    } as const;
  }

  return { supabase, user } as const;
}

function mapDbError(code?: string, fallback?: string): string {
  if (code === "23505") {
    return "Slug sudah dipakai turnamen lain. Ganti slug atau kosongkan agar dibuat otomatis.";
  }
  if (code === "42703") {
    return "Kolom database belum sesuai. Pastikan query SQL di langkah 1 sudah dijalankan sampai sukses.";
  }
  if (code === "23514") {
    return "Nilai status atau format tidak sesuai aturan database. Pastikan query SQL di langkah 1 sudah dijalankan.";
  }
  if (code === "42501") {
    return "Izin database ditolak (RLS/GRANT). Pastikan kamu login sebagai admin.";
  }
  return fallback || "Terjadi kesalahan pada database.";
}

function validateInput(input: TournamentInput) {
  const title = input.title.trim();
  if (title.length < 3) {
    return { error: "Nama turnamen minimal 3 karakter." } as const;
  }

  const hasCustomSlug = input.slug.trim().length > 0;
  const slug = slugify(hasCustomSlug ? input.slug : title);

  if (!ALLOWED_GAME_MODES.includes(input.game_mode as GameMode)) {
    return {
      error:
        "Mode permainan harus 5v5 Custom Draft Pick atau 5v5 Tournament Mode.",
    } as const;
  }

  if (
    !ALLOWED_MATCH_FORMATS.includes(input.early_round_format as MatchFormat) ||
    !ALLOWED_MATCH_FORMATS.includes(input.semifinal_format as MatchFormat) ||
    !ALLOWED_MATCH_FORMATS.includes(input.final_format as MatchFormat)
  ) {
    return { error: "Format pertandingan harus BO1, BO3, atau BO5." } as const;
  }

  if (!ALLOWED_STATUSES.includes(input.status as TournamentStatus)) {
    return { error: "Status turnamen tidak valid." } as const;
  }

  const maxTeams = Number(input.max_teams);
  if (
    !ALLOWED_MAX_TEAMS.includes(maxTeams as (typeof ALLOWED_MAX_TEAMS)[number])
  ) {
    return { error: "Maksimal tim harus 4, 8, 16, 32, atau 64." } as const;
  }

  const rawFee = input.entry_fee.trim();
  const entryFee = rawFee === "" ? 0 : Number(rawFee);
  if (!Number.isInteger(entryFee) || entryFee < 0) {
    return {
      error: "Biaya daftar harus berupa angka bulat >= 0.",
    } as const;
  }

  const bannerUrl = input.banner_url.trim();
  if (bannerUrl && !isValidBannerUrl(bannerUrl)) {
    return {
      error: "URL banner harus diawali https://, http://, atau /.",
    } as const;
  }

  const startMs = Date.parse(input.start_date_iso);
  if (!input.start_date_iso || Number.isNaN(startMs)) {
    return { error: "Jadwal mulai turnamen wajib diisi dengan benar." } as const;
  }

  let registrationDeadline: string | null = null;
  if (input.registration_deadline_iso) {
    const deadlineMs = Date.parse(input.registration_deadline_iso);
    if (Number.isNaN(deadlineMs)) {
      return { error: "Format batas pendaftaran tidak valid." } as const;
    }
    if (deadlineMs > startMs) {
      return {
        error: "Batas pendaftaran tidak boleh melewati jadwal mulai.",
      } as const;
    }
    registrationDeadline = new Date(deadlineMs).toISOString();
  }

  return {
    hasCustomSlug,
    payload: {
      title,
      slug,
      game_mode: input.game_mode as GameMode,
      early_round_format: input.early_round_format as MatchFormat,
      semifinal_format: input.semifinal_format as MatchFormat,
      final_format: input.final_format as MatchFormat,
      description: input.description.trim() || null,
      rules: input.rules.trim() || null,
      banner_url: bannerUrl || null,
      prize_pool: input.prize_pool.trim() || null,
      entry_fee: entryFee,
      max_teams: maxTeams,
      format_type: "single_elimination" as const,
      status: input.status as TournamentStatus,
      registration_deadline: registrationDeadline,
      start_date: new Date(startMs).toISOString(),
    },
  } as const;
}

export async function createTournament(
  input: TournamentInput
): Promise<ActionResult> {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Tidak memiliki akses." };
  }

  const validated = validateInput(input);
  if ("error" in validated) {
    return { ok: false, error: validated.error ?? "Data tidak valid." };
  }

  const { supabase, user } = auth;
  let { data, error } = await supabase
    .from("tournaments")
    .insert({
      ...validated.payload,
      organizer_id: user.id,
    })
    .select("id")
    .single();

  if (error?.code === "23505" && !validated.hasCustomSlug) {
    const suffix = Math.random().toString(36).slice(2, 6);
    const retry = await supabase
      .from("tournaments")
      .insert({
        ...validated.payload,
        slug: `${validated.payload.slug}-${suffix}`,
        organizer_id: user.id,
      })
      .select("id")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return { ok: false, error: mapDbError(error.code, error.message) };
  }

  revalidatePath("/dashboard/tournaments");
  revalidatePath("/dashboard");
  return {
    ok: true,
    id: data?.id,
    message:
      validated.payload.status === "open"
        ? "Turnamen berhasil diterbitkan."
        : "Turnamen berhasil disimpan sebagai draf.",
  };
}

export async function updateTournament(
  id: string,
  input: TournamentInput
): Promise<ActionResult> {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Tidak memiliki akses." };
  }

  if (!id) {
    return { ok: false, error: "ID turnamen tidak valid." };
  }

  const validated = validateInput(input);
  if ("error" in validated) {
    return { ok: false, error: validated.error ?? "Data tidak valid." };
  }

  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from("tournaments")
    .update({
      ...validated.payload,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("organizer_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: mapDbError(error.code, error.message) };
  }

  if (!data) {
    return {
      ok: false,
      error:
        "Turnamen tidak bisa diperbarui. Pastikan kamu adalah organizer turnamen ini.",
    };
  }

  revalidatePath("/dashboard/tournaments");
  revalidatePath(`/dashboard/tournaments/${id}/edit`);
  revalidatePath("/dashboard");
  return {
    ok: true,
    id: data.id,
    message: "Perubahan turnamen berhasil disimpan.",
  };
}

export async function updateTournamentStatus(
  id: string,
  newStatus: TournamentStatus
): Promise<ActionResult> {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Tidak memiliki akses." };
  }

  if (!id || !ALLOWED_STATUSES.includes(newStatus)) {
    return { ok: false, error: "Permintaan ubah status tidak valid." };
  }

  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from("tournaments")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("organizer_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: mapDbError(error.code, error.message) };
  }

  if (!data) {
    return {
      ok: false,
      error:
        "Status tidak bisa diubah. Pastikan kamu adalah organizer turnamen ini.",
    };
  }

  revalidatePath("/dashboard/tournaments");
  revalidatePath(`/dashboard/tournaments/${id}/edit`);
  revalidatePath("/dashboard");

  const labelMap: Record<TournamentStatus, string> = {
    draft: "Draf",
    open: "Pendaftaran Buka",
    closed: "Pendaftaran Ditutup",
    ongoing: "Sedang Berlangsung",
    completed: "Selesai",
    cancelled: "Dibatalkan",
  };

  return {
    ok: true,
    id: data.id,
    message: `Status turnamen diubah ke "${labelMap[newStatus]}".`,
  };
}

export async function deleteTournament(id: string): Promise<ActionResult> {
  const auth = await requireAdmin();
  if ("error" in auth) {
    return { ok: false, error: auth.error ?? "Tidak memiliki akses." };
  }

  if (!id) {
    return { ok: false, error: "ID turnamen tidak valid." };
  }

  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from("tournaments")
    .delete()
    .eq("id", id)
    .eq("organizer_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: mapDbError(error.code, error.message) };
  }

  if (!data) {
    return {
      ok: false,
      error:
        "Turnamen tidak bisa dihapus. Pastikan kamu adalah organizer turnamen ini.",
    };
  }

  revalidatePath("/dashboard/tournaments");
  revalidatePath("/dashboard");
  return { ok: true, message: "Turnamen berhasil dihapus." };
}