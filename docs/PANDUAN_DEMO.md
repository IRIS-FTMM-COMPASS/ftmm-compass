# Panduan Demo FTMM Compass

Dokumen ini berisi persiapan, akun, kondisi data lokal, dan skenario demo untuk setiap role (`student`, `lecturer`, `admin`). Gunakan bagian yang diperlukan saat presentasi atau uji manual.

## 1. Persiapan Demo

### 1.1 URL dan layanan

- Frontend Vite: `http://localhost:8443`
- Backend FastAPI Gateway: port dinamis `8001-8050`, tercatat di `.backend-port`, health check `/api/v1/health`
- PostgreSQL 16: container dari `docker-compose.yml`
- Chatbot Compass AI: memakai backend gateway; jika microservice chatbot/Ollama tidak aktif, UI dapat memakai fallback lokal

Perintah umum:

```bash
# Nyalakan database dan pastikan migrasi sudah diterapkan
make db-up db-wait migrate

# Jalankan frontend + backend bersamaan
pnpm dev:all
```

Jika database masih kosong, seed katalog lalu data demo dengan urutan berikut:

```bash
make seed
# atau manual:
uv run --directory backend python -m scripts.seed_full_catalog
uv run --directory backend python -m scripts.seed
```

Jangan menjalankan reset database di tengah demo. Panduan ini mengasumsikan database lokal sudah berisi data demo yang dijelaskan di bagian 1.4.

### 1.2 Akun demo

Semua akun dapat login memakai email atau NIM. Password diambil dari `backend/scripts/seed.py` dan `database/seed/lecturers.json`.

#### Mahasiswa

| Prodi | Email | NIM | Password |
| --- | --- | --- | --- |
| TSD | `mahasiswa.tsd@ftmm.unair.ac.id` | `164231062` | `Mahasiswa2026!` |
| TRKB | `mahasiswa.trkb@ftmm.unair.ac.id` | `163231062` | `Mahasiswa2026!` |
| RN | `mahasiswa.rn@ftmm.unair.ac.id` | `162231062` | `Mahasiswa2026!` |
| TI | `mahasiswa.ti@ftmm.unair.ac.id` | `165231062` | `Mahasiswa2026!` |
| TE | `mahasiswa.te@ftmm.unair.ac.id` | `166231062` | `Mahasiswa2026!` |

Akun testing tambahan: `mahasiswa.testing@ftmm.unair.ac.id` / `164231001` / `Mahasiswa2026!`.

#### Dosen

Dosen dengan flag PJ Prodi memakai password `PjProdi2026!`. Dosen biasa memakai password `DosenFTMM2026!`.

| Jenis | Prodi | Nama | Email | Password |
| --- | --- | --- | --- | --- |
| PJ Prodi / lecturer | TSD | Dr. Dwi Rantini, S.Si. | `dwi.rantini@ftmm.unair.ac.id` | `PjProdi2026!` |
| PJ Prodi / lecturer | TRKB | Asif Ali Zamzami | `asif.ali@ftmm.unair.ac.id` | `PjProdi2026!` |
| PJ Prodi / lecturer | RN | Mirza Ardella Saputra, S.Si., M.Sc., Ph.D | `mirza.ardella@ftmm.unair.ac.id` | `PjProdi2026!` |
| PJ Prodi / lecturer | TI | Chandrawati Putri Wulandari, S.T., M.T., MBA., Ph.D. | `chandrawati.p.w@ftmm.unair.ac.id` | `PjProdi2026!` |
| PJ Prodi / lecturer | TE | Dr. Agus Mukhlisin, S.T., M.T. | `agus.mukhlisin@ftmm.unair.ac.id` | `PjProdi2026!` |
| Dosen biasa | TSD | Dr. Aziz Fajar, S.Kom., M.Kom. | `azizfajar@ftmm.unair.ac.id` | `DosenFTMM2026!` |
| Dosen biasa | TE | Dr. Rezi Delfianti, M.T. | `rezi.delfianti@ftmm.unair.ac.id` | `DosenFTMM2026!` |

Semua dosen dari `database/seed/lecturers.json` memiliki akun lecturer aktif dengan password `DosenFTMM2026!`, kecuali koordinator prodi yang memakai password `PjProdi2026!`.

#### Admin

| Role | Email | Password |
| --- | --- | --- |
| admin | `admin@ftmm.unair.ac.id` | `AdminFTMM2026!` |

### 1.3 Catatan navigasi per role

