# Progres 08: Riwayat Kas Shift dan Audit Selisih Laci

**Tanggal:** 29 Desember 2026 (Sesi Pagi)

## Situation
Pada tahap sebelumnya (`05-kas-keluar-uang-laci`), data `starting_cash`, `expected_cash`, dan `actual_cash` sudah tersimpan di tabel `cash_shifts` Supabase setiap kali kasir menutup shift. Namun pada Dashboard Owner (`DashboardView.tsx`), informasi yang terlihat baru status shift yang sedang aktif. Belum tersedia laporan riwayat shift yang sudah ditutup beserta selisih uang lacinya (`G-12` Tahap 2 pada `03-gap-analysis.md`).

## Task
Saya menambahkan tabel **Riwayat Kas Shift & Audit Selisih** khusus untuk `Owner/Manager` di Dashboard agar owner dapat memeriksa riwayat shift sebelumnya, melihat selisih uang fisik dibandingkan ekspektasi sistem (`actual_cash - expected_cash`), dan mengunduh laporannya ke CSV.

## Action
1. **Pengambilan data riwayat shift tertutup (`DashboardView.tsx`):**
  - Saya menambahkan `fetchClosedShifts` untuk mengambil hingga `20` data `cash_shifts` terbaru yang berstatus `Closed` dari Supabase (diurutkan berdasarkan `end_time` menurun).
  - Data otomatis diperbarui kembali saat event `shift-updated` atau `global-sync-complete` berjalan.
2. **Perhitungan selisih dan tabel audit (`DashboardView.tsx`):**
  - Saya menghitung selisih tiap shift dengan rumus `actual_cash - expected_cash` (dengan penjagaan nilai `null`/`undefined` menjadi `0`).
  - Saya menampilkan tabel responsif (`overflow-x-auto` dan angka rata kanan `tabular-nums`) dengan kolom `Operator`, `Waktu Shift`, `Modal Awal`, `Ekspektasi`, `Fisik Aktual`, `Selisih`, serta badge `Status` (`Sesuai`, `Surplus`, `Defisit`). Tabel menampilkan `6` baris awal dengan tombol **Tampilkan semua**.
3. **Ekspor laporan CSV (`DashboardView.tsx`):**
  - Saya menambahkan tombol **Unduh CSV** (`riwayat-kas-shift-noircut-YYYY-MM-DD.csv`) yang sudah dilengkapi sanitasi formula CSV agar aman saat dibuka di Excel maupun Google Sheets.

## Result
Pengecekan `npx tsc --noEmit` lulus dengan `0` error TypeScript. Owner kini bisa memantau riwayat tutup shift beserta status selisih laci (`Sesuai`, `Surplus`, `Defisit`) langsung dari Dashboard dan mengunduh laporannya dalam format CSV.

## Evidence Screenshots

### Tabel Riwayat Kas Shift & Audit Selisih di Dashboard Owner
![Tabel Riwayat Kas Shift dan Audit Selisih pada Dashboard Owner](./screenshots/dashboard-riwayat-shift-selisih.png)

## Daftar Commit
- `79e3cf2` - feat: tambah riwayat kas shift, audit selisih laci, dan ekspor CSV