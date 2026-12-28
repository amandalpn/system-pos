# Progres 01: Setup Supabase dan Perbaikan Shift Kasir

**Tanggal:** 27 Desember 2026 (Pasca-fork dari `upstream/main`)

## Situation
Setelah melakukan fork dari repository dasar (`upstream/main`), saya perlu menghubungkan aplikasi ke project Supabase sendiri agar bisa berjalan di lokal. Saat pengujian awal, saya menemukan tiga kendala teknis: query aplikasi masih memanggil tabel `discounts` yang sudah tidak ada, trigger subtotal di `supabase/schema.sql` belum mengalikan `quantity`, serta perhitungan kas tunai saat Tutup Shift belum difilter berdasarkan `shift_id` yang aktif.

## Task
Saya bertugas menghubungkan aplikasi ke project Supabase sendiri dari lingkungan lokal, menghilangkan error query database, memperbaiki trigger subtotal di server, serta memastikan hitungan kas saat Tutup Shift hanya menghitung transaksi milik `shift_id` yang sedang berjalan.

## Action
- Saya mengatur `.env.local` untuk koneksi ke project Supabase dan mengecualikan dokumen analisis internal di `.gitignore` pada tahap setup awal (aturan ignore ini kemudian saya buka kembali saat tahap dokumentasi).
- Saya menghapus pemanggilan fetch ke tabel `discounts` yang sudah tidak ada di skema database.
- Saya memperbaiki trigger subtotal di `supabase/schema.sql` agar mengalikan harga layanan dengan `quantity`.
- Saya menambahkan pengiriman `shift_id` pada setiap transaksi POS baru dan memfilter transaksi tunai saat Tutup Shift berdasarkan `shift_id` aktif, termasuk transaksi tunai yang ada di antrean offline.

## Result
Aplikasi berjalan stabil di lokal dengan project Supabase sendiri, error query sudah hilang, perhitungan subtotal di server sesuai (`harga * quantity`), dan saldo kas saat Tutup Shift tidak lagi tercampur dengan transaksi dari shift sebelumnya.

## Evidence
Belum ada arsip screenshot pada tahap awal ini, jadi bukti perubahan tercatat pada riwayat commit Git di bawah.

## Daftar Commit
- `7377eaa` - chore: ignore personal docs and comment storage RLS alter for Supabase setup
- `d9c388d` - fix: multiply item quantity in subtotal trigger and remove dropped discounts fetch
- `f90b952` - fix: kirim shift_id saat transaksi dan perbaiki hitungan tutup shift