- **Student**: Dashboard, Course Finder, Degree Planner, Schedule Builder, Compass AI. Halaman Survei Mata Kuliah Pilihan dan Profil Pengguna dibuka dari kartu di Dashboard atau menu profil.
- **Lecturer biasa**: Dashboard, Jadwal Fakultas, Tim Pengajar. Preferensi Jadwal dibuka dari tombol di Dashboard.
- **Lecturer PJ Prodi**: navigasi lecturer biasa ditambah Rekap Peminatan dan Kelola MK.
- **Admin**: Periode Akademik (halaman awal), Manajemen MK, Manajemen Dosen, Manajemen Ruangan, Manajemen Akun, Jadwal Fakultas. Admin tidak memiliki halaman Dashboard.
- **Jadwal Fakultas** dapat dibuka oleh admin dan lecturer. Mahasiswa melihat jadwal kuliah melalui Schedule Builder dan Dashboard, bukan halaman Jadwal Fakultas.

### 1.4 Kondisi demo lokal yang sudah disiapkan

Snapshot lokal pada 18 Desember 2026:

- Periode akademik aktif: tahun ajaran **2026/2027 semester Ganjil**, `is_pre_krs = false` (Semester normal).
- Status jadwal: kelima prodi (`TSD`, `TRKB`, `RN`, `TI`, `TE`) berstatus **final** dan sudah dirilis; `krs_open = true`.
- Bentrok jadwal pada `v_timetable_conflicts`: **0**.
- Jadwal PDB global: **39 entri** (lintas semester, tanpa periode/deadline). Contoh:
  - `PDB101` Bahasa Indonesia Akademik: Kamis, 15:00-17:00, `Ruang Saintek 4.02`, kelas `A`.
  - `PDB102` Pendidikan Kewarganegaraan: Jumat, 13:00-15:00, `Ruang Saintek 5.02`, kelas `A`.
  - `PDB103` Agama Islam I: Jumat, 15:00-17:00, `Ruang Saintek 3.03`, kelas `A`.
- Timetable mahasiswa aktif: **0**. Dashboard mahasiswa menampilkan keadaan kosong dengan tautan ke Schedule Builder.
- Mahasiswa TSD memiliki 1 rencana studi tersimpan dan 0 suara survei pada periode polling aktif.
- Periode survei MK pilihan yang sedang `open`: **Survei Mata Kuliah Pilihan Semester Genap 2026/2027**, dengan 230 suara contoh.
- Batas preferensi jadwal, Kelola MK, dan PJMK sudah lewat. Karena itu beberapa halaman menampilkan keadaan terkunci; admin dapat memperpanjang batas atau membuka kunci jadwal bila ingin mendemokan pengisian.
- Master ruangan aktif: 37 ruangan, terdiri dari 33 ruang FTMM-Nexus Gedung NANO lantai 6-8, 4 lab (`LAB-TI`, `LAB-TRKB` NANO lantai 1, `LAB-TE` NANO lantai G, `10.RN` NANI lantai 10), dan ruang bersama. Ruang PDB lantai 3-5 tidak masuk master prodi; dikelola di tab Jadwal PDB.
- Akun aktif: 1 admin, 52 dosen, 51 mahasiswa.

## 2. Skenario Demo Role Mahasiswa

Gunakan akun utama `mahasiswa.tsd@ftmm.unair.ac.id` / `Mahasiswa2026!`. Data contoh jadwal prodi yang dipakai di panduan:

- `TSD101` Pengantar Sains Data, kelas `SD-A1`: Selasa, 13:00-16:00, `GC-6.04`.
- `PDB101` Bahasa Indonesia Akademik, kelas `A`: Kamis, 15:00-17:00, `Ruang Saintek 4.02`.

### 2.1 Dashboard dan keadaan jadwal kosong

1. Login sebagai mahasiswa TSD.
2. Perhatikan kartu **Jadwal Perkuliahan** di Dashboard.
3. Karena belum ada skenario aktif, panel jadwal kosong dan menampilkan pesan:
   > Aktifkan jadwal di Schedule Builder untuk menampilkan jadwal.
4. Tunjukkan bahwa teks **Schedule Builder** dapat diklik sebagai shortcut. Klik untuk membuka Schedule Builder.
5. Jelaskan: Dashboard mahasiswa hanya menampilkan jadwal dari skenario yang diaktifkan di Schedule Builder, termasuk kelas prodi dan PDB.

### 2.2 Schedule Builder: menyusun skenario dan mengaktifkan jadwal

