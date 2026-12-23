# Laporan Progres Noir Cut Barbershop POS

Dokumen ini disusun untuk mencatat progres pengerjaan proyek berdasarkan riwayat commit di Git (`git log --oneline`). Setiap tahap ditulis menggunakan metode STAR agar alur kerja, kendala yang ditemukan, perbaikan yang dilakukan, serta hasilnya dapat diikuti dengan jelas.

## Tahap 1. Setup Awal, PWA, dan Audit Sistem

**Situation**

Aplikasi POS awal sudah tersedia untuk deployment dan perlu disiapkan agar dapat dijalankan di lokal dengan project Supabase sendiri, mendukung mode offline (PWA), serta bersih dari file sementara.

**Task**

Menyiapkan fondasi aplikasi, mengatur konfigurasi Supabase lokal, merapikan tampilan login dan struk, menambahkan perhitungan pertumbuhan KPI pada Dashboard, serta membersihkan artefak testing lama.

**Action**

- Mengatur file environment lokal (`.env.local`) dan menghubungkan aplikasi ke project Supabase sendiri.
- Menambahkan dukungan instalasi PWA (`pwaDetector`, `usePWAInstall`, dan menu instalasi di Pengaturan) serta layout responsif untuk mobile dan tablet.
- Merancang ulang format struk thermal dan menambahkan perhitungan pertumbuhan KPI dinamis pada Dashboard Owner.
- Menghapus file sementara hasil testing dan artefak internal agar repository tetap bersih.

**Result**

Aplikasi dapat berjalan dengan baik di lokal, bisa diinstal sebagai PWA, tetap berfungsi saat koneksi internet terputus, dan Dashboard Owner sudah menampilkan metrik pertumbuhan secara dinamis.

**Daftar Commit**

- `5580cff` - Initial commit for Vercel deployment
- `fd32f78` - redesign pos receipt style and typography to match reference design
- `9d518ab` - redesign login page with Option C split screen layout and 3D salon illustration
- `53d318f` - add design spec for dynamic dashboard KPI growth
- `fc4d3f8` - add implementation plan for dynamic dashboard KPI growth
- `b2c5960` - implement dynamic growth metrics for dashboard KPI cards
- `372ac07` - implement mobile PWA layout and responsive navigation
- `424d329` - add pwaDetector utility with unit tests
- `567103c` - implement usePWAInstall hook
- `2c18884` - integrate PWA installation UI inside settings page
- `014f70a` - complete PWA download setting integration and cleanup imports
- `6cd6740` - add enterprise README, GitHub Actions CI workflow, MIT License, and Issue/PR templates
- `3e48435` - untrack temporary test-results and supabase temp artifacts
- `256df60` - clean up internal agent skills, client specs, and utility scripts for production showcase
- `a0b31f6` - clean up internal agent skills, client specs, and utility scripts for production showcase
- `7377eaa` - ignore personal docs and comment storage RLS alter for Supabase setup

## Tahap 2. Perbaikan Bug Database dan Shift Kasir

**Situation**

Saat aplikasi mulai diuji dengan Supabase lokal, ditemukan beberapa kendala pada perhitungan transaksi dan penutupan shift kasir. Query masih memanggil tabel `discounts` yang sudah dihapus, trigger subtotal pada `supabase/schema.sql` belum mengalikan `quantity`, serta perhitungan kas tunai saat Tutup Shift belum difilter berdasarkan `shift_id` aktif.

**Task**

Menelusuri penyebab error database dan selisih saldo kas, lalu memperbaikinya agar perhitungan transaksi dan shift kasir menjadi akurat.

**Action**

- Menghapus pemanggilan query ke tabel `discounts` yang sudah tidak ada di skema database.
- Memperbaiki trigger subtotal pada `supabase/schema.sql` agar nilai subtotal dikalikan dengan `quantity` layanan.
- Menambahkan pengiriman `shift_id` pada setiap transaksi POS baru.
- Memperbarui perhitungan kas ekspektasi saat Tutup Shift agar hanya menghitung transaksi tunai dari `shift_id` aktif, termasuk transaksi yang masih mengantre offline.

**Result**

Error query ke tabel yang sudah tidak tersedia berhasil teratasi. Perhitungan subtotal di sisi server menjadi lebih akurat, dan saldo kas saat Tutup Shift tidak lagi tercampur dengan transaksi dari shift sebelumnya.

**Daftar Commit**

