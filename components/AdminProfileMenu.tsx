"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type AdminProfileMenuProps = {
  displayName: string;
  email: string;
};

export default function AdminProfileMenu({
  displayName,
  email,
}: AdminProfileMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "AD";

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error("Gagal logout:", error.message);
        setLoading(false);
        return;
      }
      window.location.href = "/login";
    } catch (err) {
      console.error("Gagal logout:", err);
      setLoading(false);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0E1626] px-3 py-1.5 text-left transition hover:border-cyan-400/50"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0E3247] text-xs font-bold text-[#00DCFF]">
          {initials}
        </span>
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold text-white">
            {displayName}
          </span>
          {/* Sementara diset Admin Panitia; nanti dihubungkan ke kolom role database */}
          <span className="block text-[11px] text-slate-400">
            Admin Panitia
          </span>
        </span>
        <svg
          className={`h-4 w-4 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-slate-700/80 bg-[#0E1626] p-2 shadow-2xl shadow-black/50">
          <div className="border-b border-slate-800 px-3 py-2">
            <p className="truncate text-sm font-semibold text-white">
              {displayName}
            </p>
            <p className="truncate text-xs text-slate-400">{email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loading}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-60"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="m16 17 5-5-5-5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {loading ? "Keluar..." : "Logout"}
          </button>
        </div>
      )}
    </div>
  );
}