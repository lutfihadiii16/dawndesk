"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/utils/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const supabase = createClient();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agree, setAgree] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const cleanUsername = username.trim().toLowerCase();

    if (cleanUsername.length < 3) {
      setError("Username minimal 3 karakter.");
      return;
    }

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Password dan konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);

    try {
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", cleanUsername)
        .maybeSingle();

      if (existingUser) {
        setError("Username sudah digunakan. Silakan pilih username lain.");
        setLoading(false);
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          data: {
            username: cleanUsername,
            full_name: username.trim(),
          },
        },
      });

      if (signUpError) {
        if (signUpError.message.includes("User already registered")) {
          setError("Email ini sudah terdaftar. Silakan langsung masuk.");
        } else {
          setError(signUpError.message);
        }
        setLoading(false);
        return;
      }

      if (data.session) {
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setSuccessMsg(
        "Pendaftaran berhasil! Silakan cek kotak masuk email kamu untuk memverifikasi akun sebelum login."
      );
      setLoading(false);
    } catch {
      setError("Terjadi kesalahan jaringan. Silakan coba lagi.");
      setLoading(false);
    }
  };

  const inputClass =
    "w-full h-12 rounded-md border border-[#00B8E6] bg-[#111827] px-5 text-[13px] text-white placeholder-[#8A97AB] focus:border-[#00D4FF] focus:outline-none transition";

  return (
    <div className="min-h-screen w-full text-white flex flex-col bg-[#060B14]">
      {/* Top Bar */}
      <header className="w-full bg-[#060B14] border-b border-[#12294D] flex items-center justify-between pl-4 pr-6 sm:pr-20 py-2">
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

      {/* Main Register Area */}
      <main className="flex-1 flex items-start justify-center px-4 pt-20 sm:pt-36 pb-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8">
            <h1 className="text-[30px] sm:text-[32px] font-bold leading-tight text-white">
              Daftar ke Dawndesk
            </h1>
            <p className="text-[12px] sm:text-[13px] text-[#9FB0C7] leading-tight">
              Buat akun untuk mulai mengelola turnamen Mobile Legends.
            </p>
          </div>

          {successMsg && (
            <div className="mb-5 rounded-md border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-[12px] text-emerald-300">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleRegister}>
            <input
              type="text"
              required
              disabled={loading}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className={inputClass}
            />

            <input
              type="email"
              required
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className={`mt-[22px] ${inputClass}`}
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

            <input
              type="password"
              required
              disabled={loading}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Konfirmasi Password"
              className={`mt-[22px] ${inputClass}`}
            />

            {error && <p className="mt-2 text-[12px] text-red-400">{error}</p>}

            <label className="mt-3 inline-flex items-center gap-2 text-[12px] text-white cursor-pointer select-none">
              <input
                type="checkbox"
                required
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="h-4 w-4 rounded-[3px] accent-white cursor-pointer"
              />
              <span>Saya menyetujui Syarat &amp; Ketentuan Dawndesk</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-4 w-full h-12 rounded-full bg-[#00D4FF] text-[16px] font-bold text-[#051020] uppercase hover:bg-[#22DBFF] disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? "MEMPROSES..." : "DAFTAR"}
            </button>

            <p className="mt-5 text-center text-[12px] text-[#9FB0C7]">
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-bold text-[#00D4FF] hover:text-[#5CE8FF] transition"
              >
                Login
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