1. Di halaman **Schedule Builder**, tunjukkan bagian **Katalog Mata Kuliah**. Katalog memuat kurikulum yang ditetapkan untuk mahasiswa (28 MK untuk akun TSD demo), bukan seluruh katalog 5 prodi.
2. Tambahkan `TSD101` Pengantar Sains Data, lalu pilih kelas `SD-A1` (Selasa, 13:00-16:00, `GC-6.04`).
3. Tambahkan `PDB101` Bahasa Indonesia Akademik, lalu pilih kelas PDB `A` (Kamis, 15:00-17:00, `Ruang Saintek 4.02`).
4. Tunjukkan **Pratinjau Jadwal Mingguan**: kedua kelas muncul di hari dan jam yang berbeda, tanpa bentrok.
5. Tekan tombol **Aktifkan Jadwal**. Tombol berwarna putih dan berubah warna saat hover.
6. Setelah berhasil, tombol berubah menjadi **Nonaktifkan Jadwal** dan skenario menjadi skenario aktif.
7. Kembali ke **Dashboard** melalui navigasi. Jadwal Perkuliahan sekarang menampilkan `TSD101` di `GC-6.04` dan `PDB101` di `Ruang Saintek 4.02`.
8. Jelaskan bahwa data aktivasi disimpan di server sebagai `timetable_items` (kelas prodi) dan `timetable_pdb_items` (entri PDB), lalu Dashboard mengambil gabungan keduanya melalui `/api/v1/dashboard/me`.

### 2.3 Aturan hanya satu jadwal aktif

1. Di Schedule Builder, buka skenario aktif.
2. Tekan **Salin Skenario** atau buat **Skenario Baru**, lalu pindah ke skenario kedua.
3. Perhatikan tombol **Aktifkan Jadwal** pada skenario kedua menjadi nonaktif dan muncul peringatan:
   > Nonaktifkan skenario yang sedang aktif terlebih dahulu.
4. Kembali ke skenario yang sedang aktif. Tekan **Nonaktifkan Jadwal**.
5. Setelah dinonaktifkan, timetable mahasiswa di server dikosongkan, Dashboard kembali ke keadaan kosong, dan tombol skenario aktif kembali menjadi **Aktifkan Jadwal**.
6. Lakukan langkah ini di akhir sesi demo mahasiswa agar kondisi awal dashboard kembali bersih.

### 2.4 Course Finder

1. Buka **Course Finder** dari navigasi.
2. Cari mata kuliah berdasarkan kode atau nama, lalu gunakan filter prodi, semester, tipe, atau SKS.
3. Buka detail salah satu mata kuliah. Tunjukkan informasi MK, prasyarat, dan diagram alur prasyarat.
4. Tunjukkan tombol **Tambahkan ke Degree Planner** untuk mengirim MK ke Degree Planner.
5. Jika periode survei aktif, tunjukkan informasi kuorum atau suara MK pilihan pada hasil pencarian.

### 2.5 Degree Planner

1. Buka **Degree Planner** dari navigasi.
2. Tunjukkan rencana studi yang sudah tersimpan untuk akun TSD.
3. Tambahkan mata kuliah dari modal pemilih mata kuliah atau dari tombol **Tambahkan ke Degree Planner** di Course Finder.
4. Tunjukkan aturan paritas ganjil/genap, prasyarat, dan batas SKS yang ditampilkan saat item dipindahkan antar-semester.
5. Simpan perubahan rencana studi, lalu muat ulang halaman untuk membuktikan rencana tetap tersimpan di server.

### 2.6 Survei Mata Kuliah Pilihan

1. Dari Dashboard, buka kartu **Survei Mata Kuliah Pilihan** atau tombol **Isi Survei** pada panel polling.
2. Periode aktif yang tampil adalah **Survei Mata Kuliah Pilihan Semester Genap 2026/2027** dengan status `open`.
3. Karena mahasiswa TSD belum memiliki suara, status awal adalah **BELUM DIISI**.
4. Pilih hingga 5 mata kuliah pilihan prioritas. Jika perlu, isi kolom "Other".
5. Tekan **Simpan**. Tombol berubah menjadi **Ubah Jawaban Survei** dan status menjadi **SUDAH DIISI**.
6. Jelaskan: batas tanggal hanya penanda. Survei tetap dibuka sepanjang semester selama status periode masih `open`; admin dapat mengubah status menjadi `closed` untuk menghentikan survei.

### 2.7 Profil Pengguna

1. Dari Dashboard atau menu akun, buka **Profil Pengguna**.
2. Tunjukkan identitas NIM, email, program studi, dan ringkasan akademik.
3. Klik edit profil untuk mengubah data yang diizinkan (misalnya bio atau minat karier), lalu simpan.
4. Tunjukkan tombol keluar dan dialog konfirmasi logout.

### 2.8 Compass AI

1. Buka **Compass AI** dari navigasi.
2. Kirim pertanyaan contoh:
   > Susun rencana studi semester 3 TSD dengan minat data science.
3. Tunjukkan alur percakapan dan kartu rekomendasi rencana studi.
4. Jika muncul kartu **Terapkan Rencana Ini ke Degree Planner**, tekan tombol tersebut untuk mengirim rekomendasi ke Degree Planner.
5. Jika backend chatbot/Ollama tidak aktif, jelaskan bahwa UI otomatis memakai fallback lokal. Bila backend dan microservice aktif, respons berasal dari streaming LLM.

