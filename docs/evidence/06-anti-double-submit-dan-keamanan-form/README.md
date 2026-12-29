# Progres 06: Pengaman Anti Double-Submit pada Checkout, Shift, dan Form

**Tanggal:** 29 Desember 2026 (Sesi Pagi)

## Situation
Saat jam ramai atau koneksi sedang lambat (misalnya di jaringan `Slow 3G`), kasir bisa saja tidak sengaja mengetuk tombol **Bayar & Cetak Struk** dua kali secara cepat. Setelah saya cek di `handleCheckout` (`src/components/POSTerminalView.tsx`), ternyata belum ada pengunci saat proses pembayaran sedang berjalan, sementara `crypto.randomUUID()` langsung dipanggil di setiap klik. Akibatnya, ketukan ganda bisa mengirim `2` request dengan ID berbeda ke tabel `transactions` dan mencatat `2` nota ganda. Kondisi serupa juga saya temukan pada `handleOpenShift`, `handleCloseShift`, `handleConfirmCloseShift` (`DashboardView.tsx`), serta `2` dari `9` form submit di `src/components/`, yaitu `handleBookingSubmit` (`AppointmentsView.tsx`) dan `handleFormSubmit` (`CustomerDBView.tsx`).

## Task
Saya perlu memastikan ketukan ganda pada tombol bayar, buka/tutup shift, dan form simpan hanya menghasilkan `1` data transaksi atau entri, sekaligus memastikan tombol bisa dipakai lagi apabila prosesnya gagal.

## Action
1. **Pengunci lapis ganda di `handleCheckout` (`POSTerminalView.tsx` dan `CartPanel.tsx`):**
  - Saya menambahkan `checkoutLockRef` (`useRef(false)`) di awal `handleCheckout` sebelum pembuatan UUID supaya ketukan kedua dalam jeda yang sangat singkat langsung ditolak.
  - Saya menambahkan state `isCheckingOut` untuk menonaktifkan tombol **Bayar & Cetak Struk** dan menampilkan keterangan **Memproses...** beserta spinner.
  - Saya membungkus alur checkout dalam blok `try ... finally` supaya kunci (`checkoutLockRef.current = false` dan `setIsCheckingOut(false)`) selalu dibuka kembali jika terjadi error, sehingga tombol tetap bisa dipakai ulang.
2. **Pengunci buka dan tutup shift (`POSTerminalView.tsx` dan `DashboardView.tsx`):**
  - Saya menambahkan `shiftActionLockRef` dan `isShiftSubmitting` pada `handleOpenShift` serta `handleCloseShift`.
  - Saya menambahkan `closeShiftLockRef` dan `isClosingShift` pada `handleConfirmCloseShift` di Dashboard.
3. **Pengunci form master (`AppointmentsView.tsx` dan `CustomerDBView.tsx`):**
  - Saya menambahkan `bookingLockRef` pada `handleBookingSubmit` dan `customerLockRef` pada `handleFormSubmit` dengan blok `try ... finally`, supaya ketukan ganda atau menekan `Enter` berulang kali sebelum drawer tertutup tidak membuat data ganda.

## Result
Pengecekan `npx tsc --noEmit` lulus dengan `0` error TypeScript. Pada pengujian manual di Chrome DevTools mode `Slow 3G`, tombol **Bayar & Cetak Struk** langsung terkunci dengan teks **Memproses...** saat diketuk, hanya `1` nota yang masuk ke tabel `transactions`, dan seluruh `9` form submit di aplikasi kini lebih aman dari data ganda akibat ketukan cepat.

## Evidence Screenshots

### Tombol Bayar Terkunci (`Memproses...`) Saat Mode `Slow 3G`
![Tombol Bayar berubah menjadi Memproses dan nonaktif di jaringan Slow 3G](./screenshots/pos-checkout-memproses-slow3g.png)

### Hanya 1 Nota Tercatat di Riwayat Transaksi Setelah Ketukan Ganda
![Riwayat Transaksi hanya mencatat 1 nota setelah double-tap pada tombol bayar](./screenshots/riwayat-satu-nota-setelah-double-tap.png)

## Daftar Commit
- `0115e5d` - fix: tambah pengaman anti double-submit pada checkout, shift, dan form