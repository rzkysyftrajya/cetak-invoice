# Carrental Invoice Pro

PROJECT: VICKY RENTAL NUSANTARA — INVOICE GENERATOR

Buat sebuah website profesional untuk membuat, mengelola, menyimpan, dan mencetak invoice PDF untuk perusahaan rental mobil.

Website ini akan digunakan oleh tim administrasi PT Vicky Rental Nusantara untuk membuat invoice tagihan kepada klien perusahaan, travel agent, vendor, dan pelanggan rental mobil.

1. REFERENSI DESAIN WAJIB

Gunakan file PDF invoice yang saya upload sebagai referensi utama desain dan struktur dokumen.

Pertahankan karakteristik invoice asli, meliputi:

- Identitas perusahaan di bagian atas.
- Logo perusahaan.
- Informasi alamat, telepon/WhatsApp, dan email perusahaan.
- Informasi penerima invoice.
- Nomor invoice dan tanggal penerbitan.
- Tabel rincian kendaraan dan layanan.
- Grand total.
- Informasi rekening bank.
- Bagian tanda tangan direktur.
- Ucapan terima kasih di bagian bawah.

Jangan membuat desain invoice yang terlalu berbeda dari dokumen referensi. Tingkatkan kerapian, konsistensi jarak, alignment, tipografi, dan profesionalitas tanpa menghilangkan karakter invoice aslinya.

Gunakan logo dan gambar tanda tangan dari aset yang disediakan jika tersedia. Jangan membuat logo atau tanda tangan palsu. Jika aset belum tersedia secara terpisah, sediakan fitur untuk mengunggahnya.

2. IDENTITAS PERUSAHAAN

Gunakan informasi berikut sebagai nilai awal yang bisa diedit melalui pengaturan perusahaan.

Nama perusahaan:
PT VICKY RENTAL NUSANTARA

Alamat:
Jl. Sempurna Gg. Mawar No.12, Dusun II, Sambirejo Timur, Kec. Medan Tembung, Kabupaten Deli Serdang, Sumatera Utara 20371.

Telepon/WhatsApp:
082363389893

Email:
vickeycky@gmail.com

Bank transfer:

BCA
Nama rekening: VICKY
Nomor rekening: 3831944879

MANDIRI
Nama rekening: VICKY
Nomor rekening: 1060017903132

BNI
Nama rekening: VICKY
Nomor rekening: 0793804826

Jabatan penandatangan:
Direktur

Nama penandatangan:
VICKY

Semua informasi perusahaan, rekening bank, dan penandatangan harus dapat diubah dari halaman pengaturan. Jangan mengubah informasi tersebut secara otomatis.

3. DASHBOARD ADMIN

Buat dashboard modern, sederhana, responsif, dan mudah digunakan oleh staf administrasi nonteknis.

Sidebar navigasi:

- Dashboard
- Buat Invoice
- Riwayat Invoice
- Data Klien
- Data Kendaraan
- Pengaturan Perusahaan

Dashboard menampilkan:

- Total invoice.
- Total nominal invoice.
- Jumlah invoice bulan ini.
- Invoice terbaru.
- Tombol cepat "Buat Invoice".

Gunakan bahasa Indonesia untuk semua label, tombol, validasi, dan notifikasi.

4. FORM BUAT INVOICE

Buat form invoice dengan bagian berikut.

A. Informasi invoice

- Nomor invoice.
- Tanggal invoice.
- Kota penerbitan invoice.
- Nama perusahaan atau klien.
- Nama PIC atau penerima invoice.
- Alamat klien, opsional.
- Catatan tambahan, opsional.

Nomor invoice dibuat otomatis, unik, dan tidak boleh duplikat. Gunakan sistem penomoran yang konsisten dan aman terhadap pembuatan invoice bersamaan.

Pengguna juga dapat mengedit nomor invoice secara manual dengan validasi duplikasi.

B. Rincian layanan rental mobil

Sediakan tabel yang dapat menambahkan dan menghapus beberapa baris kendaraan dalam satu invoice.

Setiap baris berisi:

- Nomor urut.
- Jenis mobil.
- Nomor polisi.
- Tanggal layanan.
- Rute perjalanan.
- Tipe layanan, misalnya Dengan Driver atau Lepas Kunci.
- Jumlah hari.
- Harga per hari.
- Total harga.

Rumus:
Total per baris = Jumlah hari × Harga per hari.

Grand Total = Penjumlahan semua total baris.