## 3. Skenario Demo Role Lecturer

### 3.1 Dosen biasa: Dr. Aziz Fajar

Login: `azizfajar@ftmm.unair.ac.id` / `DosenFTMM2026!` (prodi TSD, bukan PJ Prodi).

1. **Dashboard dosen**
   - Tunjukkan ringkasan jadwal mengajar dan kartu **Atur Preferensi Jadwal** atau **Ubah Preferensi Jadwal**.
2. **Preferensi Jadwal**
   - Klik tombol preferensi dari Dashboard.
   - Tunjukkan ringkasan preferensi yang sudah tersimpan (data demo berisi 5 rentang waktu preferensi).
   - Pada kondisi demo saat ini, jadwal periode sudah final sehingga muncul pesan:
     > Preferensi terkunci karena jadwal periode ini sudah final.
   - Jika ingin mendemokan pengisian/ubah preferensi, admin harus membuka kunci jadwal periode terlebih dahulu. Setelah tidak final, tambahkan rentang hari dan jam, jalankan validasi rentang beririsan, lalu tekan **Simpan preferensi**. Fitur **Salin preferensi** dapat dipakai untuk menyalin preferensi dari periode lain.
   - Jelaskan: preferensi dosen hanya preferensi lunak pada solver; batas tanggal tidak menutup halaman preferensi, tetapi status jadwal final mengunci perubahan.
3. **Tim Pengajar**
   - Buka **Tim Pengajar** dari navigasi.
   - Tampilkan kartu MK yang menjadi tanggung jawab PJMK dosen. Akun Dr. Aziz memiliki 10 penugasan PJMK.
   - Pada kondisi demo saat ini, batas PJMK sudah lewat sehingga muncul banner:
     > Batas pengisian PJMK: ... Batas sudah lewat. Rencana pertemuan M1-M16 dikunci; hubungi admin bila perlu perubahan.
   - Jika admin memperpanjang batas PJMK ke tanggal mendatang dari halaman Periode Akademik, kartu MK dapat dibuka. Di dalam modal, tampilkan daftar kelas, tim pengajar, dan rencana pertemuan M1-M16 yang dapat diisi lalu disimpan.
4. **Jadwal Fakultas (mode dosen)**
   - Buka **Jadwal Fakultas** dari navigasi. Halaman hanya-baca untuk dosen; tidak ada tombol generate, reset, validasi, atau buka kunci.
   - Tunjukkan bahwa jadwal MK prodi dosen sendiri (TSD) memakai satu warna aksen `teal` konsisten dan jadwal prodi lain berlatar putih/netral.
   - Tunjukkan bahwa legenda dan indikator bentrok tidak ditampilkan untuk dosen biasa, karena jadwal yang tampil sudah tervalidasi admin dan berstatus final.
   - Jelaskan: halaman ini menampilkan jadwal yang sudah dirilis admin, bukan jadwal PDB yang dipilih mahasiswa melalui Schedule Builder.

### 3.2 PJ Prodi / Koordinator: Dr. Dwi Rantini

Login: `dwi.rantini@ftmm.unair.ac.id` / `PjProdi2026!` (prodi TSD, flag PJ Prodi).

1. Tunjukkan navigasi tambahan untuk PJ Prodi: **Rekap Peminatan** dan **Kelola MK**.
2. **Rekap Peminatan**
   - Buka halaman untuk melihat rekap suara survei MK pilihan dan proyeksi peminatan.
   - Gunakan filter prodi dan tombol unduh rekap CSV bila diperlukan.
   - Jelaskan data berasal dari 230 suara demo pada periode survei aktif.
3. **Kelola MK**
   - Buka halaman dan tunjukkan daftar MK prodi TSD beserta filter tipe, semester, SKS, dan status ketersediaan.
   - Pada kondisi demo saat ini, batas pengelolaan sudah lewat, sehingga muncul pesan:
     > Batas sudah lewat. Pengelolaan ketersediaan dan kuota MK dikunci; hubungi admin bila perlu perubahan.
   - Jika admin memperpanjang batas Kelola MK ke tanggal mendatang, PJ Prodi dapat membuka aksi kelola MK untuk mengubah ketersediaan dan kuota, lalu menyimpan.
4. **Tim Pengajar**
   - Tunjukkan kartu MK PJMK milik PJ Prodi (contoh: `PDB101`, `TSD107`, `MAS212`).
   - Keadaan terkunci karena batas PJMK sudah lewat juga berlaku di sini.
5. **Jadwal Fakultas**
   - Tampilkan papan jadwal hanya-baca dengan highlight satu warna untuk MK prodi TSD dan warna netral untuk prodi lain.

