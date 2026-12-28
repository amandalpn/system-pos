# Progres 04: Audit UI/UX Tablet, Katalog Layanan Aman, dan Perapihan Menyeluruh

**Tanggal:** 28 Desember 2026 (Sesi Pagi)

## Situation
Saat saya mengecek tampilan aplikasi di layar tablet (`768px` sampai `1024px`) dan desktop, saya menemukan beberapa bagian yang masih kurang nyaman. Sidebar tetap terbuka selebar `260px` di tablet sehingga area kasir terasa sempit, masih banyak label huruf besar semua (`ALL CAPS`) dan warna pastel sisa template lama, loading halaman masih memakai spinner penuh, file `supabase/seed_services.sql` memakai perintah `TRUNCATE ... CASCADE`, filter kategori masih ditulis tetap sebanyak `3` kategori, serta menu `Riwayat Transaksi` belum tersedia di Sidebar.

## Task
Saya merapikan tampilan seluruh halaman dan drawer supaya selaras dengan tema Charcoal Pine dan Warm Sand, lebih lega saat dipakai di tablet Android, memakai skeleton loader, serta menyiapkan seed katalog layanan yang aman tanpa menghapus data lama.

## Action
1. Saya mengubah Sidebar menjadi **collapsible icon rail (`76px`)** secara otomatis di layar `768px` sampai `1024px` untuk menghemat `184px` ruang kerja (dari `260px - 76px`), lengkap dengan indikator geser (`motion`), topbar membulat, dan notifikasi interaktif per menu.
2. Saya menambahkan menu **Riwayat Transaksi** di Sidebar beserta ringkasan hasil filter (`Lunas` dan `Void`).
3. Saya menyeragamkan skeleton loader pada halaman Dashboard, POS, Antrean, Pelanggan, Katalog Layanan, Jadwal, dan Pengguna.
4. Saya membuat file `supabase/seed_services_safe.sql` yang aman dijalankan ulang tanpa `TRUNCATE`/`DELETE` (berisi `161` baris layanan tambahan dari `seed_services.sql` ditambah data bawaan sehingga total `164` layanan; pada screenshot terlihat `165 layanan` karena ada `1` layanan tes saat pengujian). Setelah itu, saya mengganti bar tab kategori menjadi **Search Bar + Filter Popover Kategori** dinamis serta tombol **Tampilkan semua** setelah `24` kartu awal (`PAGE_SIZE = 24` di `ServiceCatalogView.tsx`, dipilih karena habis dibagi `2` dan `3` agar pas di grid 2 kolom tablet dan 3 kolom desktop).
5. Saya menghapus kotak ikon dan badge warna-warni yang berlebihan, mengganti ikon `Sparkles` di form `Tambah Layanan Baru` menjadi `Scissors`, memperbaiki gaya `.status-error` supaya pesan validasi terbaca jelas di Light Mode, serta merapikan drawer di Pelanggan, Layanan, Jadwal, dan Pengguna.

## Result
Seluruh halaman utama dan drawer kini tampil lebih rapi dan konsisten di Light Mode maupun Dark Mode, baik pada desktop maupun tablet (`768px` sampai `1024px`). Hasil pengecekan menunjukkan `0` error TypeScript (`npx tsc --noEmit`) dan `0` console error di Chrome DevTools.

## Daftar Commit
- `7ab29af` - feat: rapikan UI tablet, sidebar rail 76px, katalog popover, dan seed aman

## Evidence Screenshots

### Dashboard & Tata Letak Tablet
![Dashboard di tablet Light Mode](./screenshots/dashboard-tablet-light.png)

### Drawer Pelanggan & Katalog Layanan
![Drawer Tambah Pelanggan Baru](./screenshots/pelanggan-drawer-tambah.png)

![Drawer Tambah Layanan Baru dengan ikon gunting](./screenshots/layanan-drawer-gunting.png)

![Validasi harga nol pada Tambah Layanan Baru](./screenshots/layanan-validasi-harga-nol.png)

### Drawer Jadwal, Pengguna, Pengaturan, & Riwayat Transaksi
![Drawer Reservasi Booking Kapster](./screenshots/jadwal-drawer-reservasi.png)

![Drawer Daftarkan Kapster](./screenshots/pengguna-drawer-kapster.png)

![Halaman Pengaturan dan Sinkronisasi](./screenshots/pengaturan-sinkronisasi.png)

![Halaman Riwayat Transaksi](./screenshots/riwayat-transaksi-list.png)

