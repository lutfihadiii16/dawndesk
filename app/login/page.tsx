"use client";

import Link from "next/link";
import { useState } from "react";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    alert(`Login untuk: ${identifier}`);
  };

  return (
    <div
      className="min-h-screen w-full text-white flex flex-col"
      style={{
        background:
          "radial-gradient(ellipse 75% 65% at 50% 42%, #0F2344 0%, #08152B 58%, #050D1C 100%)",
      }}
    >
      {/* Top Bar */}
      <header className="relative w-full border-b border-[#162B4D] flex items-center justify-between pr-6 sm:pr-10">
        <div className="relative px-5 sm:px-7 py-2.5">
          <Link href="/" className="inline-flex items-center">
            <img
              src="/logo-dawndesk.png"
              alt="Dawndesk"
              className="h-11 w-auto object-contain"
            />
          </Link>
          <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-[#00E5FF]" />
        </div>

        <nav className="flex items-center gap-5">
          <Link
            href="/login"
            className="text-[11px] font-bold tracking-[0.08em] text-white uppercase hover:text-[#00E5FF] transition"
          >
            LOGIN
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-[#2563EB] px-4 py-1.5 text-[11px] font-bold tracking-[0.08em] text-white uppercase hover:bg-blue-500 transition"
          >
            DAFTAR
          </Link>
        </nav>
      </header>

      {/* Main Login Area */}
      <main className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-[490px]">
          <div className="mb-5">
            <h1 className="text-[28px] sm:text-[30px] font-bold leading-tight tracking-[-0.01em] text-white">
              Masuk ke Dawndesk
            </h1>
            <p className="mt-1 text-[11px] sm:text-[12px] text-[#9FB0C7]">
              Selamat datang kembali ! Silahkan masuk ke akunmu
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Username atau email"
              className="w-full rounded-[6px] border border-[#1E3B63] bg-[#091830]/90 px-4 py-3.5 text-[12px] sm:text-[13px] text-white placeholder-[#768BA6] focus:border-[#00E5FF] focus:outline-none transition"
            />

            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-[6px] border border-[#1E3B63] bg-[#091830]/90 px-4 py-3.5 text-[12px] sm:text-[13px] text-white placeholder-[#768BA6] focus:border-[#00E5FF] focus:outline-none transition"
            />

            <div className="flex items-center justify-between pt-0.5 text-[11px]">
              <label className="inline-flex items-center gap-2 text-[#D5E1F0] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-3.5 w-3.5 rounded-[2px] border border-[#8FA4BF] bg-white accent-[#00E5FF] cursor-pointer"
                />
                <span>Selalu ingat di perangkat ini</span>
              </label>

              <Link
                href="/login"
                className="font-medium text-[#00A8E8] hover:text-[#00E5FF] transition"
              >
                Lupa Password ?
              </Link>
            </div>

            <button
              type="submit"
              className="mt-2 w-full rounded-[6px] bg-[#00E5FF] py-3.5 text-[12px] sm:text-[13px] font-bold tracking-[0.08em] text-[#051020] uppercase hover:bg-[#22E8FF] transition cursor-pointer"
            >
              LOGIN
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
