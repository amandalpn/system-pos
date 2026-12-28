# Progres 03: Fitur Operasional Kasir Awal

**Tanggal:** 27 Desember 2026

## Situation
Untuk mendukung operasional kasir barbershop harian di tablet Android, saya melihat aplikasi membutuhkan beberapa fitur tambahan, seperti antrean walk-in, pengiriman struk ke WhatsApp, riwayat transaksi dan pembatalan (Void) dengan PIN, dukungan kertas thermal `58mm`/`80mm`, serta pencatatan awal kas keluar dan tip kapster.

## Task
Saya membangun rangkaian fitur operasional harian kasir tersebut tanpa mengubah struktur tabel maupun enum utama yang sudah ada di Supabase.

## Action
1. Saya menambahkan papan Antrean Walk-in dengan 3 status kursi (Kursi 1, Kursi 2, dan Kursi 3, sesuai konstanta `DEFAULT_CHAIRS = [1, 2, 3]` di `QueueView.tsx`).
2. Saya menambahkan tombol Kirim via WhatsApp, pilihan lebar kertas cetak `58mm`/`80mm`, dan tombol cepat nominal tunai pada modal struk.
3. Saya menambahkan Riwayat Transaksi dan fitur Void ber-PIN Owner (dengan PIN default pengujian `123456` di `src/utils/voidPin.ts`).
4. Saya menambahkan ekspor CSV untuk rekap komisi kapster serta modal pencatatan awal Kas Keluar dan Tip Kapster berbasis tab di Terminal POS (pada tahap ini datanya masih tersimpan di `localStorage`).
5. Saya menghapus sisa teks AuraDesk dan memperbarui tampilan halaman login serta logo Noir Cut.

## Result
Alur kerja harian kasir sudah tersedia lengkap, mulai dari antrean masuk, checkout, cetak atau kirim struk, riwayat transaksi, void ber-PIN, hingga pencatatan awal kas keluar dan tip kapster. Integrasi kas keluar ke hitungan Tutup Shift saya lanjutkan pada Progres 05.

## Evidence
Belum ada arsip screenshot pada tahap ini, jadi bukti perubahan tercatat pada riwayat commit Git di bawah.

## Daftar Commit
- `e5f51d6` - feat: tambah papan antrean walk-in dan status kursi
- `0ec3f2b` - feat: tambah kirim struk via WhatsApp di modal struk
- `1daf3eb` - feat: tambah riwayat transaksi hari ini, void wajib PIN owner, dan hapus sisa teks AuraDesk
- `5f49253` - chore: bersihkan sisa istilah lama, tambah ekspor CSV komisi, kertas 58/80mm, dan tombol uang pas
- `9bd8040` - feat: tambah catatan kas keluar dan tip kapster berbasis tab
- `08b2fee` - style: perbaiki tampilan, responsivitas, halaman login, dan logo Noir Cut
- `9370a60` - docs: perbarui README dan tambah laporan progres bertahap