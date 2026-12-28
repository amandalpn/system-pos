# Progres 05: Kas Keluar, Uang Laci Tutup Shift, dan Alur Kasir Tuntas

**Tanggal:** 28 Desember 2026 (Sesi Sore - Arahan Kang Aldy)

## Situation
Berdasarkan evaluasi dari Kang Aldy, fitur Kas Keluar sebelumnya sudah bisa mencatat pengeluaran, tetapi belum tersambung ke rumus **Kas yang Diharapkan (`expected_cash`)** saat Tutup Shift di `handleCloseShift` (`POSTerminalView.tsx`) dan `selectShiftSummary` (`dashboardSelectors.ts`). Selain itu, saya menemukan beberapa kendala lain saat pengujian: data Kas Keluar dan Tip Kapster baru tersimpan di `localStorage`, shift berstatus `Open` belum sinkron lintas browser, kasir masih bisa melakukan checkout tanpa memilih kapster, modal struk bisa tertutup saat mengklik area luar, dan tombol **Lanjut ke POS** di Antrean belum mengisi keranjang maupun mengosongkan kursi.

## Task
Saya menuntaskan alur Kas Keluar dan Uang Laci dari sisi perhitungan, database Supabase, layar POS, hingga Dashboard dengan target verifikasi **`Rp 270.000`** (berasal dari `Modal Awal Rp 200.000 + Penjualan Tunai Rp 100.000 - Kas Keluar Rp 30.000`), sekaligus menutup seluruh celah alur kasir yang ditemukan selama pengujian manual.

## Action
1. **Menyambungkan Kas Keluar ke Tutup Shift (`handleCloseShift` dan `selectShiftSummary`):**
  - Saya memperbarui `POSTerminalView.tsx`, `dashboardSelectors.ts`, `App.tsx`, dan `DashboardView.tsx` agar `expected_cash` menghitung `Modal Awal + Penjualan Tunai (Online + Offline) - Kas Keluar Shift Ini`.
  - Saya memfilter Kas Keluar berdasarkan `shiftId` di `barbershopOps.ts` supaya pengeluaran dari shift lama yang sudah ditutup tidak ikut memotong uang laci shift baru.
  - Saya menampilkan rincian Modal Awal, Penjualan Tunai, Total Kas Keluar Shift Ini, dan Kas yang Diharapkan di modal Tutup Shift Harian.
2. **Persistensi Supabase dan Sinkronisasi Lintas Browser:**
  - Saya membuat tabel `public.petty_cash_entries` (`supabase/migrations/20261228_create_petty_cash_entries.sql`) dan `public.capster_tips` (`supabase/migrations/20261228_create_capster_tips.sql`) di Supabase beserta index dan RLS policy.
  - Saya menyinkronkan shift `Open` hari ini lintas browser di `POSTerminalView.tsx` dan `useDashboardData.ts` (dibatasi `start_time >= startOfTodayJakarta` agar shift lama dari hari sebelumnya tidak ikut termuat), serta membatasi `hasPendingClose` agar hanya mengecek `shift_id` yang aktif.
  - Saya memperbaiki tombol **Sinkronkan Antrean** di Dashboard supaya langsung menjalankan `flushMutationQueue()`.
3. **Transparansi, Hak Akses, dan Alur Kasir Tablet:**
  - Saya menampilkan nama pencatat (`Oleh: ...`) pada setiap baris Kas Keluar, menambahkan tombol hapus Tip Kapster, membatasi aksi hapus Kas Keluar dan Tip Kapster hanya untuk Owner/Manager, serta menambahkan tombol **Unduh CSV Kas Keluar & Tip** di Dashboard.
  - Saya mewajibkan pemilihan kapster di `CartPanel.tsx` sebelum tombol **Bayar & Cetak Struk** bisa ditekan.
  - Saya merender `ReceiptModal` melalui `createPortal` (`z-[80]`) dengan tata letak 2 kolom dan menghapus `onClick` pada backdrop agar modal struk hanya bisa ditutup lewat tombol **X** atau **Tutup**.
  - Saya menggabungkan tombol Kas Keluar, Riwayat, dan Tutup Shift ke dalam 1 dropdown **Kelola Shift** di `ProductCatalog.tsx` supaya area katalog layanan lebih lega di tablet.
  - Saya menghubungkan Antrean Walk-in dengan pilihan Pelanggan Terdaftar dan tombol **Lanjut ke POS** yang langsung menyimpan status **Selesai** ke `localStorage` secara sinkron (mengosongkan kursi) serta mengisi tamu, layanan, dan kapster ke keranjang POS.

## Result
Perhitungan Kas yang Diharapkan di layar Terminal POS dan Dashboard sudah konsisten menunjukkan **`Rp 270.000`** (`200.000 + 100.000 - 30.000`). Data Kas Keluar, Tip Kapster, dan Shift Aktif tetap bertahan saat browser di-refresh serta sinkron lintas browser. Pengecekan `npx tsc --noEmit` lulus tanpa error, dan seluruh alur dari Antrean hingga Tutup Shift sudah saya verifikasi secara manual.

## Daftar Commit
- `669faba` - feat: integrasi kas keluar ke tutup shift dan migrasi Supabase

## Evidence Screenshots

### Perhitungan Tutup Shift Rp 270.000 & Kas Keluar dengan Nama Pencatat
![Tutup Shift Rp 270.000](./screenshots/pos-tutup-shift-270rb.png)

![Modal Kas Keluar dengan Nama Pencatat](./screenshots/pos-kas-keluar-modal.png)

### Terminal POS Responsif, Dropdown Kelola Shift, & Otomatis Isi dari Antrean
![Terminal POS Responsif Split](./screenshots/pos-responsive-split.png)

![Dropdown Kelola Shift](./screenshots/pos-kelola-shift-dropdown.png)

![Keranjang Terisi Otomatis dari Antrean](./screenshots/pos-keranjang-dari-antrean.jpg)

