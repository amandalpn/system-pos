# Noir Cut Barbershop (Offline-First POS & Barbershop Management System)

> Catatan progres pengembangan per tahap (metode STAR), bukti screenshot, dan riwayat commit Git dapat dilihat di [PROGRESS.md](./PROGRESS.md) dan folder `docs/evidence/`.

## Tentang Proyek

Noir Cut Barbershop POS adalah aplikasi kasir (Point of Sale) dan manajemen operasional barbershop berbasis web dan Progressive Web Application (PWA). Aplikasi ini dirancang agar tetap berjalan stabil pada tablet Android maupun desktop, termasuk saat koneksi internet sedang tidak stabil (offline-ready).

Proyek ini merupakan hasil fork dari repositori awal [lan090/system-pos](https://github.com/lan090/system-pos) yang sebelumnya dirancang untuk kebutuhan salon (AuraDesk), lalu saya sesuaikan dan kembangkan untuk kebutuhan operasional Noir Cut Barbershop.

## Fitur Utama

### 1. Terminal Kasir (Smart POS Terminal)
- **Manajemen keranjang cepat dan wajib pilih kapster.** Pemilihan layanan responsif dengan perhitungan total harga Rupiah otomatis. Kasir wajib memilih kapster pada tiap item layanan sebelum tombol **Bayar & Cetak Struk** aktif.
- **Diskon loyalitas pelanggan.** Perhitungan diskon otomatis berdasarkan tier keanggotaan pelanggan (Silver, Gold 5%, dan Platinum 10%).
- **Pilihan ukuran kertas struk dan nominal cepat.** Mendukung pratinjau cetak struk ukuran kertas thermal `58mm` dan `80mm`, dilengkapi tombol cepat uang tunai (Uang Pas, Rp 50rb, Rp 100rb, dan Rp 200rb).
- **Modal struk aman (2 kolom via `createPortal`).** Struk hanya tertutup lewat tombol **X** atau **Tutup** (tidak tertutup saat tidak sengaja mengklik area luar), serta mendukung pengiriman struk otomatis melalui WhatsApp (`https://wa.me/...`).
- **Dropdown Kelola Shift.** Menyatukan akses **Kas Keluar**, **Riwayat Transaksi**, dan **Tutup Shift** ke dalam satu menu agar katalog layanan lebih lega di tablet.
- **Riwayat transaksi hari ini dan Void ber-PIN.** Menampilkan transaksi harian langsung dari Terminal POS, mendukung cetak ulang struk, serta pembatalan transaksi (Void) yang wajib menyertakan alasan dan verifikasi PIN Owner (default pengujian `123456`).

### 2. Arsitektur Offline-First (PWA)
- **Antrean lokal dan cache.** Transaksi operasional, jadwal, dan perubahan data pelanggan disimpan sementara di IndexedDB saat perangkat offline.
- **Enkripsi AES-GCM.** Antrean data offline dienkripsi menggunakan AES-GCM untuk menjaga keamanan data di browser.
- **Sinkronisasi otomatis FIFO.** Data yang mengantre akan disinkronkan secara otomatis ke Supabase saat koneksi internet kembali tersedia.
- **Dapat diinstal (Installable PWA).** Aplikasi bisa dipasang ke layar utama Windows, macOS, Android, maupun iOS melalui menu instalasi khusus di halaman Pengaturan (dilengkapi panduan untuk iOS Safari).

### 3. Antrean Walk-in dan Matriks Jadwal
- **Papan antrean walk-in dan status kursi.** Pengelolaan nomor antrean datang langsung (`A-01`, `A-02`, dan seterusnya), pilihan Pelanggan Terdaftar, serta pemantauan status Kursi 1 sampai 3 (`DEFAULT_CHAIRS = [1, 2, 3]`, Kosong atau Terisi).
- **Lanjut ke POS terintegrasi.** Tombol **Lanjut ke POS** langsung menyimpan status `Selesai` ke `localStorage` (mengosongkan kursi) serta mengisi nama tamu, layanan, dan kapster secara otomatis ke keranjang POS.
- **Matriks jadwal harian.** Menampilkan linimasa jadwal aktif dengan alur status (Scheduled, In Progress, Done, dan Cancelled) yang dapat langsung dipindahkan ke keranjang POS.

### 4. Katalog Layanan, CRM, Operasional Kasir, dan RBAC
- **Katalog layanan dinamis.** Dilengkapi **Search Bar + Filter Popover Kategori** dinamis tanpa scrollbar horizontal, **Load More** (`PAGE_SIZE = 24`), kartu padat tanpa badge warna-warni berlebih, serta seed katalog aman idempoten (`supabase/seed_services_safe.sql`).
- **Database pelanggan (CRM).** Mencatat jumlah kunjungan, total belanja, dan pembaruan tier pelanggan secara otomatis melalui trigger di Supabase.
- **Kas Keluar (Petty Cash) dan Tip Kapster terintegrasi Supabase.** Tersimpan di tabel `public.petty_cash_entries` dan `public.capster_tips` agar tahan refresh dan sinkron lintas browser. Kas Keluar per `shift_id` terhubung langsung ke perhitungan **Kas yang Diharapkan (`expected_cash`)** saat Tutup Shift di Terminal POS dan Dashboard.
- **Transparansi pencatat dan hak akses.** Menampilkan nama pencatat (`Oleh: ...`) pada setiap baris Kas Keluar, membatasi aksi hapus Kas Keluar dan Tip Kapster khusus `Owner/Manager`, serta menyediakan tombol **Unduh CSV** Kas Keluar dan Tip di Dashboard.
- **Rekap komisi kapster dan ekspor CSV.** Menampilkan estimasi komisi kapster (default 40% dari `DEFAULT_CAPSTER_COMMISSION_RATE = 0.4`) di Dashboard Owner lengkap dengan Unduh CSV ramah Excel Indonesia (delimiter `;`, UTF-8 BOM, dan proteksi formula injection).
- **Role-Based Access Control (RBAC).** Pembagian akses dasar untuk Owner/Manager, Kasir/Front Desk, dan Kapster.

## Arsitektur Sistem

```mermaid
flowchart TD
    UI["Noir Cut Barbershop PWA<br/>(React 19 + Vite)"]

    UI --> IDB["IndexedDB Local Queue<br/>(AES-GCM Encrypted)"]
    UI --> RQ["React Query Cache<br/>(Offline-First Store)"]
    UI --> LS["localStorage<br/>(Papan Antrean Walk-in)"]

    IDB -->|"FIFO Sync saat Online"| SB["Supabase Cloud Backend<br/>(PostgreSQL, RLS, Auth)"]
    RQ -.->|"Sinkronisasi / Baca Data"| SB
```

Catatan penyimpanan: data **Kas Keluar**, **Tip Kapster**, dan **Shift Kasir Aktif** sudah tersimpan dan tersinkronisasi melalui Supabase. Papan antrean walk-in saat ini masih disimpan secara lokal pada `localStorage` (`src/utils/barbershopOps.ts`).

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

1. **Fork repositori awal ke akun GitHub Anda** (jika belum dilakukan), lalu clone repositori hasil fork tersebut:
```bash
git clone [https://github.com/amandalpn/system-pos.git](https://github.com/amandalpn/system-pos.git)
cd system-pos
```

2. **(Opsional) Tambahkan remote `upstream`** agar mudah melihat perubahan dari repositori asli:
```bash
git remote add upstream [https://github.com/lan090/system-pos.git](https://github.com/lan090/system-pos.git)
git remote -v
```

3. **Install seluruh dependency proyek:**
```bash
npm install
```

4. **Buat file environment lokal `.env.local`** di root direktori proyek dengan kredensial dari project Supabase milik Anda (**Settings > API**). Pastikan file `.env.local` tidak pernah ikut di-commit ke GitHub:
```env
VITE_SUPABASE_URL=[https://your-project-id.supabase.co](https://your-project-id.supabase.co)
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_AUTH_SESSION_SECRET=your-random-secret-key
```

5. **Setup database di Supabase:**
Buka menu **SQL Editor** pada dashboard Supabase Anda, lalu jalankan skrip berikut secara berurutan:
- `supabase/schema.sql` (skema tabel, trigger, dan RLS dasar)
- `supabase/migrations/20261228_create_petty_cash_entries.sql` (tabel Kas Keluar + RLS)
- `supabase/migrations/20261228_create_capster_tips.sql` (tabel Tip Kapster + RLS)
- `supabase/seed_services_safe.sql` (opsional, untuk mengisi 161 baris katalog layanan tambahan + data fallback secara aman tanpa `TRUNCATE` atau `DELETE`)

> Catatan: Hindari menjalankan `supabase/seed_services.sql` pada database yang sudah berisi transaksi atau jadwal aktif karena mengandung `TRUNCATE TABLE public.services CASCADE;`. Gunakan `supabase/seed_services_safe.sql` sebagai gantinya.

6. **Jalankan server pengembangan lokal:**
```bash
npm run dev
```

Setelah berjalan, aplikasi dapat dibuka di `http://localhost:3000`.

7. **Periksa tipe TypeScript sebelum commit atau build:**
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

## Ringkasan Perubahan Utama

### Perbaikan Teknis dan Finansial
- **Subtotal dan filter `shift_id`.** Memperbaiki fungsi `fn_recalculate_and_validate_transaction_total()` di `supabase/schema.sql` agar mengalikan `harga_jual` dengan `quantity`, menghapus pemanggilan tabel `discounts` yang sudah dihapus, serta memfilter transaksi tunai berdasarkan `shift_id` aktif saat Tutup Shift.
- **Integrasi Kas Keluar ke Tutup Shift (`expected_cash`).** Menyambungkan pengurangan Kas Keluar per `shift_id` ke `handleCloseShift` (`POSTerminalView.tsx`) dan `selectShiftSummary` (`dashboardSelectors.ts`, `App.tsx`, `DashboardView.tsx`). Rumus terverifikasi dengan skenario `Modal Awal Rp 200.000 + Penjualan Tunai Rp 100.000 - Kas Keluar Rp 30.000 = Rp 270.000` di Terminal POS maupun Dashboard.
- **Sinkronisasi lintas browser.** Menyinkronkan shift `Open` hari ini lintas browser (`start_time >= startOfTodayJakarta`), membatasi `hasPendingClose` pada `shift_id` aktif, serta memperbaiki tombol **Sinkronkan Antrean** di Dashboard agar langsung menjalankan `flushMutationQueue()`.
- **Error console dan keamanan UI.** Menghilangkan error `401` clock drift, menonaktifkan 3 RPC yang tidak ada di skema, mewajibkan pilih kapster sebelum checkout, serta mengamankan `ReceiptModal` agar tidak tertutup saat klik area luar.

### Peningkatan UI/UX Tablet dan Katalog
- **Rebranding Noir Cut Barbershop.** Palet Charcoal Pine dan Warm Sand untuk Light Mode dan Dark Mode, penyeragaman `NoirCutLogo`, perbaikan halaman login, dan pembersihan sisa istilah salon/AuraDesk.
- **Sidebar collapsible icon rail (`76px`).** Otomatis menyusut pada layar tablet `768px` sampai `1024px` untuk menghemat `184px` ruang kerja (`260px - 76px`), lengkap dengan floating rounded topbar, sliding pill indicator, dan menu **Riwayat Transaksi** di Sidebar.
- **Skeleton loader dan drawer rapi.** Mengganti spinner halaman penuh dengan skeleton loader dan merapikan drawer di Pelanggan, Layanan, Jadwal, dan Pengguna serta validasi `.status-error` di Light Mode.
- **Katalog Layanan modern.** Mengganti bar tab horizontal scroll menjadi **Search Bar + Filter Popover Kategori** dinamis, kartu layanan lebih padat tanpa kotak harga/badge hijau berlebih, serta tombol **Load More** (`PAGE_SIZE = 24`).

## Yang Belum Selesai dan Rencana Lanjutan

- Cetak langsung ke printer thermal Bluetooth (ESC/POS) tanpa melewati dialog print browser.
- Pemisahan akun login per kasir di Supabase Auth serta fitur kunci layar cepat berbasis PIN.
- Tombol edit layanan langsung di halaman Katalog Layanan.
- Manajemen produk ritel (pomade, sampo, dan lainnya) beserta stok barang.
- Dukungan split payment (kombinasi dua metode pembayaran dalam satu transaksi).
- Migrasi papan Antrean Walk-in dari `localStorage` ke tabel khusus di Supabase.

## Dokumentasi Progres (STAR)

Ringkasan seluruh tahap pengembangan dapat dilihat di [PROGRESS.md](./PROGRESS.md), dengan folder detail dan bukti screenshot di:
- [01-setup-supabase-dan-perbaikan-shift](./docs/evidence/01-setup-supabase-dan-perbaikan-shift/README.md)
- [02-rebranding-dan-komisi-kapster](./docs/evidence/02-rebranding-dan-komisi-kapster/README.md)
- [03-fitur-operasional-kasir-awal](./docs/evidence/03-fitur-operasional-kasir-awal/README.md)
- [04-ui-tablet-dan-katalog](./docs/evidence/04-ui-tablet-dan-katalog/README.md)
- [05-kas-keluar-uang-laci](./docs/evidence/05-kas-keluar-uang-laci/README.md)

## Catatan Penggunaan AI

Dalam pengembangan proyek ini, AI saya gunakan sebagai alat bantu untuk diskusi alur fitur, debugging error console, saran perapihan UI/CSS, dan penyusunan draf dokumentasi. Seluruh keputusan implementasi, penyesuaian kebutuhan barbershop, pengujian fungsional di browser, serta verifikasi kompilasi TypeScript (`npx tsc --noEmit`) dilakukan secara manual.

## Lisensi

Proyek ini menggunakan lisensi MIT. Detail lengkap dapat dilihat pada file `LICENSE`.