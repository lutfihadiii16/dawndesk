"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import logoIcon from "@/app/icon.png";

type IconName =
  | "grid"
  | "trophy"
  | "shield"
  | "bracket"
  | "swords"
  | "chart"
  | "settings";

const menuItems: { label: string; href: string; icon: IconName }[] = [
  { label: "Dashboard", href: "/dashboard", icon: "grid" },
  { label: "Kelola Turnamen", href: "/dashboard/tournaments", icon: "trophy" },
  { label: "Verifikasi Tim", href: "/dashboard/verifications", icon: "shield" },
  { label: "Jadwal & Bracket", href: "/dashboard/schedule", icon: "bracket" },
  { label: "Validasi Skor", href: "/dashboard/scores", icon: "swords" },
  { label: "Laporan", href: "/dashboard/reports", icon: "chart" },
  { label: "Pengaturan", href: "/dashboard/settings", icon: "settings" },
];

function MenuIcon({ name }: { name: IconName }) {
  const baseProps = {
    className: "h-4 w-4 shrink-0",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "grid":
      return (
        <svg {...baseProps}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "trophy":
      return (
        <svg {...baseProps}>
          <path d="M6 9H4a2 2 0 0 1-2-2V5h4" />
          <path d="M18 9h2a2 2 0 0 0 2-2V5h-4" />
          <path d="M6 4h12v5a6 6 0 0 1-12 0V4Z" />
          <path d="M12 15v4" />
          <path d="M8 20h8" />
        </svg>
      );
    case "shield":
      return (
        <svg {...baseProps}>
          <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "bracket":
      return (
        <svg {...baseProps}>
          <path d="M4 6h5v12H4" />
          <path d="M9 12h6" />
          <path d="M20 6h-5v12h5" />
        </svg>
      );
    case "swords":
      return (
        <svg {...baseProps}>
          <path d="m14.5 17.5-11-11V3h3.5l11 11" />
          <path d="m13 19 6-6" />
          <path d="m16 16 4 4" />
          <path d="m19 21 2-2" />
          <path d="m9.5 17.5 11-11V3H17L6 14" />
        </svg>
      );
    case "chart":
      return (
        <svg {...baseProps}>
          <path d="M4 20V10" />
          <path d="M10 20V4" />
          <path d="M16 20v-7" />
          <path d="M22 20H2" />
        </svg>
      );
    case "settings":
      return (
        <svg {...baseProps}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
  }
}

export default function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-[230px] shrink-0 flex-col border-r border-slate-800/80 bg-[#080F1D] md:flex">
      <div className="px-5 pt-6 pb-5">
        <Link href="/dashboard" className="inline-flex items-center gap-3">
          <img
            src={logoIcon.src}
            alt="DawnDesk"
            className="h-10 w-10 rounded-lg object-contain"
          />
        </Link>
        <p className="mt-4 text-[11px] font-semibold tracking-[0.2em] text-slate-400">
          ADMIN PANEL
        </p>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {menuItems.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "border border-cyan-500/40 bg-cyan-500/10 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.12)]"
                  : "border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
              }`}
            >
              <MenuIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}