import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DawnDesk — Mobile Legends Tournament Management",
  description:
    "Command center turnamen Mobile Legends di Land of Dawn: kelola tim, jadwal pertandingan, bracket, dan verifikasi pendaftaran.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#050814] text-slate-50`}
      >
        {children}
      </body>
    </html>
  );
}