## 4. Skenario Demo Role Admin

Login: `admin@ftmm.unair.ac.id` / `AdminFTMM2026!`. Setelah login, admin diarahkan ke halaman **Periode Akademik**.

### 4.1 Periode Akademik

Halaman ini menggabungkan empat panel:

1. **Periode Akademik Aktif**
   - Tunjukkan periode aktif: tahun ajaran 2026/2027, semester Ganjil, status **Semester normal**.
   - Tunjukkan kontrol **Semester aktif** (`Ganjil` / `Genap`) dan tombol **Aktifkan masa pra-KRS**.
   - Jelaskan efek perubahan: mengganti semester aktif atau menyalakan pra-KRS membalik ketersediaan MK yang dibuka, menyinkronkan semester mahasiswa, dan membuat notifikasi global. Aksi memakai dialog konfirmasi.
   - Saat masa pra-KRS aktif, MK semester berikutnya dibuka dan MK semester aktif ditutup; tombol berubah menjadi **Nonaktifkan masa pra-KRS**.
2. **Deadline Preferensi Jadwal Dosen**
   - Tunjukkan input tanggal dan tombol simpan/bersihkan deadline.
   - Jelaskan: deadline hanya penanda; halaman preferensi dosen tetap dapat dibuka sepanjang semester dan terkunci hanya saat jadwal periode final.
3. **Batas Pengisian Survei MK Pilihan**
   - Tunjukkan daftar periode survei (termasuk periode aktif **Survei Mata Kuliah Pilihan Semester Genap 2026/2027**) serta input tanggal mulai dan batas pengisian.
   - Tunjukkan tombol **Simpan batas** dan **Buat periode survei**.
   - Jelaskan: batas pengisian tidak menutup survei. Survei tetap dibuka selama status periode `open`; admin dapat mengubah status menjadi `closed` untuk menghentikan survei.
4. **Batas Pengelolaan Kelola MK dan PJMK**
   - Tunjukkan input **Batas pengelolaan Kelola MK** dan **Batas pengisian PJMK**, lalu tombol simpan.
   - Jelaskan: batas mengunci perubahan non-admin setelah lewat, tetapi admin tetap dapat menyesuaikan. Nilai ini juga menjadi bagian gerbang kesiapan penjadwalan otomatis.

### 4.2 Manajemen MK

Buka **Manajemen MK** dari navigasi. Halaman memiliki empat tab:

1. **Katalog MK**
   - Tunjukkan katalog resmi mata kuliah dengan pencarian dan filter.
   - Jelaskan katalog publik berasal dari data kurikulum resmi; data demo tidak bocor ke katalog publik.
2. **Ketersediaan & Kuota**
   - Tunjukkan filter tipe (Wajib/Pilihan), semester (ganjil/genap), SKS, dan status (dibuka/ditutup).
   - Jika batas pengelolaan sudah lewat, tampilkan pesan bahwa admin tetap dapat mengubah ketersediaan dan kuota.
   - Buka satu MK, ubah kuota/ketersediaan, lalu simpan sebagai bukti bahwa admin memiliki override.
3. **Rekap Peminatan**
   - Tampilkan rekap suara MK pilihan, filter prodi, dan ekspor CSV.
   - Jelaskan angka berasal dari tabel suara survei, bukan data statis frontend.
4. **PJMK & Tim Pengajar**
   - Pilih periode akademik dan mata kuliah kurikulum.
   - Tunjukkan pemetaan PJMK dan tim pengajar, urutan pengajar, serta aksi tambah/ubah pemetaan.
   - Jelaskan: batas PJMK mengunci PJMK non-admin; admin tetap dapat menyesuaikan. Perubahan pemetaan menjadi acuan solver dan tampilan Tim Pengajar dosen.

### 4.3 Manajemen Dosen

1. Buka **Manajemen Dosen**.
2. Panel **Preferensi Jadwal Dosen** menampilkan kelengkapan preferensi dosen per periode akademik.
3. Gunakan pencarian **Cari dosen**, filter **Semua prodi**, dan filter status **Belum mengisi**.
4. Tunjukkan daftar 52 profil dosen dan status pengisian preferensi.
5. Jelaskan data akun dan identitas dosen dikelola di halaman **Manajemen Akun**; halaman ini fokus pada rekap preferensi.

### 4.4 Manajemen Ruangan

1. Buka **Manajemen Ruangan**.
2. Tunjukkan panel **Kelola Ruangan** dengan filter gedung, lantai, prodi, dan pencarian kode/nama ruangan.
3. Tunjukkan contoh data:
   - `GC-6.04`, `GC-7.02`, `GC-7.11a` dan ruang FTMM-Nexus lain di Gedung NANO lantai 6-8.
   - `LAB-TI` dan `LAB-TRKB` Gedung NANO lantai 1, `LAB-TE` Gedung NANO lantai G.
   - `10.RN` Gedung NANI lantai 10, kapasitas 60.