Pastikan seluruh perhitungan dilakukan secara otomatis dan akurat. Format mata uang menggunakan Rupiah Indonesia, misalnya Rp1.350.000.

Jumlah hari harus berupa bilangan positif. Validasi harga dan seluruh input agar tidak menghasilkan nilai negatif atau perhitungan yang salah.

C. Preview invoice

Sediakan preview invoice secara langsung saat pengguna mengisi form.

Preview harus menyerupai hasil PDF yang akan dihasilkan, bukan sekadar menampilkan data mentah.

Tombol tindakan:

- Preview Invoice
- Simpan Invoice
- Download PDF
- Cetak Invoice
- Reset Form

Sebelum reset, minta konfirmasi jika terdapat data yang sudah diisi.

5. OUTPUT PDF — FITUR PALING PENTING

Fitur PDF wajib benar-benar berfungsi.

Gunakan library PDF yang sesuai, seperti @react-pdf/renderer atau solusi setara yang kompatibel dengan stack proyek.

Spesifikasi PDF:

- Ukuran kertas A4 portrait.
- Dokumen satu halaman jika konten masih muat.
- Jika terdapat banyak kendaraan, buat halaman lanjutan secara otomatis.
- Header perusahaan tampil konsisten.
- Logo tampil dengan proporsi yang benar.
- Tabel kendaraan rapi dan tidak terpotong.
- Grand total mudah ditemukan.
- Informasi rekening bank tampil di bagian bawah.
- Area tanda tangan direktur tampil sesuai referensi.
- Gunakan aset tanda tangan asli yang diberikan.
- Footer menampilkan ucapan "Terima Kasih!".
- Format angka dan tanggal konsisten.
- Tidak boleh ada teks bertumpuk, terpotong, keluar dari margin, atau tabel yang rusak.

Nama file PDF menggunakan format yang mudah dikenali, misalnya:
Invoice-15905-AstrindoTravel.pdf

Bersihkan karakter ilegal pada nama file secara otomatis.

PDF harus bisa diunduh, dibuka, dan dicetak. Jangan hanya membuat tombol yang terlihat aktif tanpa implementasi fungsi.

6. RIWAYAT DAN PENGELOLAAN INVOICE

Pengguna dapat:

- Melihat semua invoice yang tersimpan.
- Mencari berdasarkan nomor invoice atau nama klien.
- Memfilter berdasarkan rentang tanggal.
- Membuka detail invoice.
- Mengunduh kembali PDF.
- Mengedit invoice yang sudah disimpan.
- Menghapus invoice dengan konfirmasi.
- Menyalin invoice lama menjadi invoice baru.

Saat mengedit atau membuka kembali invoice, seluruh detail kendaraan, harga, klien, tanggal, dan total harus tetap sesuai data yang tersimpan.

Invoice baru hasil duplikasi harus memiliki nomor invoice baru dan tidak boleh menimpa invoice lama.

Sediakan status invoice:

- Draft
- Final

Invoice final harus memiliki nomor unik yang tidak berubah hanya karena halaman di-refresh.

7. DATA KLIEN DAN KENDARAAN

Buat modul data klien agar pengguna dapat menyimpan:

- Nama perusahaan.
- Nama PIC.
- Nomor telepon.
- Email.
- Alamat.

Buat modul data kendaraan untuk menyimpan:

- Jenis mobil.
- Nomor polisi.
- Harga default per hari, opsional.

Ketika membuat invoice, pengguna dapat memilih klien atau kendaraan yang tersimpan. Data tetap dapat disesuaikan untuk transaksi tertentu tanpa mengubah data master secara tidak sengaja.

8. BACKEND DAN DATABASE

Gunakan Supabase untuk penyimpanan data permanen.

Rancang tabel yang terstruktur, minimal:

- profiles atau users.
- company_settings.
- clients.
- vehicles.
- invoices.
- invoice_items.

Relasi antar-tabel harus benar. Gunakan primary key, foreign key, timestamps, serta aturan integritas data yang sesuai.

Simpan rincian invoice sebagai data terstruktur di database. PDF dapat dibuat dari data tersimpan ketika dibutuhkan.

Jika aset logo dan tanda tangan disimpan di Supabase Storage, gunakan akses yang sesuai dan jangan membuat bucket publik untuk data sensitif tanpa alasan yang jelas.

9. LOGIN DAN KEAMANAN

Website ini merupakan aplikasi internal perusahaan.

Implementasikan autentikasi admin menggunakan Supabase Auth.

Ketentuan:

