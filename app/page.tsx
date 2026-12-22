"use client";

import Link from "next/link";
import { useState } from "react";

const FEATURES = [
  {
    num: "01",
    title: "Jelajahi turnamen aktif",
  },
  {
    num: "02",
    title: "Daftarkan roster tim & bukti bayar",
  },
  {
    num: "03",
    title: "Pantau jadwal & bagan pertandingan",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Pilih turnamen yang dibuka",
    desc: "Cek jadwal, slot, dan hadiah sebelum memilih.",
  },
  {
    num: "02",
    title: "Daftarkan dan verifikasi tim",
    desc: "Kirim roster dan bukti bayar untuk diverifikasi.",
  },
  {
    num: "03",
    title: "Jalankan pertandingan",
    desc: "Ikuti jadwal dan lawan yang tertera di bagan.",
  },
  {
    num: "04",
    title: "Pantau skor dan hasil akhir",
    desc: "Lihat pembaruan skor dan hasil di bagan turnamen.",
  },
];

const TOURNAMENTS = [
  {
    num: "01",
    format: "SINGLE ELIMINATION • 5V5",
    name: "Dawn Open Cup",
    date: "12 Des 2026",
    slots: "32 tim",
    prize: "Rp5.000.000",
  },
  {
    num: "02",
    format: "SINGLE ELIMINATION • 5V5",
    name: "Nexus Night Clash",
    date: "19 Des 2026",
    slots: "16 tim",
    prize: "Rp3.000.000",
  },
  {
    num: "03",
    format: "SINGLE ELIMINATION • 5V5",
    name: "Rising Legends Cup",
    date: "26 Des 2026",
    slots: "32 tim",
    prize: "Rp7.500.000",
  },
  {
    num: "04",
    format: "SINGLE ELIMINATION • 5V5",
    name: "Dawndesk Grand Showdown",
    date: "30 Des 2026",
    slots: "64 tim",
    prize: "Rp12.000.000",
  },
];

