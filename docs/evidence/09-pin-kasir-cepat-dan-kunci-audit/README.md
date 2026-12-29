# Progres 09: Ganti Kasir Cepat via PIN, Kunci Layar, dan Penguncian Audit Log

**Tanggal:** 29 Desember 2026 (Sesi Siang)

## Situation
Pada tablet kasir yang dipakai bergantian oleh beberapa kasir dan Owner, pergantian operator sebelumnya mengharuskan logout lalu login ulang memakai email dan password. Akibatnya, kasir berisiko menggunakan `1` akun bersama terus-menerus sehingga jejak operator pada struk dan shift menjadi kurang jelas. Selain itu, belum tersedia layar kunci cepat saat kasir meninggalkan meja sebentar, dan tabel `audit_logs` di Supabase masih memiliki policy `ALL` (`"Dev full access audit_logs"` dan `"Owner full control on audit_logs"`) sehingga catatan audit masih berisiko diubah atau dihapus (`G-11` kategori **Critical** pada `docs/analysis/03-gap-analysis.md`).

## Task
Saya menambahkan fitur **Ganti Kasir Cepat via PIN**, **Kunci Layar Tablet** (tahan refresh dan mendukung mode offline PWA), pengaturan PIN khusus Owner, mengunci `Nama Lengkap Kasir/Operator` saat Buka Shift agar sesuai dengan operator aktif, serta mengunci tabel `audit_logs` menjadi *append-only* di Supabase.

## Action
1. **Migrasi database PIN operator dan penguncian `audit_logs` (`supabase/migrations/20261229_operator_pin_and_append_only_audit.sql`):**
   - Saya menambahkan kolom `pin_hash` (bcrypt melalui `extensions.crypt` + `gen_salt('bf')`) pada `public.users` dan mengisi PIN default awal `123456` untuk `6` akun aktif yang tercatat di tabel `public.users`.
   - Saya membuat `3` RPC di sisi server (`list_active_operators`, `verify_operator_pin`, `set_operator_pin`) agar hash PIN tidak pernah dikirim ke browser. Fungsi `set_operator_pin` memvalidasi peran `Owner/Manager` baik lewat JWT `auth.uid()` maupun `p_caller_id` aktif pada mode fallback `anon`.
   - Saya menghapus kedua policy `ALL` pada `audit_logs`, menggantinya dengan `Owner select audit_logs` (`SELECT` khusus `Owner/Manager`) dan `Authenticated insert audit_logs` (`INSERT`), mencabut hak `UPDATE` dan `DELETE`, serta memasang trigger `trg_prevent_audit_log_mutation` (`BEFORE UPDATE` dan `BEFORE DELETE`, total `2` event trigger).
2. **Manajemen PIN oleh Owner (`src/components/UserManagementView.tsx`):**
   - Saya merapikan kolom aksi staf menjadi menu titik tiga (`MoreVertical`) berukuran `40x40px` yang berisi pilihan **Atur PIN** dan **Nonaktifkan / Aktifkan**.
   - Saya menambahkan modal **Atur PIN Operator** dengan input `6` digit angka, penghitung `X/6 digit`, serta tombol lihat/sembunyikan PIN (`Eye` / `EyeOff`).