4. Tekan **Tambah ruangan** untuk membuka formulir: kode ruangan, gedung, lantai, kapasitas, program studi pemilik (boleh kosong untuk ruang bersama), dan checkbox **Ruangan aktif digunakan**. Tekan **Simpan ruangan**.
5. Jelaskan: ruang PDB lantai 3-5 tidak dikelola di halaman ini, melainkan di tab **Jadwal PDB** pada halaman **Jadwal Fakultas**. Ruang praktikum wajib berupa lab.

### 4.5 Manajemen Akun

1. Buka **Manajemen Akun**.
2. Gunakan **Cari akun** (nama, email, atau NIM/NIP) serta filter **Semua peran** dan **Semua status**.
3. Tunjukkan total akun: 1 admin, 52 dosen, 51 mahasiswa.
4. Tunjukkan aksi baris:
   - **Nonaktifkan** / **Aktifkan** akun.
   - **Reset sandi**.
   - **Anonimisasi** akun.
5. Jangan mendemokan anonimisasi pada akun admin atau akun demo utama karena bersifat destruktif. Jika perlu, gunakan akun uji dan jelaskan bahwa akun tidak dihapus permanen, melainkan dianonimkan.

### 4.6 Jadwal Fakultas (admin)

Buka **Jadwal Fakultas**. Header menampilkan **Jadwal Fakultas**, periode aktif, tombol **Muat ulang**, dan badge status. Tab yang tersedia untuk admin:

1. **Papan Jadwal**
2. **Penugasan Kelas**
3. **Jadwal PDB**

#### A. Kondisi saat ini: final dan sudah dirilis

- Tunjukkan badge status **final**, status kelima prodi final, dan tombol **Buka kunci jadwal**.
- Tunjukkan ringkasan kesiapan: preferences/course management deadline sudah lewat, jadwal PDB diketahui (39 entri), tidak ada blocker, dan `v_timetable_conflicts` berisi 0 bentrok.
- Jelaskan bahwa jadwal yang sudah final ditampilkan ke dosen dan mahasiswa dan KRS dibuka.
- Tunjukkan papan jadwal admin: indikator bentrok tersedia untuk admin, berbeda dari tampilan dosen biasa yang menyembunyikannya.

#### B. Mendemokan siklus unlock, generate, lalu validasi dan rilis

Lakukan langkah ini hanya jika ingin memperlihatkan alur lengkap penjadwalan. Setelah selesai, validasi lagi agar kondisi demo kembali final.

1. Tekan **Buka kunci jadwal**, isi **Alasan pembukaan kunci** yang wajib, lalu konfirmasi **Buka kunci**. Status berubah menjadi draf/belum final.
2. Tunjukkan tombol **Buat ulang jadwal** dan **Reset & generate ulang** (konfirmasi dengan mengetik `RESET`).
3. Jalankan generate/regenerate. Jelaskan aturan solver yang diterapkan:
   - kapasitas dan kepemilikan ruangan;
   - preferensi ruang prodi sendiri lalu ruang bersama;
   - tanpa bentrok ruang atau dosen;
   - MK wajib satu semester tidak bertumpuk, sedangkan kelas paralel MK yang sama boleh bersamaan;
   - MK praktikum wajib di lab;
   - preferensi dosen hanya preferensi lunak;
   - jadwal PDB menjadi blok terlarang.
4. Setelah generate selesai, periksa **Papan Jadwal** dan tab **Penugasan Kelas**.
5. Tekan **Validasi & rilis jadwal**. Jika ada blocker, teks `Validasi diblokir: ...` akan tampil; selesaikan blocker terlebih dahulu.
6. Setelah validasi berhasil, kelima prodi menjadi `final`, `krs_open = true`, dan jadwal kembali tampil ke dosen serta mahasiswa.

#### C. Penugasan Kelas

- Buka tab **Penugasan Kelas** untuk mendemokan pemetaan dosen/kelas.
- Pilih kelas, tambahkan dosen atau tim, atur pin bila diperlukan, lalu simpan assignment.
- Perubahan hanya relevan saat draf; bila jadwal sudah final, buka kunci terlebih dahulu.
- Jelaskan perubahan assignment memengaruhi deteksi konflik dosen dan hasil solver.

#### D. Jadwal PDB

