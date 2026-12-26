"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createClient } from "@/utils/supabase/client";

function LoginForm() {
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      let emailToLogin = identifier.trim();

      if (!emailToLogin.includes("@")) {
        const { data: resolvedEmail, error: rpcError } = await supabase.rpc(
          "get_email_by_username",
          { p_username: emailToLogin }
        );

        if (rpcError || !resolvedEmail) {
          setErrorMsg(
            "Username tidak ditemukan. Coba masuk menggunakan alamat email."
          );
          setLoading(false);
          return;
        }

        emailToLogin = resolvedEmail;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: emailToLogin,
        password,
      });

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setErrorMsg("Email/username atau password salah.");
        } else if (error.message.includes("Email not confirmed")) {
          setErrorMsg(
            "Email belum diverifikasi. Cek kotak masuk email kamu terlebih dahulu."
          );
        } else {
          setErrorMsg(error.message);
        }
        setLoading(false);
        return;
      }

      window.location.href = nextPath;
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan. Silakan coba lagi.");
      setLoading(false);
    }
  };

  const inputClass =
    "w-full h-12 rounded-md border border-[#00B8E6] bg-[#111827] px-5 text-[13px] text-white placeholder-[#8A97AB] focus:border-[#00D4FF] focus:outline-none transition";

  return (
    <div className="min-h-screen w-full text-white flex flex-col bg-[#060B14]">
      {/* Top Bar */}
      <header className="w-full bg-[#060B14] border-b border-[#16355A] flex items-center justify-between pl-4 pr-6 sm:pr-20 py-2">
        <Link href="/" className="inline-flex items-center">
          <img
            src="/logo-dawndesk.png"
            alt="Dawndesk"
            className="h-14 w-auto object-contain"
          />
        </Link>

        <nav className="flex items-center gap-6">
          <Link
            href="/login"
            className="text-[13px] font-bold text-white hover:text-[#00D4FF] transition"
          >
            Masuk
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-[#00D4FF] px-5 py-2.5 text-[13px] font-bold text-[#051020] hover:bg-[#22DBFF] transition"
          >
            Daftar Sekarang
          </Link>
        </nav>
      </header>

      {/* Main Login Area */}
      <main className="flex-1 flex items-start justify-center px-4 pt-24 sm:pt-36 pb-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8">
            <h1 className="text-[30px] sm:text-[32px] font-bold leading-tight text-white">
              Masuk ke Dawndesk
            </h1>
            <p className="text-[12px] sm:text-[13px] text-[#9FB0C7] leading-tight">
              Selamat datang kembali ! Silahkan masuk ke akunmu
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 rounded-md border border-red-500/50 bg-red-500/10 px-4 py-3 text-[12px] text-red-300">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <input
              type="text"
              required
              disabled={loading}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Username atau email"
              className={inputClass}
            />

            <input
              type="password"
              required
              disabled={loading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={`mt-[22px] ${inputClass}`}
            />

            <div className="mt-2 flex items-center justify-between text-[12px]">
              <label className="inline-flex items-center gap-2 text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded-[3px] accent-white cursor-pointer"
                />
                <span>Selalu ingat di perangkat ini</span>
              </label>

              <Link
                href="/login"
                className="font-bold text-[#00D4FF] hover:text-[#5CE8FF] transition"
              >
                Lupa Password ?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 w-full h-12 rounded-full bg-[#00D4FF] text-[16px] font-bold text-[#051020] uppercase hover:bg-[#22DBFF] disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? "MEMPROSES..." : "LOGIN"}
            </button>

            <p className="mt-5 text-center text-[12px] text-[#9FB0C7]">
              Belum punya akun?{" "}
              <Link
                href="/register"
                className="font-bold text-[#00D4FF] hover:text-[#5CE8FF] transition"
              >
                Daftar di sini
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#060B14] text-white flex items-center justify-center text-sm text-[#9FB0C7]">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}