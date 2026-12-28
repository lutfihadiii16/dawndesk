import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import DashboardSidebar from "@/components/DashboardSidebar";
import AdminProfileMenu from "@/components/AdminProfileMenu";

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-[#070C16] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px]">
        <div className="hidden w-[240px] shrink-0 border-r border-slate-800/80 bg-[#080F1D]/80 md:block" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-[72px] items-center justify-between border-b border-slate-800/80 bg-[#080F1D]/80 px-6">
            <div className="h-10 w-full max-w-[440px] animate-pulse rounded-xl bg-[#0E1626]" />
            <div className="flex shrink-0 items-center gap-3">
              <div className="h-10 w-10 animate-pulse rounded-xl bg-[#0E1626]" />
              <div className="h-10 w-36 animate-pulse rounded-xl bg-[#0E1626]" />
            </div>
          </div>
          <main className="flex-1 p-6">
            <div className="space-y-4">
              <div className="h-8 w-64 animate-pulse rounded-lg bg-[#0E1626]" />
              <div className="h-28 w-full animate-pulse rounded-2xl bg-[#0E1626]" />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

async function DashboardShell({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  const { data: profile, error: profileError } = user
    ? await supabase
        .from("profiles")
        .select("full_name, username, role")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null, error: null };

  if (!user || !profile || profile.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070C16] p-6 text-white">
        <div className="w-full max-w-xl rounded-2xl border border-amber-500/40 bg-[#0E1626] p-6">
          <h1 className="text-lg font-bold text-amber-400">
            DEBUG AKSES ADMIN (Sementara)
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Redirect dimatikan sementara supaya penyebabnya langsung kelihatan.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-[#070C16] p-4 text-xs text-cyan-300">
            {JSON.stringify(
              {
                userId: user?.id ?? null,
                email: user?.email ?? null,
                authError: authError?.message ?? null,
                profile,
                profileError: profileError?.message ?? null,
              },
              null,
              2
            )}
          </pre>
        </div>
      </div>
    );
  }

  const displayName =
    profile.full_name ||
    profile.username ||
    user.email?.split("@")[0] ||
    "Admin Panitia";

  return (
    <div className="min-h-screen bg-[#070C16] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px]">
        <DashboardSidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="relative z-40 flex h-[72px] items-center justify-between gap-4 border-b border-slate-800/80 bg-[#080F1D]/80 px-6 backdrop-blur">
            <div className="relative w-full max-w-[440px]">
              <svg
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                placeholder="Cari turnamen, tim, atau peserta..."
                className="h-10 w-full rounded-xl border border-slate-800 bg-[#0E1626] pl-10 pr-4 text-[13px] text-white placeholder-slate-400 outline-none transition focus:border-cyan-400/60"
              />
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                aria-label="Notifikasi"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-[#0E1626] text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
              >
                <svg
                  className="h-[18px] w-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                >
                  <path
                    d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9ZM10.3 21a1.94 1.94 0 0 0 3.4 0"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#F59E0B] ring-2 ring-[#0E1626]" />
              </button>

              <AdminProfileMenu
                displayName={displayName}
                email={user.email ?? ""}
              />
            </div>
          </header>

          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}