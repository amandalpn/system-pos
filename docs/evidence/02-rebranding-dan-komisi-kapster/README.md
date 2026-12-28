# Progres 02: Rebranding Noir Cut Barbershop dan Komisi Kapster

**Tanggal:** 27 Desember 2026

## Situation
Tampilan dan istilah pada aplikasi dasar masih bernuansa salon umum (seperti sebutan terapis). Selain itu, aplikasi belum memiliki pencatatan kapster per item layanan maupun rekap estimasi komisinya untuk kebutuhan operasional barbershop.

## Task
Saya melakukan rebranding ke Noir Cut Barbershop dengan palet Charcoal Pine dan Warm Sand pada Light Mode dan Dark Mode, menambahkan pilihan kapster per layanan di keranjang POS, serta menampilkan rekap estimasi komisi kapster di Dashboard.

## Action
1. Saya menerapkan tema Noir Cut Barbershop untuk Light Mode dan Dark Mode sekaligus memperbaiki kontras hover tabel.
2. Saya menambahkan dropdown pilihan kapster pada setiap item layanan di keranjang Terminal POS dan menyimpan relasinya pada transaksi.
3. Saya menambahkan tabel Rekap Komisi Kapster di Dashboard menggunakan persentase estimasi default 40% (dari konstanta `DEFAULT_CAPSTER_COMMISSION_RATE = 0.4` di `DashboardView.tsx`), sekaligus membersihkan console error.

## Result
Identitas visual aplikasi sekarang sudah seragam sebagai POS Barbershop. Kasir bisa menautkan kapster pada setiap layanan yang dijual, dan owner dapat memantau estimasi komisi harian (dengan asumsi default 40% dari omzet layanan per kapster di frontend) di Dashboard tanpa console error.

## Evidence
Belum ada arsip screenshot pada tahap ini, jadi bukti perubahan tercatat pada riwayat commit Git di bawah.

## Daftar Commit
- `27bc19a` - style: rebranding noir cut, dark/light mode, dan perbaikan hover tabel
- `306c8b0` - feat: tambah pilihan kapster per layanan, rekap komisi dasar, dan bersihkan error console