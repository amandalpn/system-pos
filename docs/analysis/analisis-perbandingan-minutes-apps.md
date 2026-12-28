# Analisis Perbandingan Minutes Apps terhadap `system-pos` dan `openfront-barbershop`

- **Nama:** Amanda Listiana Puspanagara
- **Tanggal:** 2026-12-23
- **Sumber Utama:** `https://www.minutesapps.com/new/`
- **Aplikasi Pembanding:** `lan090/system-pos` (AuraDesk) dan `openshiporg/openfront-barbershop`

## A. Tentang Minutes Apps

Minutes Apps adalah aplikasi kasir dan pengelolaan usaha berlangganan (SaaS) asal Indonesia yang sudah berjalan sejak 2015. Dari awal, aplikasi ini memang dibuat untuk usaha seperti barbershop, salon, spa, dan klinik kecantikan.

Hal pertama yang paling membedakannya dari dua aplikasi kemarin adalah sifat produknya. Baik `system-pos` maupun `openfront-barbershop` bisa diunduh gratis dari GitHub dan bebas diubah oleh tim. Sementara itu, Minutes Apps berupa aplikasi jadi yang tertutup. Pemilik usaha perlu bayar langganan bulanan atau tahunan dan mengisi formulir demo dulu sebelum bisa mencoba bagian dalamnya.

## B. Masalah dan Fitur Utama

Di halaman utamanya, Minutes Apps mengangkat empat masalah sehari-hari yang juga sering dialami pemilik barbershop.

1. Jadwal manual rawan bentrok (*double booking*), tidak langsung terbarui, dan bikin pelanggan susah pesan di luar jam buka toko.
2. Catatan kunjungan pelanggan yang tercecer bikin pemilik usaha kesulitan mengirim pengingat atau promo.
3. Hitungan komisi manual memakan waktu, rawan salah, dan sering bikin pembayaran gaji kapster ikut telat.
4. Poin loyalitas dan kuota paket yang dicatat manual gampang keliru dan menambah kerjaan kasir.

Untuk mengatasi hal itu, mereka menggabungkan pesan jadwal lewat aplikasi ponsel dengan pengaturan antrean, kasir jasa dan produk yang langsung terhubung ke stok serta komisi, program loyalitas pelanggan, dan laporan performa usaha.

Dari halaman resmi Google Play Store dan App Store, aplikasi pelanggan Minutes Apps juga mendukung daftar pakai nomor HP atau email, pengingat jadwal otomatis 30 menit sebelum datang, *check-in* untuk mengumpulkan poin stempel, tukar diskon, ulasan layanan, dan pesan broadcast promo dari pihak toko.

Pada contoh tampilan dashboard admin di website, kelihatan menu *Performance Report*, *Users*, *Modules*, *Monitoring*, *Payout*, serta grafik *Customer Report* dan *Merchant Income*.

## C. Paket dan Harga

Di bagian harga publik, Minutes Apps membagi fiturnya ke tiga paket. Kalau pilih bayar tahunan, totalnya sama dengan bayar 10 bulan untuk pemakaian 12 bulan.

| Komponen | Basic | Loyalty | FULL |
| :--- | :---: | :---: | :---: |
| Biaya Bulanan | Rp 150.000 | Rp 250.000 | Rp 350.000 |
| Biaya Tahunan | Rp 1.500.000 | Rp 2.500.000 | Rp 3.500.000 |
| Mobile Booking | Termasuk | Termasuk | Termasuk |
| Point of Sales (Kasir) | Termasuk | Termasuk | Termasuk |
| Advanced Reporting | Termasuk | Termasuk | Termasuk |
| CRM (Data Pelanggan) | Tidak | Termasuk | Termasuk |
| Commission Management | Tidak | Termasuk | Termasuk |
| Loyalty Program | Tidak | Termasuk | Termasuk |
| Membership Management | Tidak | Tidak | Termasuk |
| Subscription Service | Tidak | Tidak | Termasuk |

Poin yang paling perlu dicatat ada di fitur komisi kapster. Paket Basic belum punya hitung komisi otomatis, jadi barbershop minimal harus ambil paket Loyalty dengan harga Rp 250.000 per bulan.

## D. Perbandingan Tiga Aplikasi