- Buka tab **Jadwal PDB**, panel **Jadwal PDB Universitas & Saintek**.
- Tunjukkan 39 entri lintas semester tanpa periode dan tanpa deadline. Data ini sekali isi dan dapat diedit kapan saja.
- Tekan **Tambah baris** untuk melihat formulir: Mata kuliah PDB, Kelas, Hari, Mulai, Selesai, Ruang, dan dosen FTMM bila diampu dosen FTMM.
- Tekan **Simpan jadwal PDB**. Jika ada bentrok dengan jadwal prodi, panel menampilkan peringatan `N bentrok dengan jadwal prodi`; setelah disimpan, sistem menyesuaikan jadwal prodi yang bertabrakan dan menampilkan notice `Jadwal PDB tersimpan dan jadwal prodi yang bertabrakan telah disesuaikan otomatis.`
- Jelaskan: edit admin mempertahankan `entry_id`, sehingga mahasiswa yang sudah memilih entri PDB di Schedule Builder tetap terhubung ke jam/ruang terbaru. Jika entri dihapus, pilihan mahasiswa pada entri tersebut dibersihkan.
- Ruang PDB berada di lantai 3, 4, 5 dan terpisah dari master ruang prodi lantai 6-8 atau lab.

## 5. Alur Demo Terpadu (Satu Sesi Presentasi)

Urutan ringkas untuk demonstrasi menyeluruh:

1. **Admin: Periode Akademik** (3 menit)
   - Tunjukkan periode aktif Ganjil 2026/2027, tombol pra-KRS, dan keempat panel batas/deadline.
   - Jangan mengubah semester aktif kecuali memang ingin mendemokan perubahan global.
2. **Admin: Manajemen MK dan Manajemen Dosen** (4 menit)
   - Tunjukkan tab Katalog MK, Ketersediaan & Kuota, Rekap Peminatan, PJMK & Tim Pengajar.
   - Tunjukkan rekap preferensi dosen dan filter belum mengisi.
3. **Admin: Manajemen Ruangan dan Manajemen Akun** (3 menit)
   - Tunjukkan master ruang NANO/NANI/lab dan form tambah ruangan.
   - Tunjukkan pencarian/filter akun serta aksi nonaktifkan/reset sandi/anonymize.
4. **Admin: Jadwal Fakultas** (5 menit)
   - Tunjukkan Papan Jadwal final, 0 bentrok, 5 prodi final.
   - Tunjukkan tab Jadwal PDB berisi 39 entri.
   - Tunjukkan tombol Buka kunci jadwal dan Validasi & rilis jadwal. Jika waktu cukup, demokan unlock -> generate -> validasi -> final; jika tidak, cukup jelaskan tombol dan statusnya. Pastikan kondisi akhir kembali final.
5. **Dosen biasa: Dr. Aziz Fajar** (3 menit)
   - Dashboard -> Preferensi Jadwal (tunjukkan status terkunci karena final).
   - Tim Pengajar (tunjukkan banner batas PJMK dan kartu PJMK).
   - Jadwal Fakultas: MK prodi sendiri satu warna, prodi lain putih, tanpa legenda bentrok.
6. **PJ Prodi: Dr. Dwi Rantini** (2 menit)
   - Rekap Peminatan dan filter prodi.
   - Kelola MK: tunjukkan keadaan terkunci karena batas lewat; jelaskan admin tetap dapat mengubah.
   - Tim Pengajar dan Jadwal Fakultas.
7. **Mahasiswa: Mahasiswa TSD** (7-10 menit)
   - Dashboard kosong + pesan tautan Schedule Builder.
   - Survei MK Pilihan: isi suara, simpan.
   - Course Finder: cari MK, buka detail prasyarat, tambahkan ke Degree Planner.
   - Degree Planner: tampilkan rencana tersimpan dan validasi paritas/prasyarat.
   - Schedule Builder: tambahkan `TSD101` + `PDB101`, pilih kelas, tunjukkan pratinjau, klik **Aktifkan Jadwal**.
   - Kembali ke Dashboard: jadwal `TSD101` di `GC-6.04` dan `PDB101` di `Ruang Saintek 4.02` muncul.
   - Buka skenario duplikat untuk menunjukkan warning “Nonaktifkan skenario yang sedang aktif terlebih dahulu.”
   - Kembali ke skenario aktif dan klik **Nonaktifkan Jadwal** agar Dashboard kembali kosong.
   - Opsional: Compass AI, kirim pertanyaan rencana studi, tunjukkan kartu penerapan ke Degree Planner.

## 6. Reset Kondisi Demo

### 6.1 Mengembalikan Dashboard mahasiswa ke kosong

Gunakan salah satu cara berikut:

1. Login sebagai mahasiswa yang tadi dipakai.
2. Buka **Schedule Builder**.
3. Buka skenario yang aktif, lalu tekan **Nonaktifkan Jadwal**.
4. Kembali ke Dashboard dan pastikan muncul pesan:
   > Aktifkan jadwal di Schedule Builder untuk menampilkan jadwal.