- `d9c388d` - fix: multiply item quantity in subtotal trigger and remove dropped discounts fetch
- `f90b952` - fix: kirim shift_id saat transaksi dan perbaiki hitungan tutup shift

## Tahap 3. Rebranding Barbershop dan Fitur Operasional

**Situation**

Tampilan dan istilah pada aplikasi sebelumnya masih bernuansa salon umum (seperti istilah terapis dan beberapa sisa teks lama). Untuk mendukung operasional barbershop di tablet Android, dibutuhkan antarmuka bertema barbershop sekaligus fitur harian yang praktis bagi kasir dan owner.

**Task**

Mengubah branding menjadi Noir Cut Barbershop serta menambahkan fitur operasional inti tanpa merusak struktur tabel maupun enum yang sudah ada di Supabase.

**Action**

- Menerapkan tema Charcoal Pine dan Warm Sand dengan dukungan Light Mode dan Dark Mode, serta merapikan istilah antarmuka menjadi barbershop dan kapster.
- Menambahkan pilihan kapster per layanan, rekap komisi dasar, serta fitur ekspor CSV yang ramah Excel Indonesia (delimiter `;` dan UTF-8 BOM).
- Menambahkan papan antrean walk-in dan status kursi, kirim struk melalui WhatsApp, riwayat transaksi hari ini dengan Void wajib PIN Owner, pilihan kertas struk 58mm dan 80mm, serta tombol nominal cepat uang pas.
- Menambahkan pencatatan Kas Keluar (Petty Cash) dan Tip Kapster harian dalam satu modal bertab menggunakan `localStorage` (`src/utils/barbershopOps.ts`).

**Result**

Aplikasi menjadi lebih sesuai dengan kebutuhan operasional barbershop modern dan nyaman digunakan pada tablet. Kasir dapat menangani antrean, transaksi, kas keluar, dan tip dari satu tempat, sementara owner dapat memantau serta mengunduh rekap komisi kapster dengan lebih mudah.

**Daftar Commit**

- `27bc19a` - style: rebranding noir cut, dark/light mode, dan perbaikan hover tabel
- `306c8b0` - feat: tambah pilihan kapster per layanan, rekap komisi dasar, dan bersihkan error console
- `e5f51d6` - feat: tambah papan antrean walk-in dan status kursi
- `0ec3f2b` - feat: tambah kirim struk via WhatsApp di modal struk
- `1daf3eb` - feat: tambah riwayat transaksi hari ini, void wajib PIN owner, dan hapus sisa teks AuraDesk
- `5f49253` - chore: bersihkan sisa istilah lama, tambah ekspor CSV komisi, kertas 58/80mm, dan tombol uang pas
- `9bd8040` - feat: tambah catatan kas keluar dan tip kapster berbasis tab

## Tahap 4. Perapihan Login, Logo, dan Kontras

**Situation**

Setelah dilakukan pengecekan tampilan pada Light Mode dan layar tablet, ditemukan beberapa kendala visual. Latar luar halaman login tetap gelap saat Light Mode aktif karena memakai gradient yang di-hardcode, panel kanan masih menampilkan ilustrasi salon lama, kontras teks di beberapa komponen kurang terbaca, serta tombol Bayar dan Cetak Struk sempat terpotong pada layar tablet.

**Task**

Memperbaiki kontras dan responsivitas pada halaman yang terdampak serta menyeragamkan logo Noir Cut dari halaman login hingga ke dalam aplikasi.

**Action**

- Menghapus inline gradient hardcoded pada `LoginView.tsx` agar latar luar mengikuti token tema Light Mode dan Dark Mode.
- Mengganti gambar ilustrasi salon lama dengan panel editorial minimalis menggunakan monogram N.
- Membuat komponen reusable `src/components/NoirCutLogo.tsx` lalu menerapkannya di halaman login, sidebar, dan navigasi aplikasi menggantikan ikon gunting lama.
- Memperbaiki kontras teks pada `QueueInspector`, badge `Silver Member`, lebar halaman Pengaturan, serta responsivitas keranjang POS di tablet.

**Result**

Tampilan Light Mode dan Dark Mode kini konsisten di seluruh halaman. Identitas logo Noir Cut seragam dari halaman login hingga ke dalam aplikasi, dan tombol pembayaran pada layar tablet tampil utuh tanpa terpotong.

**Daftar Commit**

- `08b2fee` - style: perbaiki tampilan, responsivitas, halaman login, dan logo Noir Cut
- Pembaruan `README.md` dan `PROGRESS.md` dilakukan setelah commit `08b2fee`.