| Kriteria | Minutes Apps | `system-pos` | `openfront-barbershop` |
| :--- | :--- | :--- | :--- |
| Model Akses | Berlangganan (SaaS tertutup) | Gratis di GitHub (*open-source*) | Gratis di GitHub (*open-source*) |
| Fokus Bisnis | Barbershop, salon, spa, klinik lokal | Salon dan refleksi | Khusus barbershop (gaya luar negeri) |
| Cara Mencoba | Daftar demo lewat web atau WhatsApp | *Clone* kode dan tes di laptop | Baca README dan coba demo web online |
| Antrean *Walk-in* | Ada bersama *mobile booking* | Belum ada (hanya kalender jam) | Ada bersama booking online dan status kursi |
| Komisi Kapster | Ada mulai paket Loyalty | Belum tercatat di keranjang dan database | Ada bersama modul *payroll* |
| Barang dan Stok | Jasa dan produk terhubung ke stok | Belum ada (khusus layanan jasa) | Jasa, ritel, stok, sampai data supplier |
| Loyalitas dan Paket | Poin, kuota paket, member, langganan | Naik level member saja (diskon sudah dihapus) | Paket layanan, member, dan *gift card* |
| Laporan dan Cabang | Omset, staf, pengeluaran, banyak cabang | Grafik omset dan shift, belum ada cabang | Laporan transaksi, *payroll*, aturan toko |
| Mode Offline | Tidak dijelaskan di halaman publik | Ada antrean lokal dan login tersimpan | Fokus web online tanpa mode offline |
| Kontrol Shift Laci | Tidak dirinci di halaman promosi | Ada modal awal dan tutup shift (masih ada bug) | Tidak fokus ke tutup shift laci fisik |
| Pakai di Tablet | Dinilai mudah dipahami kasir | Layar tegak masih sempit dan tombol kecil | Web modern, belum khusus ketuk cepat tablet |

## E. Catatan dari Sisi Barbershop dan Tablet Android

Kalau dilihat dari testimoni klien di halaman resminya, Minutes Apps memang pas untuk kebiasaan barbershop di Indonesia. Salah satu kliennya, pemilik Keluncum Barbershop menilai tampilannya gampang dipakai kasir dan membantu tarik komisi gajian untuk puluhan karyawan serta urus banyak cabang. Klien Di Bawah Pohon Barbershop juga terbantu dalam mengatur antrean, bagi hasil, dan catat pengeluaran harian (*expense management*).

Walaupun begitu, ada dua hal kecil yang tetap perlu diperhatikan.

- Pemilik Di Bawah Pohon Barbershop sempat menyampaikan harapan supaya layanan ini juga ada dalam bentuk software. Dari sini kelihatan kalau di lapangan, kasir dan pemilik usaha memang butuh aplikasi yang ringan, cepat dibuka, dan stabil saat ramai.
- Halaman promosi Minutes Apps belum menjelaskan beberapa kebutuhan teknis untuk tablet Android. Soal transaksi saat internet mati (*offline*), cetak langsung ke printer thermal Bluetooth atau USB (58mm dan 80mm), kirim struk lewat WhatsApp, sampai tampilan asli layar kasir di tablet baru bisa dipastikan kalau nanti ikut sesi demo. Di ulasan publik Google Play Store juga sempat ada beberapa keluhan lama soal OTP login dan sinkronisasi jadwal tutup toko.

## F. Kesimpulan

Minutes Apps bisa jadi pilihan yang pas untuk pemilik barbershop yang tidak punya tim pengembang, siap bayar langganan rutin, dan memang butuh aplikasi booking pelanggan dari hari pertama.

Untuk proyek tim kita sendiri yang mau bikin sistem POS Barbershop di tablet Android, ketiga aplikasi ini paling enak dibagi perannya seperti berikut.

1. **`system-pos` sebagai dasar teknis.** Aplikasi ini paling masuk akal dilanjutkan lewat modifikasi terarah karena sudah punya mode offline, PWA, dan buka/tutup shift kasir. Tinggal perbaiki bug hitungan kas shift dan rapikan tampilannya supaya nyaman di tablet.
2. **`openfront-barbershop` sebagai contoh alur barbershop.** Cara mereka memisahkan kursi dan kapster, antrean *walk-in*, serta layanan jasa dan produk ritel beserta stoknya bisa dijadikan contoh susunan data.
3. **Minutes Apps sebagai patokan fitur lokal.** Hal yang bagus diambil adalah tampilan kasir yang sederhana, rekap komisi yang cepat saat gajian, pengingat jadwal sebelum datang, catatan pengeluaran harian, poin loyalitas simpel, serta kesiapan banyak cabang untuk tahap berikutnya.