Jika masih ada draf skenario lama di browser, tekan **Reset** atau **Hapus** pada skenario tersebut, atau hapus localStorage origin `http://localhost:8443` dengan prefiks `ftmm.scheduleBuilder.v2:`. Aktivasi server tetap dibersihkan oleh tombol **Nonaktifkan Jadwal**, bukan oleh penghapusan localStorage.

### 6.2 Mengembalikan jadwal ke kondisi final dan dirilis

Jika tadi admin mendemokan **Buka kunci jadwal** atau generate ulang:

1. Buka **Jadwal Fakultas**.
2. Periksa tidak ada blocker dan tidak ada bentrok yang perlu diperbaiki.
3. Tekan **Validasi & rilis jadwal**.
4. Pastikan badge status kembali **final**, kelima prodi final, dan `krs_open` aktif.

### 6.3 Catatan batas waktu dan penguncian

- Batas preferensi, Kelola MK, dan PJMK pada data lokal sudah lewat. Keadaan terkunci yang muncul di halaman dosen/PJ adalah perilaku yang memang didemokan.
- Untuk mendemokan pengisian preferensi atau Kelola MK, admin dapat memperbarui tanggal batas di halaman **Periode Akademik** ke tanggal mendatang. Untuk preferensi, jadwal juga harus tidak berstatus final.
- Setelah selesai, kembalikan tanggal atau status jadwal sesuai kebutuhan demo.

### 6.4 Troubleshooting cepat

| Gejala | Penyebab dan solusi |
| --- | --- |
| Login gagal berulang dengan pesan rate limit | Tunggu sekitar 60 detik sebelum mencoba lagi; hindari banyak percobaan password salah. |
| Frontend menampilkan data gagal dimuat | Pastikan backend berjalan (`pnpm dev:all`) dan port di `.backend-port` sesuai. Cek `/api/v1/health`. |
| Halaman jadwal dosen kosong | Pastikan admin sudah memvalidasi dan merilis jadwal; jadwal dosen hanya tampil setelah final. |
| Mahasiswa tidak melihat jadwal di Dashboard | Pastikan Schedule Builder sudah memilih kelas dan tombol **Aktifkan Jadwal** sudah ditekan. Dashboard tidak lagi memakai jadwal default dari seed. |
| Schedule Builder tidak menampilkan MK | Untuk mahasiswa, katalog yang dimuat adalah kurikulum yang ditetapkan baginya (`/api/v1/degree-plans/catalog?assigned=true`), bukan seluruh katalog Course Finder. |
| MK praktikum tidak punya ruangan | Solver mewajibkan lab; bila lab prodi tidak cukup, kelas dapat menjadi unassigned dengan alasan `no_lab_room`. Admin dapat memeriksa di panel unassigned sebelum finalisasi. |
| Compass AI tidak merespons streaming | Pastikan backend dan microservice chatbot aktif; UI dapat beralih ke fallback lokal. |
| Jadwal PDB berubah dan jadwal prodi terdampak | Simpan ulang dari tab Jadwal PDB; sistem menyesuaikan jadwal prodi draf yang bertabrakan lalu generate ulang sesuai alur. Buka kunci terlebih dahulu bila periode sudah final. |

## 7. Checklist Keberhasilan Demo

- [ ] Mahasiswa baru tanpa timetable aktif melihat pesan tautan Schedule Builder di Dashboard.
- [ ] Mahasiswa dapat menambahkan kelas prodi (`TSD101`) dan entri PDB (`PDB101`) di Schedule Builder, lalu mengaktifkannya.
- [ ] Tombol **Aktifkan Jadwal** berwarna putih, berubah saat hover, dan berubah menjadi **Nonaktifkan Jadwal** setelah aktif.
- [ ] Skenario lain tidak dapat diaktifkan selama ada satu skenario aktif dan menampilkan peringatan.
- [ ] Dashboard menampilkan jadwal prodi dan PDB setelah aktivasi, dan kembali kosong setelah dinonaktifkan.
- [ ] Dosen melihat highlight satu warna untuk MK prodi sendiri dan warna netral untuk prodi lain, tanpa legenda bentrok.
- [ ] PJ Prodi melihat Rekap Peminatan dan Kelola MK; dosen biasa tidak melihat menu tersebut.
- [ ] Admin dapat membuka Periode Akademik, Manajemen MK, Manajemen Dosen, Manajemen Ruangan, Manajemen Akun, dan Jadwal Fakultas.
- [ ] Admin melihat 39 entri PDB, status jadwal final 5 prodi, 0 bentrok, dan KRS terbuka.
- [ ] Alur unlock -> generate -> validasi dan rilis mengembalikan jadwal ke status final dan dapat diakses dosen serta mahasiswa.