- Halaman dashboard hanya dapat diakses pengguna yang sudah login.
- Data invoice tidak boleh dapat dibaca atau diubah oleh pengguna anonim.
- Terapkan Row Level Security (RLS) pada seluruh tabel yang menyimpan data internal.
- Jangan menaruh service role key di frontend.
- Jangan menonaktifkan RLS demi mempermudah implementasi.
- Batasi akses sesuai peran pengguna.
- Tampilkan pesan error yang jelas tanpa membocorkan kredensial atau detail internal.

Jangan mengarang konfigurasi Supabase. Jika kredensial belum tersedia, siapkan struktur integrasi dan tampilkan petunjuk konfigurasi.

10. DESAIN UI/UX

Gunakan gaya dashboard SaaS yang profesional:

- Warna utama biru tua dan putih.
- Background abu-abu sangat muda.
- Kartu statistik yang sederhana.
- Tabel dengan spacing yang nyaman.
- Form dengan label yang jelas.
- Tombol utama yang konsisten.
- Sidebar desktop dan navigasi responsif pada perangkat mobile.
- Loading state, empty state, error state, dan notifikasi sukses.
- Format Rupiah otomatis pada kolom harga.
- Layout yang nyaman digunakan melalui laptop maupun HP.

Hindari animasi berlebihan, dekorasi yang tidak diperlukan, dan desain yang mengganggu pekerjaan administrasi.

11. KETENTUAN IMPLEMENTASI

Jangan hanya membuat mockup frontend.

Implementasikan alur utama secara nyata:

1. Admin login.
2. Admin membuka form invoice.
3. Admin mengisi data klien dan kendaraan.
4. Sistem menghitung total.
5. Admin melihat preview.
6. Admin menyimpan invoice.
7. Data tersimpan di database.
8. Admin mengunduh PDF.
9. Invoice dapat dibuka kembali melalui riwayat.

Buat kode yang modular, mudah dirawat, dan memiliki penanganan error yang baik.

Gunakan TypeScript dan validasi data pada frontend maupun backend.

Jangan mengklaim fitur sudah terhubung jika integrasi backend belum selesai.

12. KRITERIA SELESAI

Sebelum menyatakan proyek selesai, pastikan:

- Login berfungsi.
- Form invoice berfungsi.
- Perhitungan harga benar.
- Nomor invoice tidak duplikat.
- Data tersimpan di Supabase.
- Riwayat invoice berfungsi.
- Preview sesuai dengan PDF.
- Download PDF menghasilkan file valid.
- Logo dan tanda tangan tampil jika aset tersedia.
- Invoice multi-item dapat dicetak tanpa layout rusak.
- Layout responsif di HP dan desktop.
- RLS dan autentikasi sudah dikonfigurasi dengan benar.

Mulai dengan membaca referensi PDF yang saya berikan, kemudian bangun aplikasi berdasarkan spesifikasi ini. Prioritaskan akurasi invoice dan keberhasilan menghasilkan PDF dibandingkan dekorasi UI.