const FAQS = [
  {
    q: "Bagaimana cara mendaftarkan tim?",
    a: "Pilih turnamen yang tersedia, isi roster tim, lalu unggah bukti bayar jika diminta. Pantau status verifikasi di halaman turnamen.",
  },
  {
    q: "Berapa pemain yang harus didaftarkan?",
    a: "Setiap tim wajib mendaftarkan minimal 5 pemain inti (dan diperbolehkan menambahkan pemain cadangan sesuai ketentuan masing-masing turnamen).",
  },
  {
    q: "Kapan pendaftaran tim dinyatakan terverifikasi?",
    a: "Pendaftaran diverifikasi oleh admin setelah data roster lengkap dan bukti pembayaran berhasil dikonfirmasi.",
  },
  {
    q: "Di mana saya bisa melihat jadwal pertandingan?",
    a: "Seluruh jadwal, lawan, dan pembaruan skor dapat dilihat langsung pada halaman detail turnamen dan bagan pertandingan.",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen w-full bg-[#060B14] text-white scroll-smooth">
      {/* Navbar */}
      <header className="sticky top-0 z-50 w-full bg-[#060B14]/90 backdrop-blur-md border-b border-[#16355A]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <img
              src="/logo-dawndesk.png"
              alt="Dawndesk"
              className="h-12 w-auto object-contain"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-[13px] font-medium">
            <a
              href="#beranda"
              className="text-[#00D4FF] font-semibold transition"
            >
              Beranda
            </a>
            <a
              href="#turnamen"
              className="text-[#9FB0C7] hover:text-white transition"
            >
              Turnamen
            </a>
            <a
              href="#cara-kerja"
              className="text-[#9FB0C7] hover:text-white transition"
            >
              Cara Kerja
            </a>
            <a
              href="#faq"
              className="text-[#9FB0C7] hover:text-white transition"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-4 sm:gap-6">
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
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        id="beranda"
        className="max-w-7xl mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[#00D4FF] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF]" />
              Solusi Lengkap Turnamen Mobile Legends
            </span>

            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.08] tracking-tight text-white uppercase">
              Temukan Turnamen, Bawa Timmu Jadi Juara
            </h1>

            <p className="mt-5 text-[14px] sm:text-[15px] text-[#9FB0C7] max-w-lg leading-relaxed">
              Temukan kompetisi Mobile Legends, daftarkan roster, dan ikuti
              perjalanan timmu dari pertandingan pertama hingga final.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#turnamen"
                className="inline-flex items-center gap-2 rounded-md bg-[#00D4FF] px-6 py-3 text-[13px] font-bold text-[#051020] hover:bg-[#22DBFF] transition"
              >
                Cari Turnamen ↗
              </a>
              <Link
                href="/register"
                className="inline-flex items-center rounded-md border border-[#1E3A5F] bg-[#0B1324] px-6 py-3 text-[13px] font-bold text-white hover:border-[#00D4FF] transition"
              >
                Daftar Sekarang
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#16355A] bg-[#0B1324] overflow-hidden shadow-2xl">
              <div className="relative aspect-[16/10] w-full bg-[#0D1A30]">
                <img
                  src="/hero-arena.png"
                  alt="Mobile Legends Arena"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-3 rounded bg-[#060B14]/85 border border-[#00D4FF]/40 px-3 py-1 text-[10px] font-semibold tracking-wider text-[#00D4FF] uppercase backdrop-blur-sm">
                  • Sistem Single Elimination
                </div>
              </div>
              <div className="px-5 py-4 flex items-center justify-between border-t border-[#16355A]">
                <div>
                  <p className="text-[10px] font-semibold tracking-widest text-[#00D4FF] uppercase">
                    Arena Dawndesk
                  </p>
                  <p className="text-[15px] font-bold text-white mt-0.5">
                    Mobile Legends: Bang Bang
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#8A97AB] uppercase">
                  Format / 5V5
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01 / Features */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-[#122640]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold tracking-widest text-[#00D4FF] uppercase">
              — 01 / Untuk Pemain dan Tim
            </p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold leading-tight text-white">
              Semua kebutuhan tim, dalam satu alur
            </h2>
            <p className="mt-3 text-[13px] text-[#9FB0C7]">
              Pendaftaran dan informasi pertandingan tersedia di satu tempat.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {FEATURES.map((item) => (
              <div
                key={item.num}
                className="flex items-center justify-between rounded-lg border border-[#16355A] bg-[#0B1324] px-5 py-4 hover:border-[#00D4FF]/60 transition"
              >
                <div className="flex items-center gap-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded bg-[#00D4FF]/15 text-[#00D4FF] text-xs font-bold">
                    ✓
                  </span>
                  <span className="text-[14px] font-semibold text-white">
                    {item.title}
                  </span>
                </div>
                <span className="text-[12px] font-semibold text-[#5E728E]">
                  {item.num}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 02 / How It Works */}
      <section
        id="cara-kerja"
        className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-[#122640]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold tracking-widest text-[#00D4FF] uppercase">
              — 02 / Alur Kompetisi
            </p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold leading-tight text-white">
              Dari pendaftaran sampai hasil akhir, tetap terarah
            </h2>
            <p className="mt-3 text-[13px] text-[#9FB0C7]">
              Empat langkah untuk membawa timmu dari pendaftaran ke papan hasil.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-4 rounded-lg border border-[#16355A] bg-[#0B1324] px-5 py-4 hover:border-[#00D4FF]/60 transition"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#00D4FF]/15 text-[#00D4FF] text-[12px] font-bold">
                  {step.num}
                </span>
                <div>
                  <h3 className="text-[14px] font-bold text-white">
                    {step.title}
                  </h3>
                  <p className="text-[12px] text-[#9FB0C7] mt-0.5">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 / Tournaments */}
      <section
        id="turnamen"
        className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-[#122640]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-[#00D4FF] uppercase">
              — 03 / Jadwal Turnamen
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-white">
              Turnamen Mobile Legends
            </h2>
            <p className="mt-2 text-[13px] text-[#9FB0C7]">
              Pilih jadwal yang cocok dan ajak timmu bertanding.
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded border border-[#16355A] bg-[#0B1324] px-3 py-1.5 text-[11px] font-semibold text-[#00D4FF]">
            • CONTOH JADWAL 2026
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {TOURNAMENTS.map((t) => (
            <div
              key={t.num}
              className="rounded-xl border border-[#16355A] bg-[#0B1324] p-6 hover:border-[#00D4FF] transition flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold tracking-widest text-[#00D4FF] uppercase">
                    {t.format}
                  </p>
                  <h3 className="mt-1.5 text-xl font-bold text-white">
                    {t.name}
                  </h3>
                </div>
                <span className="text-2xl font-bold text-[#1E3A5F]">
                  {t.num}
                </span>
              </div>

              <div className="mt-6 pt-4 border-t border-[#16355A] grid grid-cols-3 gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6E829D]">
                    Tanggal
                  </p>
                  <p className="text-[13px] font-bold text-white mt-0.5">
                    {t.date}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6E829D]">
                    Slot Tim
                  </p>
                  <p className="text-[13px] font-bold text-white mt-0.5">
                    {t.slots}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#6E829D]">
                    Total Hadiah
                  </p>
                  <p className="text-[13px] font-bold text-[#00D4FF] mt-0.5">
                    {t.prize}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 04 / FAQ */}
      <section
        id="faq"
        className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-[#122640]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold tracking-widest text-[#00D4FF] uppercase">
              — 04 / FAQ
            </p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold leading-tight text-white">
              Yang sering ditanyakan
            </h2>
            <p className="mt-3 text-[13px] text-[#9FB0C7]">
              Informasi pendaftaran untuk kapten dan anggota tim.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-lg border border-[#16355A] bg-[#0B1324] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-[14px] font-semibold text-white">
                      {item.q}
                    </span>
                    <span className="text-[#00D4FF] text-lg font-bold ml-4">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-[13px] text-[#9FB0C7] leading-relaxed border-t border-[#122640] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-20">
        <div className="rounded-2xl border border-[#16355A] bg-[#0B1324] px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Siap bawa timmu bertanding?
            </h2>
            <p className="mt-2 text-[13px] text-[#9FB0C7]">
              Temukan turnamen dan daftarkan timmu untuk pertandingan berikutnya.
            </p>
          </div>
          <a
            href="#turnamen"
            className="inline-flex w-fit items-center gap-2 rounded-md bg-[#00D4FF] px-6 py-3 text-[13px] font-bold text-[#051020] hover:bg-[#22DBFF] transition"
          >
            Jelajahi Turnamen ↗
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#16355A] bg-[#060B14]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#8A97AB]">
          <p>© Dawndesk 2026</p>
          <div className="flex items-center gap-6">
            <span className="uppercase tracking-wider text-[10px] text-[#5E728E]">
              Kontak
            </span>
            <a
              href="https://wa.me/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#00D4FF] transition"
            >
              WhatsApp ↗
            </a>
            <a
              href="https://instagram.com/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#00D4FF] transition"
            >
              Instagram ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
