# Noir Cut Barbershop (Offline-First POS & Barbershop Management System)

> Catatan progres pengerjaan per tahap dan riwayat commit Git dapat dilihat di [PROGRESS.md](./PROGRESS.md).

## Tentang Proyek

Noir Cut Barbershop POS adalah aplikasi kasir (Point of Sale) dan manajemen operasional barbershop berbasis web dan Progressive Web Application (PWA). Aplikasi ini dirancang agar tetap dapat digunakan secara stabil pada tablet Android maupun desktop, termasuk saat koneksi internet sedang tidak stabil (offline-ready).

Proyek ini merupakan hasil fork dari repositori awal [lan090/system-pos](https://github.com/lan090/system-pos) yang sebelumnya dirancang untuk kebutuhan salon (AuraDesk), lalu disesuaikan dan dikembangkan lebih lanjut untuk kebutuhan operasional Noir Cut Barbershop.

## Fitur Utama

### 1. Terminal Kasir (Smart POS Terminal)
- **Manajemen keranjang cepat.** Pemilihan layanan yang responsif dengan perhitungan total harga Rupiah secara otomatis.
- **Pilihan kapster per layanan.** Kasir dapat menentukan kapster yang mengerjakan setiap item layanan di dalam keranjang.
- **Diskon loyalitas pelanggan.** Perhitungan diskon otomatis berdasarkan tier keanggotaan pelanggan (Silver, Gold 5%, dan Platinum 10%).
- **Pilihan ukuran kertas struk dan nominal cepat.** Mendukung pratinjau cetak struk untuk ukuran kertas thermal `58mm` dan `80mm`, dilengkapi tombol cepat uang tunai (Uang Pas, Rp 50rb, Rp 100rb, dan Rp 200rb).
- **Kirim struk melalui WhatsApp.** Membuka pesan struk yang sudah terformat secara otomatis lewat tautan `https://wa.me/...`.
- **Riwayat transaksi hari ini dan Void ber-PIN.** Menampilkan transaksi harian langsung dari Terminal POS, mendukung cetak ulang struk, serta pembatalan transaksi (Void) yang wajib menyertakan alasan dan verifikasi PIN Owner.

### 2. Arsitektur Offline-First (PWA)
- **Antrean lokal dan cache.** Transaksi operasional, jadwal, dan perubahan data pelanggan disimpan sementara di IndexedDB saat perangkat sedang offline.
- **Enkripsi AES-GCM.** Antrean data offline dienkripsi menggunakan AES-GCM untuk menjaga keamanan data saat tersimpan di browser.
- **Sinkronisasi otomatis FIFO.** Data yang mengantre akan disinkronkan secara otomatis ke Supabase saat koneksi internet kembali tersedia.
- **Dapat diinstal (Installable PWA).** Aplikasi bisa dipasang ke layar utama Windows, macOS, Android, maupun iOS melalui menu instalasi khusus di halaman Pengaturan (dilengkapi panduan untuk iOS Safari).

### 3. Antrean Walk-in dan Matriks Jadwal
- **Papan antrean walk-in dan status kursi.** Membantu pengelolaan nomor antrean pelanggan datang langsung (`A-01`, `A-02`, dan seterusnya), memantau status Kursi 1 sampai 3 (Kosong atau Terisi), serta menyediakan tombol cepat Lanjut ke POS.
- **Matriks jadwal harian.** Menampilkan linimasa jadwal aktif dengan alur status (Scheduled, In Progress, Done, dan Cancelled) yang dapat langsung dipindahkan ke keranjang POS.

### 4. Database Pelanggan, Operasional Kasir, dan RBAC
- **Database pelanggan (CRM).** Mencatat jumlah kunjungan, total belanja, dan pembaruan tier pelanggan secara otomatis melalui trigger di Supabase.
- **Kas Keluar dan Tip Kapster.** Modal 2-tab di Terminal POS untuk mencatat pengeluaran kecil dari laci kasir (Petty Cash) dan uang tip kapster secara terpisah dari omset toko.
- **Rekap komisi kapster dan ekspor CSV.** Menampilkan estimasi komisi kapster (default 40%) pada Dashboard Owner lengkap dengan fitur Unduh CSV yang ramah Microsoft Excel Indonesia (delimiter `;`, UTF-8 BOM, dan proteksi formula injection).
- **Role-Based Access Control (RBAC).** Pembagian akses dasar untuk Owner/Manager, Kasir/Front Desk, dan Kapster.

## Arsitektur Sistem

```mermaid
flowchart TD
    UI["Noir Cut Barbershop PWA<br/>(React 19 + Vite)"]

    UI --> IDB["IndexedDB Local Queue<br/>(AES-GCM Encrypted)"]
    UI --> RQ["React Query Cache<br/>(Offline-First Store)"]
    UI --> LS["localStorage<br/>(Walk-in, Petty Cash, Tip)"]

    IDB -->|"FIFO Sync saat Online"| SB["Supabase Cloud Backend<br/>(PostgreSQL, RLS, Auth)"]
    RQ -.->|"Sinkronisasi / Baca Data"| SB
```

Catatan penyimpanan sementara: data papan antrean walk-in, Kas Keluar (Petty Cash), dan Tip Kapster harian saat ini masih disimpan secara lokal pada `localStorage` (`src/utils/barbershopOps.ts`).

## Teknologi yang Digunakan

- **Frontend.** React 19, TypeScript ~5.8, dan Vite 6.2
- **Styling dan UI.** Tailwind CSS v4 (tema Charcoal Pine dan Warm Sand, mendukung Dark Mode dan Light Mode), Lucide React, dan Motion
- **Backend dan Sync.** Supabase JS SDK, `idb` (IndexedDB Wrapper), dan TanStack Query v5
- **Testing.** Vitest (Unit Test) dan Playwright (E2E Test)
- **Deployment.** Siap di-deploy ke Vercel, Netlify, atau Nginx (PWA Ready)

## Cara Menjalankan di Lokal (Mulai dari Clone Fork)

### Prasyarat
- Node.js versi 18 atau 20 ke atas beserta npm
- Git terpasang di perangkat
- Akun Supabase (gratis) untuk membuat project database sendiri

### Langkah Instalasi

1. **Fork repositori awal ke akun GitHub Anda** (jika belum dilakukan), lalu clone repositori hasil fork tersebut ke komputer lokal. Pada proyek ini, URL hasil fork yang digunakan adalah:
```bash
git clone https://github.com/amandalpn/system-pos.git
cd system-pos
```

2. **(Opsional) Tambahkan remote `upstream`** agar mudah melihat perubahan dari repositori asli jika diperlukan:
```bash
git remote add upstream https://github.com/lan090/system-pos.git
git remote -v
```

3. **Install seluruh dependency proyek:**
```bash
npm install
```

4. **Buat file environment lokal `.env.local`** di root direktori proyek, lalu isi dengan kredensial dari project Supabase milik Anda (Settings > API). Pastikan file `.env.local` tidak pernah ikut di-commit atau dibagikan ke GitHub:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_AUTH_SESSION_SECRET=your-random-secret-key
```

5. **Setup database di Supabase:**
Buka menu **SQL Editor** pada dashboard Supabase Anda, lalu salin dan jalankan isi file `supabase/schema.sql`.

Catatan penting mengenai `supabase/seed_services.sql`: file ini berisi perintah `TRUNCATE TABLE public.services CASCADE;` dan masih memuat katalog layanan salon lama. Sebaiknya jangan jalankan file ini pada database yang sudah memiliki data transaksi atau jadwal aktif, karena `CASCADE` akan ikut menghapus baris di tabel `transaction_items` dan `appointments` yang saling terhubung. Gunakan hanya pada database baru atau keperluan testing awal.

6. **Jalankan server pengembangan lokal:**
```bash
npm run dev
```

Setelah berjalan, aplikasi dapat dibuka melalui browser pada alamat `http://localhost:3000`.

7. **Periksa tipe TypeScript sebelum commit atau build (opsional):**
```bash
npx tsc --noEmit
```

## Perintah yang Tersedia (Available Scripts)

| Script | Keterangan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan lokal dengan HMR di port 3000 |
| `npm run build` | Membuat bundle produksi dan service worker PWA |
| `npm run preview` | Menampilkan pratinjau hasil build produksi secara lokal |
| `npm run lint` | Menjalankan pengecekan tipe TypeScript (`tsc --noEmit`) |
| `npx vitest run` | Menjalankan unit test menggunakan Vitest |
| `npm run test:e2e` | Menjalankan end-to-end test menggunakan Playwright |

## Yang Diperbaiki

Beberapa kendala dan perbaikan yang sudah diselesaikan selama penyesuaian ke Noir Cut Barbershop meliputi:

- **Logika subtotal dan shift kasir.** Memperbaiki fungsi `fn_recalculate_and_validate_transaction_total()` pada `supabase/schema.sql` agar mengalikan `harga_jual` dengan `quantity`, menghentikan pemanggilan ke tabel `discounts` yang sudah dihapus, mengirim `shift_id` pada setiap checkout, serta memfilter transaksi per `shift_id` aktif (termasuk antrean offline) ketika Tutup Shift.
- **Error pada console browser.** Memperbaiki error `401 Unauthorized` pada pengecekan clock drift (`detectClockDrift` di `storageEngine.js`) dan menonaktifkan pemanggilan 3 RPC yang tidak ada di skema (`check_zero_amount_transactions`, `check_orphan_transaction_items`, dan `check_stale_drafts`) agar tidak memunculkan error `404` saat refresh.
- **Rebranding istilah antarmuka.** Mengubah teks tampilan dari salon dan terapis menjadi Noir Cut Barbershop (Pelanggan, Kapster, Layanan) tanpa mengubah nama tabel (`therapists`) maupun enum database agar logika lama tetap berjalan aman.
- **Kontras Dark/Light Mode dan responsivitas tablet.** Merapikan palet Charcoal Pine dan Warm Sand, badge status (`.status-success`, `.status-warning`, `.status-error`, `.status-info`), hover baris tabel (`nc-row-hover`), badge Silver Member, tampilan `QueueInspector`, lebar halaman Pengaturan, sidebar drawer pada layar `<= 1024px`, serta tinggi keranjang POS agar tombol bayar tidak terpotong di tablet portrait.
- **Halaman login dan penyeragaman logo.** Memperbaiki background Light Mode halaman login yang sebelumnya hardcoded gelap, mengganti ilustrasi salon lama dengan panel editorial minimalis bermonogram N, dan menyeragamkan logo melalui komponen `NoirCutLogo`.

## Yang Ditambahkan

- **Pilihan kapster per layanan dan rekap komisi dasar.** Kasir dapat memilih kapster pada tiap layanan di keranjang POS, dan owner dapat memantau jumlah layanan serta estimasi komisi (default 40%) di Dashboard.
- **Ekspor CSV rekap komisi kapster.** Tombol Unduh CSV menggunakan pemisah titik koma (`;`) dan UTF-8 BOM (`\uFEFF`) agar langsung rapi per kolom di Microsoft Excel (locale Indonesia), lengkap dengan proteksi formula injection.
- **Papan antrean walk-in dan status kursi.** Pengelolaan nomor antrean datang langsung, status Kursi 1 sampai 3 (Kosong atau Terisi), dan tombol cepat Lanjut ke POS (`localStorage`).
- **Riwayat transaksi hari ini dan Void wajib PIN Owner.** Cek transaksi harian langsung dari Terminal POS, cetak ulang struk, serta pembatalan transaksi (Void) dengan alasan wajib dan PIN Owner (`localStorage`, default `123456`).
- **Kirim struk via WhatsApp, kertas 58mm/80mm, dan nominal cepat.** Integrasi pesan struk terformat ke `https://wa.me/...`, pilihan ukuran kertas thermal, serta tombol cepat uang tunai (Uang Pas, Rp 50rb, Rp 100rb, dan Rp 200rb).
- **Kas Keluar (Petty Cash) dan Tip Kapster.** Modal 2-tab di Terminal POS untuk mencatat pengeluaran kecil laci kasir dan uang tip kapster secara terpisah dari omset toko (`localStorage`), lengkap dengan ringkasannya di Dashboard Owner.

## Yang Belum Selesai dan Rencana Lanjutan

- Cetak langsung ke printer thermal Bluetooth (ESC/POS) tanpa melewati dialog print browser.
- Pemisahan akun login per kasir di Supabase Auth serta fitur kunci layar cepat berbasis PIN.
- Tombol edit layanan langsung di halaman Katalog Layanan.
- Manajemen produk ritel (pomade, sampo, dan lainnya) beserta stok barang.
- Dukungan split payment (kombinasi dua metode pembayaran dalam satu transaksi).
- Sinkronisasi data Kas Keluar (Petty Cash), Tip Kapster, dan Antrean Walk-in ke tabel khusus di Supabase.

## Catatan Penggunaan AI

Dalam pengembangan proyek ini, AI saya gunakan sebagai alat bantu untuk diskusi alur fitur, debugging error console, saran perapihan UI/CSS, dan penyusunan draf dokumentasi. Seluruh keputusan implementasi, penyesuaian kebutuhan barbershop, pengujian fungsional di browser, serta verifikasi kompilasi TypeScript (`npx tsc --noEmit`) dilakukan secara manual.

## Lisensi

Proyek ini menggunakan lisensi MIT. Detail lengkap dapat dilihat pada file `LICENSE`.