This project was built with [Lovable](https://lovable.dev).

## Menghubungkan aplikasi ke Supabase

1. Pastikan variabel `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, dan `SUPABASE_PUBLISHABLE_KEY` sudah diatur pada environment proyek. Jangan bagikan atau commit file `.env`.
2. Jalankan migrasi `drizzle/migrations/0000_migration.sql`, `drizzle/migrations/0001_migration.sql`, `drizzle/migrations/0002_invoice_additional_charges.sql`, dan `drizzle/migrations/0003_rental_bookings.sql` secara berurutan pada proyek Supabase yang sama.
3. Buka aplikasi dan pilih **Daftar sebagai admin pertama** untuk akun admin awal. Jika autentikasi Supabase mewajibkan verifikasi email, verifikasi email lalu masuk.
4. Di perangkat lain, buka alamat aplikasi yang sudah di-deploy dan masuk menggunakan akun yang sama. Invoice, klien, kendaraan, dan pengaturan perusahaan yang disimpan dari aplikasi akan dibaca dari Supabase.
5. Invoice lama yang hanya tersimpan di browser tidak otomatis berpindah. Pada browser asal, masuk ke aplikasi dan pilih **Impor invoice lokal**. Data browser lama tidak dihapus; nomor invoice yang sudah ada di Supabase tidak dibuat ulang.

Akun lain harus dibuat melalui Supabase Auth, lalu diberi peran `staff` oleh admin melalui SQL Editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'staff' from auth.users where email = '<EMAIL_AKUN>';
```

Jalankan perintah tersebut setelah mengganti `<EMAIL_AKUN>` dengan email akun yang sesuai. Jangan menaruh service-role key di browser atau environment `VITE_*`.

## Catatan rental armada sendiri dan mitra

Dashboard manajemen armada sekarang menjadi bagian dari aplikasi React/TanStack dan memakai tabel `vehicles` serta `rental_bookings` di Supabase; aplikasi tidak lagi memanggil `google.script.run`. **Booking Masuk** mencatat nama, nomor WhatsApp, tipe mobil, dan satu tanggal booking. Kota, tanggal selesai, serta harga tidak perlu diketahui pada tahap ini. Gunakan **Lengkapi rental** setelah informasi operasional tersedia; tanggal booking akan menjadi tanggal mulai rental. Booking awal WhatsApp dapat dihapus dari antrean. Booking rental yang belum berjalan, dibatalkan, atau no-show dapat dihapus setelah konfirmasi; rental yang sedang berjalan atau selesai dipertahankan sebagai riwayat. Untuk layanan **Lepas Kunci** (termasuk **RTR (LK)**), isi biaya antar-jemput mobil secara manual per transaksi. Biaya ini tidak masuk tagihan pelanggan atau total invoice, tetapi ditambahkan ke profit bersih dan tidak dikalikan jumlah hari. Menu **Kalender Armada** menampilkan jadwal bulanan, order yang sedang berjalan, booking, serta order selesai; pilih hari atau filter status untuk melihat rincian mobil dan pelanggan. Di **Data Kendaraan**, mobil bisa ditambahkan satu per satu atau secara massal menggunakan format `kode MOB | jenis mobil | plat`. Daftar pada form massal sudah berisi kendaraan yang terbaca pada gambar referensi; MOB-008 dilewati karena platnya sama dengan MOB-005. Jenis rental ditampilkan sederhana: **RTR**, **Kontrak (RTR)**, dan **Kontrak (Mobil Sendiri)**. Untuk transaksi RTR, pilih sumber kendaraan **mobil sendiri** atau **mobil mitra** tanpa dibatasi kota; rental mobil mitra memerlukan setor per hari. Kontrak memakai nilai setor dan jual tetap untuk seluruh kontrak, bukan tarif per hari. Penjualan mobil sendiri mencatat harga jual serta harga setor/modal, menghitung laba jual, dan menandai unit sebagai **Terjual** agar tak bisa dipilih untuk booking baru.

## Login username dan data terpisah per akun

Setelah migrasi awal (`0000` sampai `0003`) dijalankan, jalankan
`supabase/username-multitenant.sql` di SQL Editor Supabase. Migrasi ini
memindahkan data lama ke akun admin yang sudah ada, membatasi data klien,
kendaraan, invoice, rental, pengaturan perusahaan, dan aset brand ke pemilik
akun. Pengguna baru mendapat pengaturan perusahaan serta template invoice awal
sesuai username. Jika percobaan sebelumnya berhenti dengan pesan `owner_id`
sudah ada, jalankan ulang skrip versi terbaru ini; kolom yang sudah tersedia
akan dipakai tanpa menimpa data milik akun yang sudah dipisahkan.

Supabase Auth tetap mengharuskan identitas email internal. Aplikasi menerima
username saja dan mengubahnya ke alamat internal
`<username>@users.cetak-invoice.invalid`; alamat itu tidak dipakai untuk email.
Di Supabase Authentication, ubah email akun admin lama ke
`vickyrentcarnusantara@users.cetak-invoice.invalid` tanpa menghapus akunnya agar
ID akun, role, dan kepemilikan data lama tetap sama. Setelah menjalankan migrasi,
buat dua pengguna Auth melalui Supabase Dashboard (atau Admin API), bukan SQL:
`boymakmurrentcar@users.cetak-invoice.invalid` dan
`tomsrentcar@users.cetak-invoice.invalid`. Tandai email masing-masing sebagai
terkonfirmasi. Trigger migrasi otomatis memberi peran dan menginisialisasi data
perusahaan serta template untuk kedua username. Jangan membuat password di SQL;
atur kredensial dengan aman melalui Supabase Dashboard. Kata sandi yang terlupa
harus diatur ulang admin dari Supabase Dashboard karena alamat internal tersebut
tidak dapat menerima email pemulihan.

Template awal mengikuti PDF yang disediakan: Vicky memakai format yang sudah ada,
Boy Makmur memakai format faktur, dan Toms memakai format invoice Toms Rent Car.
Nama perusahaan, kontak, rekening, template, logo, dan tanda tangan dapat
disesuaikan pada **Pengaturan Perusahaan** setelah masuk. Setiap akun hanya dapat
membaca atau mengubah data dan aset brand miliknya sendiri. Unggah logo serta
tanda tangan masing-masing perusahaan di halaman pengaturan; logo dari PDF
referensi tidak otomatis disalin sebagai aset.

1. Setelah migrasi dasar Supabase selesai, jalankan `supabase/fleet-management.sql` melalui Supabase SQL Editor, lalu jalankan `supabase/rental-delivery-fee.sql` untuk mencatat profit antar-jemput satu kali pada transaksi Lepas Kunci tanpa menambah tagihan pelanggan.
2. Jalankan `supabase/rental-pricing.sql` untuk menambahkan kolom harga normal per hari dan total jual sesuai invoice.
3. Jalankan `supabase/rental-categories-contracts.sql` untuk menyimpan kategori transaksi, nama mitra, serta nilai setor dan jual kontrak. Catatan lama di luar Medan dikategorikan sebagai memakai mobil mitra; catatan Medan yang tertaut ke unit armada dikategorikan sebagai mobil sendiri, sedangkan yang tidak tertaut sebagai mobil mitra. Untuk catatan luar Medan, tautan unit lama dilepas tetapi jenis mobil dan nomor polisi tetap tersimpan. Lalu jalankan `supabase/rental-booking-safety.sql` untuk mengizinkan rental Medan dan menolak jadwal aktif yang bentrok pada unit yang sama. Jika ada jadwal lama yang bentrok atau waktu 24 jam yang tidak valid, selesaikan datanya lalu jalankan ulang migrasi tersebut.
4. Setelah `supabase/username-multitenant.sql` selesai dijalankan, jalankan `supabase/rental-booking-requests.sql` untuk mengaktifkan antrean booking awal dari WhatsApp (nama, nomor WhatsApp, tipe mobil, dan tanggal booking; tanpa tanggal selesai, kota, atau harga). Jalankan juga `supabase/vehicles-fleet-sales.sql` untuk menambahkan kode MOB serta pencatatan penjualan mobil sendiri.
5. Untuk memulai dengan catatan rental dan armada kosong, jalankan `supabase/clear-legacy-rental-orders.sql` sebelum menambahkan data baru dan setelah mempertimbangkan data yang akan dihapus. Skrip ini menghapus sebagian catatan rental lama dan semua unit kendaraan.
6. Untuk memasukkan daftar mobil dari gambar referensi, edit `owner_uid` di `supabase/seed-owned-vehicles.sql` dengan UID akun dari Supabase Authentication > Users, lalu jalankan skrip melalui SQL Editor setelah migrasi `vehicles-fleet-sales.sql`. Baris yang sudah ada akan dilewati.
7. Deploy ulang aplikasi React/TanStack. Rent to rent mobil mitra memakai setor per hari; kontrak memakai total setor/jual yang tidak dikalikan dengan lama kontrak. Rent to rent mobil sendiri mencatat pendapatan tanpa setor kendaraan; kontrak mobil sendiri otomatis memakai setor Rp0 tetapi nilai ini dapat diedit.
8. Keuntungan bersih dihitung dari pendapatan dikurangi setor/biaya unit dan operasional driver. Dashboard menggabungkan transaksi semua kota; laporan mingguan juga menampilkan jenis transaksi dan mitra.
9. Data yang sebelumnya hanya berada di Google Sheets tidak disalin otomatis. Jika masih diperlukan, ekspor dan impor hanya catatan rental yang ingin dipertahankan sebelum menjalankan skrip pembersihan.

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/dcb5e079-d75a-4595-96b6-9422ee9aecef).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need [Bun](https://bun.sh/docs/installation).

```sh
git clone <this-repository-url>
cd <repository-name>
bun install --frozen-lockfile
bun run dev
```

## Instalasi di Android dan iPhone

Aplikasi menyediakan web app manifest dan ikon instalasi Android, serta ikon dan metadata
layar utama untuk iPhone. Deploy aplikasi ke alamat HTTPS agar dapat ditambahkan ke layar
utama perangkat.

- **Android:** buka alamat aplikasi di Chrome, lalu pilih **Install app** atau **Tambahkan
  ke layar utama** dari menu browser.
- **iPhone:** buka alamat aplikasi di Safari, ketuk **Bagikan**, lalu pilih **Add to Home
  Screen / Tambahkan ke Layar Utama**.