3. **Kunci Layar dan Ganti Kasir Cepat (`src/components/OperatorLockModal.tsx`, `src/components/Sidebar.tsx`, `src/App.tsx`):**
   - Saya memisahkan fungsi **Kunci Layar** (hanya menampilkan kartu operator aktif tanpa daftar operator lain dan tanpa tombol tutup `X`) dan **Ganti Kasir Cepat** (menampilkan daftar operator aktif dari server atau cache).
   - Saya menambahkan keypad angka ramah tablet (`min-h-[52px]`), penghitung `X/6 digit`, tombol `Eye`/`EyeOff`, dukungan keyboard fisik (`e.preventDefault()` pada angka dan `Backspace`/`Delete`), panduan lupa PIN setelah `3` kali salah, dan jeda tunggu (*cooldown*) `30` detik setelah `5` kali salah PIN (tersimpan di `sessionStorage`).
   - Saya menyimpan status layar terkunci (`noircut_screen_locked_<userId>`) dan operator aktif di `sessionStorage` agar tetap terkunci saat browser di-refresh, serta menyimpan verifier offline terenkripsi (PBKDF2 SHA-256 `100.000` iterasi + salt `16` byte melalui `src/utils/crypto.ts`) dan cache daftar operator di `localStorage` untuk kebutuhan PWA offline.
   - Saya memperbaiki kontras Light Mode (`bg-[#181A1F]`, `bg-[#0F1012]`, `status-error`, `status-warning`) pada modal PIN, badge peran di `Sidebar.tsx`, serta peringatan modal awal laci (`POSTerminalView.tsx`).
4. **Kunci nama operator di form Buka Shift dan perapihan UI pendukung (`src/components/POSTerminalView.tsx`, `src/components/Skeletons.tsx`, `src/utils/formatCurrencyInput.ts`, `src/components/ui/CategoryFilterPopover.tsx`):**
   - Saya mengubah field `Nama Lengkap Kasir/Operator` menjadi `readOnly` yang terisi otomatis dari `currentUser.nama_lengkap`, serta menambahkan tanda wajib `*` pada `Saldo Awal Kas Laci`.
   - Saya menambahkan formatter pemisah ribuan otomatis (`formatRibuanInput` dan `parseRibuanInput`) pada `7` input nominal Rupiah (`POSTerminalView.tsx`, `ServiceCatalogView.tsx`, `DashboardView.tsx`, `ReceiptModal.tsx`).
   - Saya merapikan `Skeletons.tsx` (`AppShellSkeleton` topbar kapsul dengan `flex-wrap`/`min-w-0` agar tidak meluber), membatasi tombol PIN di topbar hanya untuk layar HP (`md:hidden`), serta memperbaiki posisi `CategoryFilterPopover.tsx` (`left-0` di POS dan `right-0` di Katalog Layanan).

## Result
Pengecekan `npx tsc --noEmit` lulus dengan `0` error TypeScript. Hasil pemeriksaan database Supabase menunjukkan `6` akun aktif sudah memiliki `pin_hash`, tidak ada lagi policy `UPDATE`, `DELETE`, maupun `ALL` yang tersisa pada `audit_logs`, dan `2` proteksi trigger (`BEFORE UPDATE` dan `BEFORE DELETE`) aktif pada `audit_logs`. Seluruh alur Atur PIN, Ganti Kasir Cepat, dan Kunci Layar sudah saya uji di browser pada mode Light dan Dark.

## Evidence Screenshots

### 1. Menu Aksi Titik 3 dan Modal Atur PIN di Pengguna
![Menu aksi titik 3 dan modal Atur PIN Operator pada halaman Pengguna](./screenshots/pengguna-menu-aksi-atur-pin.png)

### 2. Modal Ganti Kasir Cepat dengan Keypad 6 Digit
![Modal Ganti Kasir Cepat dengan daftar operator dan keypad 6 digit](./screenshots/modal-ganti-kasir-pin-keypad.png)

### 3. Tampilan Kasir Aktif Setelah Ganti Operator via PIN
![Tampilan POS setelah berganti ke operator Kasir dengan menu Owner tersembunyi](./screenshots/kasir-aktif-setelah-ganti-pin.png)

### 4. Tampilan Mode Layar Kasir Terkunci
![Tampilan Layar Kasir Terkunci untuk operator aktif yang sedang bertugas](./screenshots/layar-terkunci-pin.png)

## Daftar Commit
- `abd673f` - feat: tambah PIN kasir, kunci layar, kunci audit_logs, skeleton responsif, formatter ribuan, dan perbaiki popover kategori