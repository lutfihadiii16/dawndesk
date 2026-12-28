import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import TournamentForm from "@/components/TournamentForm";
import type { TournamentRow } from "@/components/TournamentsManager";

export default async function EditTournamentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase
    .from("tournaments")
    .select(
      "id, organizer_id, title, slug, game_mode, early_round_format, semifinal_format, final_format, description, rules, banner_url, prize_pool, entry_fee, max_teams, format_type, status, registration_deadline, start_date, created_at, updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#0E1626] p-8 text-center">
        <h1 className="text-[20px] font-bold text-white">
          Turnamen tidak ditemukan
        </h1>
        <p className="mt-2 text-[13px] text-slate-400">
          {error?.message ?? "Data turnamen mungkin sudah dihapus."}
        </p>
        <Link
          href="/dashboard/tournaments"
          className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
        >
          Kembali ke Kelola Turnamen
        </Link>
      </div>
    );
  }

  if (data.organizer_id !== user.id) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#0E1626] p-8 text-center">
        <h1 className="text-[20px] font-bold text-white">Akses ditolak</h1>
        <p className="mt-2 text-[13px] text-slate-400">
          Hanya organizer turnamen ini yang bisa mengedit datanya.
        </p>
        <Link
          href="/dashboard/tournaments"
          className="mt-5 inline-flex rounded-xl bg-[#00DCFF] px-5 py-2.5 text-[13px] font-bold text-[#06111F] transition hover:bg-cyan-300"
        >
          Kembali ke Kelola Turnamen
        </Link>
      </div>
    );
  }

  return <TournamentForm mode="edit" initialData={data as TournamentRow} />;
}