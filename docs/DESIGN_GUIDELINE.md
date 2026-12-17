# FTMM Compass — Design Guideline

Panduan visual resmi untuk seluruh website FTMM Compass. Dokumen ini adalah acuan tunggal
(*single source of truth*) untuk menyempurnakan dan menjaga konsistensi UI di semua halaman:
Login, Dashboard, Course Finder, Degree Planner, Compass AI, dan halaman admin.

- Implementasi token berada di `src/index.css` (`@theme` Tailwind v4 + `@layer utilities`).
- Dokumen ini ditranskripsikan dari implementasi aktual per Juli 2026. Bila ada perbedaan
  antara dokumen dan kode, kode yang berlaku — perbarui dokumen ini pada commit yang sama.

### Kewajiban memakai skill desain

Setiap pekerjaan yang menyentuh UI — halaman baru, komponen baru, restyle, maupun
perbaikan visual — **wajib memakai skill `design-taste-frontend`** (taste skill) dan
mematuhi alur serta house rules di dalamnya:

- Halaman/konsep baru: deal arah visual dengan `draw.mjs` (dengan `--keep palette,type`
  karena palette dan tipe di dokumen ini sudah ditetapkan), lalu bangun mengikuti sheet.
- Layar aplikasi: ikuti `references/app-screens.md` dari skill (draw mode `--app`,
  `inspect.mjs --app`) — chrome tenang, border tipis seperlunya, tanpa gradient/glow
  dekoratif di area kerja.
- Setiap hasil wajib melewati gate skill: `lint.mjs` dan `inspect.mjs` pada build
  produksi, screenshot di tiga lebar (1440/768/390), kritik visual, dan perbaikan
  (maksimal tiga putaran). Temuan yang memang merupakan ciri brand (gradient hero login,
  headline hero tiga baris, label lockup) dicatat sebagai pengecualian §11 dan di-waive
  lewat `--allow <rule>` pada inspector — bukan diabaikan diam-diam.
- Token di `src/index.css` tetap sumber kebenaran warna/font; skill mengatur keputusan
  komposisi dan kualitas, guideline ini mengatur nilai pastinya. Bila keduanya bertabrakan,
  brand guideline ini yang menang untuk nilai warna/font, dan skill yang menang untuk
  struktur, hierarki, dan kualitas eksekusi.
- Hasil setiap pekerjaan UI yang memakai skill wajib dilaporkan singkat: direction yang
  dipakai (beserta redraw dan alasannya), skor/temuan inspect terakhir, dan pengecualian
  yang masih tersisa.

---

## 1. Prinsip desain

Karakter visual yang ingin dicapai, berurutan dari yang paling menentukan:

1. **Fresh dan modern** — terang, lapang, dan ringan. Bukan tampilan formal-kaku khas
   aplikasi akademik lama.
2. **Cerah tetapi profesional** — corak cerah (cyan, biru terang, turquoise) selalu dipasangkan
   dengan struktur rapi: teks gelap terbaca, hierarki jelas, ruang lega.
3. **Bersih dan nyaman untuk penggunaan jangka panjang** — permukaan dominan putih dan abu
   sangat muda; warna kuat hanya untuk identitas, aksi utama, status, dan momen brand.
4. **Kontras baik** — setiap pasangan teks/latar memenuhi WCAG 2.2 AA (4,5:1 teks normal,
   3:1 teks besar/grafis). Teks putih hanya di atas biru yang cukup dalam; teks kecil tidak
   pernah diletakkan di atas cyan/teal terang.
5. **Konsisten** — komponen yang sama selalu terlihat sama. Warna baru hanya boleh masuk
   lewat token di `src/index.css`; tidak ada hex yang ditulis langsung di JSX/TSX.

Kata kunci visual: *bright blue-cyan, bright cyan & turquoise accents,
grain texture halus pada momen brand, tipografi Plus Jakarta Sans yang bersahabat.*

## 2. Warna

### 2.1 Palette inti

| Keluarga | Warna | Token utama | Peran |
| --- | --- | --- | --- |
| Primary Blue | Blue 800 `#245A91` | `--color-navy`, `--color-blue-800` | Teks di atas cyan muda, state aktif, teks display pendukung |
| | Blue 700 `#286CB0` | `--color-navy-light`, `--color-blue-700`, `--color-primary` | Link, focus ring, ikon interaktif, teks hover |
| | Blue 500 `#3B8FC8` | `--color-blue-500`, slot `--color-teal` | Aksen terang, ikon, indikator progres |
| | Blue 600 `#3365D4` | `--color-blue-600` | Teks dan tint lembut label cakupan program studi (§5.5) |
| | Sky 450 `#438FCA` | `--color-sky-450` | Stop tengah gradient brand |
| Accent Bright Cyan | Cyan 100 `#DDF1F9` | `--color-cyan-100`, `--color-blue-100`, `--color-teal-light` | Aksen terang: surface lembut, active navigation, badge informasi |
| | Cyan 200 `#A9E5EB` | `--color-cyan-200` | Stop lembut gradient soft |
| | Cyan 400 `#70C8E9` | `--color-cyan-400` | Dekorasi terang (tanpa teks kecil di atasnya) |
| | Cyan 500 `#55C3ED` | `--color-cyan-500` | Warna vivid untuk gradient & ilustrasi |
| Accent Teal & Turquoise | Teal 100 `#DDF7F2` | `--color-teal-100` | Background accent badge |
| | Teal 500 `#22B8A7` | `--color-teal-500` | Aksen turquoise vivid (ujung gradient) |
| | Teal 700 `#0F766E` | `--color-teal-700` | Teks accent badge di atas Teal 100 |
| Netral | White `#FFFFFF` | `--color-surface`, `--color-card` | Kartu, modal, input, navbar atas |
| | Gray 50 `#F6FAFC` | `--color-background`, `--color-warm-bg`, `--color-gray-50` | Background utama aplikasi |
| | Gray 100 `#EDF4F8` | `--color-gray-100`, `--color-accent` | Hover, header tabel, surface subtil |
| | Gray 200 `#DFE8EF` | `--color-border`, `--color-input`, `--color-gray-200` | Border dan divider |
| | Gray 500 `#647789` | `--color-muted`, `--color-gray-500` | Teks sekunder (4,62:1 di atas putih) |
| | Gray 600 `#526779` | `--color-gray-600` | Teks netral/semantik |
| | Gray 900 `#263746` | `--color-foreground`, `--color-navy-dark`, `--color-gray-900` | Teks utama dan heading |

Token historis tetap dipakai di banyak komponen dan nilainya sudah dipetakan ulang ke
palette ini: slot `--color-navy*` = keluarga Biru 700/800/Gray 900; slot `--color-gold*`
adalah alias historis yang tidak lagi ditetapkan sebagai warna aksen — jangan dipakai untuk aksen baru; slot `--color-teal*` = rentang Blue 500 → Cyan 100 → Blue 800,
`--color-orange` = teks warning `#854D0E`. Jangan memberi nilai di luar pemetaan ini.

### 2.2 Hierarki proporsi

Komposisi warna keseluruhan aplikasi mengikuti proporsi ini (dari Color Guideline):

| Warna | Proporsi | Pemakaian |
| --- | --- | --- |
| White | 45% | Kartu, modal, form, navbar atas, area konten |
| Cool Gray | 25% | Background utama, border, teks sekunder |
| Primary Blue | 15% | Tombol primer, link, active state, heading aksen |
| Bright Cyan | 10% | Aksen terang: gradient brand, highlight visual, grafik |
| Turquoise | 5% | Badge terpilih, aksen teal kecil, sentuhan akhir gradient |

Cyan tidak dipakai berlebihan dalam satu komponen yang sama.

### 2.3 Semantic tokens (shadcn/ui)

| Token | Nilai | Peran |
| --- | --- | --- |
| `--color-primary` | `#286CB0` | Tombol/aksi primer |
| `--color-primary-foreground` | `#FFFFFF` | Teks di atas primary |
| `--color-secondary` | `#DDF1F9` | Tombol sekunder / surface cyan muda |
| `--color-secondary-foreground` | `#245A91` | Teks di atas secondary |
| `--color-accent` | `#EDF4F8` | Hover state netral |
| `--color-accent-foreground` | `#245A91` | Teks hover aksen |
| `--color-card`, `--color-popover` | `#FFFFFF` | Permukaan kartu & popover |
| `--color-card-foreground`, `--color-popover-foreground` | `#263746` | Teks di kartu/popover |
| `--color-border`, `--color-input` | `#DFE8EF` | Border umum & input |
| `--color-ring` | `#286CB0` | Outline focus-visible global |
| `--color-scrollbar-thumb` | `#3365D4` | Thumb scrollbar global (§5.9) |
| `--color-scrollbar-thumb-hover` | `#2B54C8` | Thumb scrollbar saat hover (§5.9) |
| `--color-muted-foreground` | `#647789` | Teks muted |
| `--color-destructive` | `#DC2626` | Aksi destruktif |

### 2.4 Warna status

| Status | Background | Teks |
| --- | --- | --- |
| Success | `#DCFCE7` (`--color-success-bg`) | `#166534` (`--color-success`) |
| Warning | `#FEF3C7` (`--color-warning-bg`) | `#854D0E` (`--color-warning`) |
| Error | `#FEE2E2` (`--color-danger-bg`) | `#DC2626` (`--color-danger`) |
| Information | `#DDF1F9` (`--color-info-bg`) | `#245A91` |
| Neutral | `#EDF4F8` (`--color-neutral-bg`) | `#526779` |

Aturan: status selalu pasangan background lembut + teks gelapnya. Warna solid status hanya untuk ikon/angka besar.

### 2.5 Pemetaan komponen

| Komponen | Background | Teks/Ikon | Border |
| --- | --- | --- | --- |
| Background utama | `#F6FAFC` | `#263746` | — |
| Navbar atas | `#FFFFFF` | `#526779` | `#DFE8EF` (bawah) |
| Active navigation | `#EFF6FF` | `#245A91` | — |
| Tombol primer (aplikasi) | `.brand-gradient` (royal blue) | Putih | — |
| Tombol primer hover | brightness-105 pada gradasi yang sama | Putih | — |
| Tombol sekunder | `#DDF1F9` | `#245A91` | `#DDF1F9` |
| Accent badge (Terpilih) | `#0F766E` | Putih | — |
| Kartu | `#FFFFFF` | `#263746` | `#DFE8EF` |
| Input | `#FFFFFF` | `#263746` | `#DFE8EF` |
| Input fokus | `#FFFFFF` | `#263746` | `#286CB0` + ring biru |
| Header tabel | `#EDF4F8` | `#263746` | `#DFE8EF` |
| Baris tabel hover | `#F6FAFC` | `#263746` | — |
| Bubble pengguna Compass AI | `.brand-gradient` | Putih | — |
| Header Compass AI | `.brand-gradient` + grain | Putih | — |
| Avatar profil (header profil & Compass AI) | `.brand-gradient` | Putih | — |
| Kartu keranjang Schedule Builder | Pastel per item (`BUILDER_COLOR_PALETTE`) | Navy | Border pastel senada |
| Toggle/tab/filter aktif | `.brand-gradient` | Putih | Transparan |
| Diagram alur prasyarat | cyan-100 (prasyarat), solid blue-600 (aktif), blue-50 (lanjutan) | `#263746`, putih, `#263746` | `#3B8FC8` |

### 2.6 Sistem gradient

Gradient dipakai untuk area brand/hero, teks display, pil/tab/filter aktif, tombol
primer aplikasi, badge identitas, dan banner header halaman — **tidak** untuk tabel, form, atau input.

| Nama | Definisi | Pemakaian |
| --- | --- | --- |
| Signature Gradient (hero login) | `radial-gradient(circle at 0% 0%, #16CABB 0%, #38D5D5 20%, #74E3F5 36%, #419DEE 54%, #3972E4 70%, #2B54C8 82%, #2143B0 92%, #1B3796 100%)` | Panel hero login (`.hero-gradient`) |
| Brand Gradient (aksi & display) | `linear-gradient(to right, #3365D4 0%, #3972E4 45%, #2B54C8 100%)` | Teks display, pil/tab/filter aktif, tombol primer aplikasi, badge identitas, tombol submit login (`.brand-gradient`) |
| Primary Gradient (konsep) | `#286CB0 → #438FCA → #55C3ED` | Banner/header halaman bila diperlukan |
| Soft Gradient (konsep) | `#DDF1F9 → #A9E5EB → #DDF7F2` | Kartu informasi terang, permukaan dekoratif tanpa teks kecil |

Catatan distribusi: stop warna terang (teal/cyan) sengaja menyempit di pojok kiri atas
karena radial `circle at 0% 0%` menyebar ke diagonal; ujung biru tua menahan keterbacaan
teks putih di kanan bawah dan di belakang wordmark logo kanan atas.
Stop-stop di atas adalah **nilai terkunci**: zona teal/cyan terang harus tetap menempati
sekitar separuh tepi atas dan kiri panel hero. Mempersempit stop terang (atau menimpanya
dengan blob dekoratif yang terlalu pekat) mengubah identitas hero dan tidak boleh
dilakukan tanpa persetujuan produk.

### 2.7 Grain texture

Tekstur grain halus di atas gradient brand menambahkan kedalaman tanpa mengorbankan
keterbacaan. Spesifikasi implementasi (`.gradient-grain-overlay` di `src/index.css`):

- Sumber: SVG `feTurbulence` fractalNoise sebagai data URI, dibuat monochrome dengan
  `feColorMatrix type="saturate" values="0"`, baseFrequency `0.55`, numOctaves `3`.
- Tile 180×180px, blend `normal`, opacity **0,6** khusus hero (keputusan produk saat ini
  agar grain terbaca jelas pada zoom 100%; rentang awal guideline 12–18% untuk soft-light).
- Penempatan: overlay `absolute inset-0 z-[1] pointer-events-none` **di atas** gradient,
  **di bawah** konten teks. Hanya pada momen brand: panel hero login dan banner header
  Compass AI.
- Larangan: jangan pasang grain pada kartu biasa, tabel, form, atau input (target 0%).

### 2.8 Kontras yang disyaratkan

Pasangan acuan (dari Color Guideline §9, diukur terhadap putih/latar):

| Pasangan | Rasio | Syarat |
| --- | --- | --- |
| Putih di atas Blue 700 `#286CB0` | 5,42:1 | AA — teks normal |
| Putih di atas Blue 800 `#245A91` | 7,13:1 | AAA |
| `#263746` di atas Teal 500 `#22B8A7` | 4,94:1 | AA |
| Putih di atas Teal 700 `#0F766E` | 5,47:1 | AA |
| Blue 800 di atas Cyan 100 `#DDF1F9` | 6,12:1 | AA |
| `#526779` di atas putih | 5,87:1 | AA |
| `#647789` di atas putih | 4,62:1 | AA (batas bawah teks kecil) |

Aturan turunannya: teks putih hanya di atas Blue 700/800 atau Teal 700; jangan pernah teks
putih di atas Cyan 400/500.
Teks cyan terang tidak dipakai untuk teks kecil, terutama di atas putih.

### 2.9 Warna kategori prodi (pengecualian terdokumentasi)

Lima warna identitas prodi dipertahankan apa adanya demi pembeda kategori, di luar palette
utama: TSD `#a16207`, RN `#be123c`, TI `#2563eb`, TRKB `#7c3aed`, TE `#0f766e`
(token `--color-prodi-*`). Warna ini hanya untuk penanda prodi (badge, aksen kartu),
tidak untuk navigasi, tombol, atau teks umum.

## 3. Tipografi

### 3.1 Famili dan bobot

| Peran | Famili | Token | Bobot terpakai |
| --- | --- | --- | --- |
| Heading & display | Plus Jakarta Sans | `--font-heading` (`font-heading`) | Bold 700 untuk judul; Semibold 600 untuk sub-judul/angka |
| Body & UI | Plus Jakarta Sans | `--font-sans` (`font-sans`, default `body`) | Regular 400; Medium 500 label; Semibold 600 penekanan |
| Data/kode | JetBrains Mono | `--font-mono` (`font-mono`) | Regular/Medium hanya untuk NIM, kode MK, timestamp, nominal |

Satu famili (Plus Jakarta Sans) mengerjakan hampir semua teks. Mono hanya untuk data
yang memang tabular/kode — bukan untuk label dekoratif baru.

### 3.2 Skala ukuran

| Peran | Ukuran | Bobot | Catatan |
| --- | --- | --- | --- |
| Display hero | 56px (`xl:text-[3.5rem]`), 36px di bawah `xl` | Bold 700 | `leading-tight`, `text-balance` |
| Judul halaman (h1) | 30px desktop, 24px mobile | Bold 700 | Satu h1 per layar |
| Judul seksi (h2) | 20–24px | Bold 700 | — |
| Sub-judul kartu (h3) | 18px | Bold 700 | Angka statistik besar memakai ukuran ini ke atas |
| Body utama | 16px | Regular 400 | Leading longgar untuk paragraf panjang |
| Body UI | 14px | Regular/Medium | Tinggi tombol klik 36px (`min-h-9`/`h-9`) |
| Input & select | 14px | Regular/Medium | Tinggi minimum 44px (`min-h-11`) — field form tetap 44px |
| Caption/meta | 12px | Regular | Warna muted; jangan lebih kecil untuk teks bermakna |
| Micro-label data | 10–11px mono | Medium | Hanya NIM/kode/timestamp |

### 3.3 Aturan tipografi

- Heading maksimal dua baris pada lebar normal. Pengecualian yang disetujui: headline hero
  login (tiga baris seimbang dengan `text-balance`, ukuran 56px) atas permintaan produk.
- Judul memakai `tracking` normal; hindari letter-spacing lebar pada teks kecil.
- Teks isi memakai tinta penuh (`#263746`); abu hanya untuk meta/keterangan sekunder.
- Teks UI berbahasa Indonesia yang lugas; pemisah item memakai koma, bukan simbol `·`.
- Semua elemen `h1–h6` otomatis memakai Plus Jakarta Sans melalui base layer.

## 4. Layout, spacing, dan radius

 - **Frame:** margin konten aplikasi seragam dari shell mengikuti margin efektif halaman
  Schedule Builder — `p-8` mobile (32px), `md:px-12 md:py-10` desktop (48px sisi, 40px
  vertikal) — untuk semua halaman; halaman tidak menambah padding luar sendiri. Panel
  login memakai padding `p-12` (48px) sebagai pengecualian momen brand.
 - **Navbar atas:** bar permanen di atas halaman (tinggi 64px `h-16`), putih, border bawah
  Gray 200 — brand kiri (lockup FTMM COMPASS yang dapat diklik ke dashboard), menu navigasi
  tengah berupa pil, dan kanan berisi lonceng notifikasi, akun pengguna (klik ke profil),
  dan tombol keluar. Label periode akademik hanya tampil di halaman dashboard. Di layar
  kecil menu runtuh menjadi panel dropdown di bawah bar. Tidak ada sidebar atau show/hide.
- **R-grid:** radius token `--radius: 0.5rem` — `sm` (−4px), `md` (−2px), `lg` (basis),
  `xl` (+4px). Pola pemakaian aktual:
  - Tombol aksi primer (CTA): pil penuh (`rounded-full`), tinggi 36px.
  - Toggle/tab/segmented: radius dalam mengikuti kotak luar dikurangi padding wadah —
    tombol dalam wadah `rounded-xl` berpadding 4px memakai `rounded-lg`; tombol dalam
    wadah `rounded-lg` berpadding 2px memakai `rounded-md`. Bukan pil penuh.
  - Tombol pilihan section pada kartu: `rounded-lg`.
  - Tombol send Compass AI: `rounded-xl`, mengikuti radius kolom input chat.
  - Input, kartu, select: `rounded-xl`/`rounded-lg` sesuai konteks; badge/chip kecil
    `rounded-full`; avatar & titik status lingkaran penuh.
- **Elevasi:** permukaan dibedakan oleh *tone step* (putih di atas Gray 50, Gray 100 untuk
  hover), bukan bayangan. Bayangan hanya untuk elemen yang benar-benar melayang
  (modal, dropdown, popover). Hindari shadow pada kartu/tombol dalam keadaan diam.
- **Densitas:** aplikasi perkuliahan adalah alat kerja jangka panjang — padat tapi lega:
  tombol klik setinggi 36px (`min-h-9`/`h-9`, sama dengan tombol toggle) dengan lebar
  mengikuti konten; field form (input, select, textarea) tetap minimum 44px (`min-h-11`).
  Jarak antar grup lebih besar dari jarak dalam grup.

## 5. Komponen

### 5.1 Tombol

| Jenis | Background | Teks | Hover | Radius |
| --- | --- | --- | --- | --- |
| Primer aplikasi & login | `.brand-gradient` (royal blue) | Putih | `brightness-105` | `rounded-full` (pil) |
| Sekunder | `#DDF1F9` (`bg-secondary`) | `#245A91` | sedikit lebih pekat | `rounded-full` (pil) |
| Ghost/ikon | transparan | tinta terkini | `bg-accent` (Gray 100) | `rounded-full` (pil) |
| Toggle/tab/segmented aktif | `.brand-gradient` (royal blue) | Putih | `brightness-105` | Mengikuti kotak luar (§4) |

Semua tombol klik: tinggi 36px (`min-h-9`, atau `h-9` pada kontainer toggle), padding
horizontal ±16px (`px-4`) agar ukuran tombol ringkas — teks tidak berjarak jauh dari tepi.
Satu baris kontrol (toggle, dropdown, tombol aksi) selalu diseragamkan ke tinggi yang sama.
Field form bukan tombol: input/select/textarea tetap minimum 44px (§5.3).
Transisi bernama (bukan `transition-all` murni bila dapat dihindari), focus-visible ring 2px
biru dengan offset, keadaan `disabled:opacity-60/70` dan `cursor-not-allowed`
(lihat `ACTION_CLASS` pada `LoginPage.tsx`). Pengecualian: tombol Unduh Jadwal di
Schedule Builder lebih kecil dari standar tombol (`h-8`, teks xs), berlatar
putih (`bg-surface` + border), dan berubah `bg-secondary` saat hover —
permintaan produk, lihat §11. Tombol aksi toolbar panel (mis. `Reset`, `Hapus`,
`Salin` pada skenario Degree Planner) memakai permukaan putih `bg-surface` dengan
border `border-border` dan warna teks navy yang sama; hover netral memakai
`bg-accent`, sedangkan tombol `Hapus` berubah ke merah pudar
(`hover:bg-danger/10 hover:text-danger hover:border-danger/30`) dan tetap tidak
solid sampai dialog konfirmasi final. Tombol keluar di navbar hanya menampilkan
ikon `LogOut` tanpa teks `Keluar` (`min-h-9 min-w-11`, pil, hover merah pudar).

### 5.2 Tautan dan teks aksi

 - Di halaman aplikasi: teks Blue 700/800, hover tidak berubah warna menjadi aksen lain.
  Focus-visible ring biru.
- Di area login dan display halaman aplikasi: tautan, judul, dan angka statistik besar
  memakai gradasi brand sebagai teks (`.brand-gradient` + `bg-clip-text text-transparent`)
  agar menyatu dengan hero; hover `brightness-110`. Teks gradasi dipakai untuk judul
  halaman (`AppHeader`), judul kartu/panel/modal, judul seksi Schedule Builder, dan angka
  statistik besar — sedangkan nama mata kuliah, label, dan isi tetap foreground, caption
  tetap muted (hierarki teks halaman login). Teks di atas permukaan berwarna (header
  Compass AI, badge, banner) tetap memakai warna kontrasnya (putih) dan tidak digradasi.
- Teks aksi yang bisa diklik selalu berupa `<button>` atau `<a>` asli — bukan `<span>` klik.

### 5.3 Form dan input

- Input: putih, border `#DFE8EF`, radius `rounded-xl`, tinggi minimum 44px, placeholder
  warna muted. Label selalu terlihat di atas field (bukan placeholder sebagai label).
- Fokus: border Blue 700 + ring biru lembut (`focus:ring-blue-700/40`), outline global
  `focus-visible` 2px pada token `--color-ring`.
- Pesan error memakai teks warning/error per status (§2.4) dengan peran `role="alert"`;
  jangan menyampaikan error lewat warna saja — sertakan teks.
- Panel demo/dev di halaman login memakai kartu `rounded-2xl` berlatar `bg-blue-50/60` dengan header `Akun demo`, badge `Mode dev`, combobox `Dosen`, grid 3 kolom akun mahasiswa (`TSD`, `TRKB`, `RN`, `TI`, `TE`, `Budi`), dan baris akun `Admin`; tombol akun memakai permukaan putih berborder `border-blue-100` dengan tinggi minimum 40px dan state disabled yang jelas.

### 5.4 Kartu dan panel

- Latar putih di atas background Gray 50, border Gray 200, radius `rounded-xl`.
- Judul kartu 18px bold tinta Gray 900; isi 14px; meta 12px muted.
- Kartu status sukses memakai pasangan success-bg/success; penekanan terpilih memakai
  accent badge turquoise solid (Teal 700, teks putih) — bukan hijau emerald Tailwind mentah.
 - Tanpa garis aksen dekoratif di bawah judul kartu; aksen hanya untuk badge status dan
   penanda kecil. Hindari kartu bertumpuk berbingkai ganda.
- Varian kartu mata kuliah yang dipakai aktual:
  - **Kartu katalog, pilihan kelas, dan Schedule Builder (putih):**
    permukaan putih dengan border Gray 200; kode MK mono navy bold, nama MK
    semibold foreground, label tipe memakai `StatusLabel` netral (`Wajib`/`Pilihan`),
    label status `Dibuka`/`Ditutup` memakai `StatusLabel` success/neutral di kanan
    atas, dan footer meta terpisah border tipis berisi `Semester X` serta `X SKS`.
  - **Kartu Degree Planner (pastel):** kartu mata kuliah di kolom semester dan
    Bank Matkul Pilihan memakai 3 warna lama dari semester 1, 3, dan 6
    (`bg-teal-100`, `bg-sky-100`, `bg-blue-50`) yang diulang bergiliran tiap
    tiga semester mulai semester 1; Bank Matkul Pilihan mengikuti warna
    semester kurikulum mata kuliah. Kartu di kolom semester memakai handle
    drag, tombol hapus silang yang selalu terlihat dan menghapus MK dari plan
    berdasarkan kode/ID, serta label `Lulus` success untuk MK yang sudah
    lulus.
  - **Kartu Course Finder:** mengikuti pola kartu Kelola MK — kode mono navy bold,
    nama semibold foreground, pill status Dibuka/Ditutup di kanan atas, pill
    tipe netral lembut (`StatusLabel` neutral) disertai label cakupan (§5.5),
    footer terbagi `Semester X` dan `X SKS`; tidak menampilkan paritas dan terkunci.
  - **Kartu keranjang Schedule Builder (pastel):** tiap item berwarna pastel bergilir dari
    `BUILDER_COLOR_PALETTE` (`src/features/schedule-builder/builder.ts`) tanpa
    lingkaran/dot warna; blok mata kuliah pada grid jadwal mingguan memakai warna
    pastel yang sama per mata kuliah agar mudah dilacak antar panel. Label kartu
    katalog dan kartu keranjang sama-sama memakai `BUILDER_LABEL_CLASS`
    (`min-h-5 px-2 py-0.5 text-[10px]`); nama MK berubah warna saat hover tanpa
    underline; pilihan kelas kosong bertuliskan `Belum ada kelas`.

### 5.5 Badge dan chip

- Bentuk: pil kecil radius penuh (`rounded-full`), Plus Jakarta Sans
  (`font-sans`), teks kapital, bold (`uppercase`, `tracking-wide`). Semua
  label di seluruh website mengikuti gaya penulisan ini, termasuk label
  nama kelas/kode section pada papan jadwal (`SD-A1`, lewat komponen
  `SectionLabel` di `src/shared/ui/`). Teks label 10–12px bold, kecuali
  label section di kartu jadwal padat yang memakai ukuran lebih kecil
  (8–10px) dengan bentuk dan tipografi yang sama.
- Pemetaan: Terpilih/Qualified → **solid Teal 700 dengan teks putih** (state pilihan pengguna,
  paling menonjol di antara label status); Tersedia → success lembut (success-bg/success);
  Peringatan/Borderline → warning; Informasi → info-bg/Blue 800; Netral → neutral-bg.
  Terpilih dan Tersedia wajib dibedakan tegas: yang pertama pejal teal gelap, yang kedua
  hijau sukses lembut — jangan keduanya hijau lembut yang mirip.
- Label cakupan mata kuliah pada kartu Course Finder memakai penulisan, bentuk,
  dan tanpa border yang sama dengan pill tipe (`StatusLabel`): PDB Universitas
  memakai info lembut (varian `info`: bg info-bg, teks navy), PDB Saintek memakai
  teal lembut (varian `teal`: bg teal-100, teks teal-700), dan label program studi
  memakai tint biru 600 yang lembut dengan teks biru 600. Warna label program
  studi adalah biru solid yang dilembutkan menjadi teks di atas tint senada;
  warna identitas prodi (§2.9) tidak dipakai untuk label cakupan.
- Diagram alur prasyarat pada detail mata kuliah memakai keluarga biru-cyan
  palette tanpa warna teal/hijau: node prasyarat cyan-100 berborder blue-500
  dengan kode navy, node aktif solid blue-600 berteks putih, dan node lanjutan
  blue-50 berborder blue-500; panah antar-node memakai blue-500.
- Warna prodi hanya untuk chip identitas prodi (§2.9). Pill status Survei Mata
Kuliah Pilihan memakai kapital penuh; `Belum Diisi` memakai pasangan error
lembut (`danger-bg`/`danger`) dan `Sudah Diisi` pasangan success lembut. Pada
kartu mata kuliah, `Dibuka` memakai success lembut dan `Ditutup` neutral
abu-abu. Label status MK di seluruh website memakai pasangan kata
Dibuka/Ditutup, bukan Aktif/Nonaktif.

### 5.6 Navbar atas

| State | Style |
| --- | --- |
| Default | Teks foreground semibold; hover bg Gray 100 + teks Blue 800 |
| Aktif | Pil penuh bg Blue 50, teks Blue 800 (`aria-current="page"`) |
| Profil aktif | sama dengan aktif; avatar inisial memakai gradasi brand dengan teks putih |

Item menu desktop berupa teks pil tanpa ikon; panel mobile memakai ikon Lucide outline
20px. Item tidak aktif tidak memakai background berwarna — warna hanya untuk state aktif
dan hover.

### 5.7 Tabel

Header Gray 100 teks Gray 900, border Gray 200, baris hover Gray 50. Angka rata kanan
dengan tabular figures bila tersedia. Warna status sel memakai pasangan §2.4.

### 5.8 Modal, dropdown, popover

Permukaan putih di atas scrim; shadow hanya di sini (elemen melayang). Radius mengikuti
token; tombol tutup mengikuti standar tombol 36px (§5.1) dengan `aria-label`. Header
dialog konfirmasi (`ConfirmDialog` — judul dan teks body, mis. Konfirmasi Keluar dan
Buang Perubahan) rata tengah; tombol aksi di bawahnya tetap dua kolom.

### 5.9 Scrollbar global

Satu definisi global di `src/index.css` (`@layer base`), berlaku universal untuk seluruh
website. Pseudo-element `::-webkit-scrollbar*` tidak di-scope ke komponen mana pun,
sehingga semua scroller memakai style yang sama: viewport halaman (termasuk login),
area konten shell, daftar di dalam modal, panel, dan strip horizontal. Jangan membuat
override scrollbar per komponen; ubah style scrollbar hanya lewat token dan rule global
ini, lalu perbarui bagian ini pada commit yang sama.

| Aspek | Spesifikasi |
| --- | --- |
| Lebar (vertikal & horizontal) | 10px (`::-webkit-scrollbar { width: 10px; height: 10px; }`) |
| Thumb | Solid `--color-scrollbar-thumb` `#3365D4`, pil membulat penuh (`border-radius: 999px`) |
| Thumb hover | `--color-scrollbar-thumb-hover` `#2B54C8` |
| Track & corner | Transparan (latar halaman terlihat) |
| Tombol panah/segitiga | Mati untuk semua varian `::-webkit-scrollbar-button` (`display: none !important`, ukuran 0, transparan). Segitiga di ujung scrollbar adalah defect — jangan aktifkan kembali. |

Firefox tidak mendukung `::-webkit-scrollbar*`; untuk itu dipakai
`scrollbar-width: thin` dan `scrollbar-color: <thumb> transparent`, **wajib** di balik
`@supports not selector(::-webkit-scrollbar)`. Properti standar tanpa gate ini tidak
boleh diterapkan global: Chrome/Edge versi baru lalu memakai jalur rendering scrollbar
standar yang menggambar tombol panah saat hover dan mengabaikan
`::-webkit-scrollbar-button`. Scroller kustom (mis. Radix ScrollArea) tidak dipakai di
aplikasi; bila kelak diperkenalkan, thumb-nya wajib memakai token yang sama.

Pengecualian disetujui: strip chip filter di `CourseFilterBar`
(`md:scrollbar-none`) — scrollbar horizontalnya disembunyikan agar baris chip bersih;
area tetap dapat digeser. Pengecualian kedua: halaman login menambahkan kelas
`login-scrollbar-hidden` pada elemen `html` selama komponen login terpasang sehingga
scrollbar viewport tersembunyi dan tampilan penuh tanpa garis di tepi kanan
(`scrollbar-width: none` dan `::-webkit-scrollbar { display: none }`). Di luar dua
pengecualian ini tidak ada scroller dengan style sendiri.

### 5.10 Tabel jadwal

Partisi tabel jadwal mengikuti jam kuliah FTMM 50 menit (12 slot, 07.00-18.20;
slot 6 berakhir 12.20 dan slot 7 mulai 13.00 setelah jeda makan siang).
`TimetableGrid` dan `BoardGrid` memakai rel Pukul dengan baris slot seragam dan
sel rel terpusat seperti tabel BoardGrid (label mulai slot diletakkan di dalam
slot, tidak menabrak garis). Header kolom rel memakai gaya yang sama dengan
header kolom hari (font-heading semibold foreground, rata tengah, padding dan
ukuran teks mengikuti header hari pada mode compact/non-compact). Dashboard
memakai rel dua kolom `Jam ke | Pukul` selebar 216px (180px compact) dengan
kolom Jam ke 64px (48px compact). Schedule Builder memakai
`showSlotNumber={false}`: kolom `Jam ke` dihapus dan rel `Pukul`
dipersempit menjadi 64px (56px compact) dengan rentang waktu dua baris
(`07.00-` lalu `07.50`), tinggi baris 56px, padding vertikal `py-1.5`, dan
jarak antar-baris `gap-1` sehingga teks tidak berdesakan; lebar yang
dibebaskan masuk ke kolom hari yang `flex-1`.
Papan jadwal di dashboard dan Schedule Builder memakai
`internalScroll={false}`: tinggi papan mengikuti konten penuh dan yang bergeser
hanya scrollbar halaman, bukan scrollbar internal papan. Header tabel jadwal
hanya `sticky top-0` saat `internalScroll` aktif; pada papan dengan scroll
halaman, header ikut ter-scroll bersama konten.

### 5.11 Halaman Survei Mata Kuliah Pilihan

- Header mengikuti pola Preferensi Jadwal (judul besar di kiri, deskripsi di
  bawahnya, tombol pill `Kembali` di kanan atas yang kembali ke halaman
  sebelumnya lewat riwayat navigasi), dilanjutkan kotak notice periode dan
  deadline pengisian dari periode polling aktif.
- Isi halaman satu kartu pertanyaan putih `rounded-xl`: multicheck MK Pilihan
  berpeluang dibuka pada semester target (paritas periode, prodi mahasiswa
  atau cakupan fakultas/universitas, MK aktif) dengan baris `Other:` plus
  input teks. Nama MK pada tiap baris adalah tombol yang membuka halaman
  detail mata kuliah; tombol back pada detail kembali ke halaman survei.
- Batas centang multicheck adalah `max_votes_per_student` dari periode
  polling aktif yang diatur PJ/admin (seed demo 5). Vote tidak memiliki
  konsep prioritas. Counter `X dari N dipilih` tampil sebagai status.
  Checkbox memakai pola `h-4 w-4 accent-blue-700`; field form tetap
  minimum 44px.
- Satu tombol primer `Simpan` di bawah halaman menyimpan sekaligus daftar
  pilihan (vote) dan teks Other lewat
  `PUT /api/v1/polling/my-survey-texts`, lalu halaman kembali ke dashboard.
  Perubahan belum tersimpan dijaga
  `useDiscardGuard` dengan dialog `Buang perubahan?` pada tombol kembali.
  Blok survei pada dashboard menampilkan ringkasan nama MK terpilih.

### 5.12 Degree Planner dan Schedule Builder

- Degree Planner hanya menampilkan papan rencana studi; tab `Jadwal Aktif` dan
  toggle `Roadmap Studi`/`Jadwal Aktif` sudah dihapus. Panel skenario putih
  memuat judul `Skenario Rencana Studi` setara header detail mata kuliah
  (`text-base md:text-xl` gradasi brand), dropdown skenario tinggi 36px
  (`h-9`), tombol ikon pensil untuk ganti nama draft di sebelah dropdown,
  keterangan waktu simpan berukuran 12px yang berwarna `danger` dengan ikon
  `AlertTriangle` bila ada semester yang jumlah SKS-nya melebihi batas, dan
  tombol aksi putih seragam
  (`Reset`, `Hapus`, `Salin Skenario`, `Skenario Baru`) dengan hover hapus
  merah pudar. Tidak ada paragraf aturan rencana di bawah header.
- Kartu mata kuliah di kolom semester menampilkan label `StatusLabel` netral
  untuk tipe (`Wajib`/`Pilihan`) dan jumlah SKS berdampingan di kiri, label
  `Lulus` success bila sudah lulus; total SKS kolom memakai `StatusLabel`
  netral dan berubah `danger` (merah) bila melebihi batas SKS. Kolom semester
  tidak menampilkan label ganjil/genap; kolom kosong hanya menampilkan tombol
  `Tambah Mata Kuliah`. Di atas papan tersedia keterangan `Jumlah SKS
  Direncanakan` dan `Jumlah SKS Lulus` berdampingan berukuran `text-base`
  dengan `StatusLabel` `X/Y SKS` (`Y` = batas minimal lulus prodi: 144 untuk
  TSD, RN, TE dan 145 untuk TI, TRKB) yang memakai varian `success` (hijau)
  saat `X >= Y`, varian `info` sebelum memenuhi syarat, serta tombol `Tambah
  Semester` hingga maksimal 14 semester; tombol `Validasi Rencana Studi`
  sudah dihapus.
- Draft baru dan draft default pertama otomatis diisi MK `Wajib` program studi
  mahasiswa pada semester kurikulumnya (satu jenis agama dipilih otomatis dan
  dapat diganti/dihapus pengguna). Tombol `Reset` membuka dialog konfirmasi
  `Reset skenario rencana?` lalu mengembalikan draft aktif ke susunan awal
  tersebut, mengikuti pola reset Schedule Builder. MK `Wajib` dapat dipindah
  dan dihapus; perpindahan mengikuti paritas semester (ganjil ke ganjil, genap
  ke genap) dan tidak boleh lebih awal dari semester kurikulum MK tersebut.
  Total SKS kolom semester ditampilkan sebagai `StatusLabel` `X/Y SKS` dengan
  `Y` = batas SKS dari IPS mahasiswa (`SKS_CAP_BY_IPS`; IPS ≥ 3.00 = 24,
  2.50–2.99 = 21, 2.00–2.49 = 18, < 2.00 = 15 SKS). Peringatan pindah semester
  yang tidak valid mengikuti posisi kursor sebagai tooltip melayang agar tetap
  terbaca saat papan digulir. Penyimpanan rencana tidak ditolak oleh validasi
  SKS/prasyarat: seluruh perubahan tetap disimpan ke server walaupun rencana
  belum valid, dan banner `Gagal menyimpan rencana` hanya untuk kegagalan
  teknis.
- Popup tambah mata kuliah memakai header tanpa badge ganjil/genap dan tanpa
  paragraf aturan; beban ditulis `Beban SKS semester X:` dengan
  `StatusLabel` `X/Y SKS Direncanakan` (`Y` = batas SKS dari IPS) yang
  menghitung MK direncanakan dan MK sudah lulus di semester tersebut dan
  berubah `danger` bila `X` melebihi `Y`. Picker
  menampilkan MK dengan paritas semester yang sama dan semester kurikulum
  ≤ semester target. Searchbar memakai placeholder
  `Cari kode atau nama mata kuliah`, diikuti toggle tipe MK dan toggle SKS
  (Semua SKS, 2 SKS, 3 SKS, 4 SKS, >4 SKS) tanpa angka jumlah MK. Ukuran modal
  dikunci (`h-[85vh] max-h-[680px]`), daftar bergulir di dalam badan modal.
  Kartu hasil menampilkan kode MK sebagai teks mono dan nama MK sebagai tombol
  yang membuka detail di Course Finder (tombol kembali `Kembali ke Degree
  Planner` memulihkan popup pada semester yang sama), label tipe dan SKS
  ber-`StatusLabel`, tanpa label semester/prodi; tombol `Tambah` memakai pil
  `brand-gradient`. Saat menambah MK yang prasyaratnya belum ditempatkan di
  semester sebelumnya, modal menampilkan peringatan berisi nama mata kuliah
  prasyarat tanpa memblokir penambahan; footer `Tekan Esc...`/`Selesai` sudah
  dihapus.
- Semua tombol kembali universal (detail mata kuliah, Survei, Preferensi
  Jadwal) memakai riwayat navigasi sehingga kembali ke halaman persis yang
  sebelumnya dibuka, bukan tujuan statis.
- Popup detail MK pada papan rencana (klik kartu) memakai header judul
  bergradasi brand dan label `StatusLabel` untuk tipe, SKS, dan status, lalu
  keterangan `Ditempatkan di semester X` tanpa ganjil/genap; tanpa label prodi,
  fakultas, kartu KPI, deskripsi silabus, ikon subbagian, hitungan prasyarat,
  tombol `Hapus`/`Tutup` footer, atau teks kunci kurikulum. Field `Nilai akhir`
  memakai select `appearance-none` tanpa panah bawah. Tombol footer hanya
  `Detail mata kuliah` (`brand-gradient`); header tetap memiliki tombol tutup
  ikon `X`. `Batalkan status lulus` mengembalikan MK ke semester asalnya di
  papan rencana, bukan menghapusnya. Validasi prasyarat menampilkan teks syarat
  sekali saja dalam Plus Jakarta Sans bold merah untuk status belum terpenuhi,
  diikuti keterangan sesuai kasus (`Prasyarat belum terpenuhi.`,
  `Prasyarat sudah terpenuhi.`, atau `Syarat administratif perlu dipenuhi.`);
  prasyarat mata kuliah dianggap terpenuhi bila sudah berstatus lulus
  (termasuk dari semester yang sama/lebih akhir) atau ditempatkan di semester
  sebelumnya, dan syarat SKS dihitung dari total SKS mata kuliah berstatus
  lulus (atau SKS MK Pilihan untuk syarat `MK Pilihan`). Teks `* Perhatian...`
  dihapus. Tombol `Tandai selesai` dan select nilai dinonaktifkan bila semester
  MK melebihi semester mahasiswa saat ini atau ada MK semester sebelumnya yang
  belum lulus, disertai alasan yang terlihat. Kembali dari halaman detail mata
  kuliah membuka kembali popup detail MK yang sebelumnya aktif.
- Schedule Builder memakai header skenario yang sama dengan Degree Planner
  berjudul `Skenario Rencana Jadwal Kuliah` (draft lokal per perangkat, ganti
  nama draft, keterangan tersimpan, `Reset`, `Hapus`, `Salin Skenario`,
  `Skenario Baru`). Katalog tidak menampilkan filter Program Studi; memakai
  dropdown filter semester `Semua Semester`/`Semester 1`–`Semester 8` dan
  pagination dua tombol ikon panah dengan `aria-label`. Searchbar (`Cari mata
  kuliah`) dan filter dropdown memakai `h-8` dan `text-xs` sehingga tingginya
  sama dengan tombol `Tambah ke Jadwal`. Kartu katalog dan kartu `MK Dipilih`
  menampilkan label `StatusLabel` tipe, semester, dan SKS dalam satu baris
  (serta status `Dibuka`/`Ditutup`), tanpa baris meta terpisah; label semester
  disingkat `SEM 1`, `SEM 2`, dst. Ukuran label di kedua kartu disamakan
  memakai `BUILDER_LABEL_CLASS` yang lebih kecil (`text-[10px]`, `min-h-5`),
  kartu `MK Dipilih` tidak memakai lingkaran warna, dan nama mata kuliah
  berubah warna saat hover tanpa underline. Di kartu katalog, kode dan status
  berada di baris atas, sedangkan nama MK berada di baris bawah selebar penuh
  kartu (sejajar tepi kanan status/tombol). Grid desktop memakai
  `xl:grid-cols-[224px_minmax(0,1fr)_256px]` dan
  `lg:grid-cols-[224px_minmax(0,1fr)]`: hanya panel kiri yang dikecilkan,
  panel katalog tetap `256px`, kolom `Pukul` tidak berubah, dan tambahan ruang
  masuk ke kolom hari pada pratinjau jadwal. Nama mata kuliah pada kedua kartu
  adalah tombol yang membuka detail di Course Finder dengan tombol kembali
  `Kembali ke Schedule Builder`. Pilihan kelas kosong bertuliskan
  `Belum ada kelas` tanpa em dash. Kartu `MK Dipilih` menempatkan checkbox,
  kode MK, dan tombol hapus dalam satu baris sejajar, lalu nama MK di baris
  berikutnya selebar kartu; dropdown pilih kelas memakai tinggi `h-8` dan
  teks `text-xs` yang sama dengan tombol katalog. Tombol
  `Tambah ke Jadwal`/`Sudah Dipilih` memakai `h-8`, `text-xs`, dan
  `whitespace-nowrap` agar tetap satu baris. Paritas semester ditegakkan:
  MK semester ganjil dan genap tetap bisa masuk `MK Dipilih`, tetapi checkbox
  MK paritas berlawanan dinonaktifkan dengan warning penjelasan dan item
  ditambahkan dalam keadaan tidak dicentang selama paritas lawan masih aktif;
  `normalizeParityEnabled` merapikan data lama yang memiliki dua paritas
  aktif. Header panel kiri berjudul `MK Dipilih` dengan `StatusLabel` total
  SKS; tombol daftar berlabel `Sudah Dipilih`. Draft lokal Schedule Builder
  memakai nama default `Jadwal Semester 1`, `Jadwal Semester 2`, dst.; draft
  server Degree Planner memakai `Rencana Studi 1`, `Rencana Studi 2`, dst.
  Warning paritas semester tampil merah solid lembut tanpa ikon
  (`bg-danger-bg` `text-danger`) dengan teks `Mata kuliah ini tidak dibuka
  bersamaan dengan mata kuliah yang sudah dipilih.` Katalog juga menegakkan
  aturan satu jenis agama: setelah satu MK agama masuk `MK Dipilih`, tombol MK
  agama lain berubah menjadi disabled abu-abu bertuliskan `Agama Lain`.
  Dialog tambah/ganti nama skenario memakai modal yang seragam dengan batas 25
  karakter, counter karakter, dan konfirmasi `Buang perubahan?` saat menutup
  rename yang belum disimpan; tidak ada paragraf deskripsi di bawah judul,
  tombol `Batal` berubah merah saat hover, dan label tombol memakai sentence
  case (`Tambah skenario`, `Simpan nama`). Seluruh tombol popup di aplikasi
  memakai sentence case dan tombol pembatalan popup berubah merah saat hover.
  Aksi tambah, salin, reset, ganti nama, dan hapus menampilkan toast teks
  tanpa ikon berlatar solid `bg-navy` dengan teks putih selama beberapa detik;
  penghapusan skenario aktif memilih skenario terbaru/terakhir dibuat. Tombol `Unduh Jadwal`
  menghasilkan PDF papan jadwal mingguan (hari sebagai kolom, jam sebagai baris,
  kotak MK berwarna, jalur bentrok berdampingan). Degree Planner menyediakan
  tombol `Unduh Rencana Studi` di kiri `Tambah Semester` yang menghasilkan PDF
  tabel per semester.

### 5.13 Panel notifikasi

- Panel dropdown notifikasi memakai permukaan putih tanpa judul header
  `Notifikasi Akademik` dan tanpa footer keterangan kalender. Bila ada
  notifikasi belum dibaca, baris atas hanya memuat badge jumlah belum dibaca
  (`bg-info-bg` teks navy) dan aksi teks `Tandai terbaca` biru 700.
- Baris notifikasi tidak memakai ikon jenis notifikasi. Seluruh baris adalah
  `<button>` penuh; judul memakai foreground semibold untuk item belum dibaca
  dan foreground medium untuk yang sudah dibaca, latar belum dibaca
  `bg-info-bg/50`, timestamp mono 11px gray-600, dan pesan 12px gray-600
  (lebih gelap dari muted untuk kontras). Ikon lonceng hanya ada pada tombol
  pemicu di navbar.

### 5.14 Halaman Profil Pengguna

- Header profil satu kartu putih polos tanpa blob dekoratif: avatar bulat
  ber-`brand-gradient` teks putih dengan inisial dari helper `getInitials`
  (sama dengan inisial navbar), nama bergradasi brand, lalu baris info seragam
  `text-xs` muted (warna dan ketebalan sama): `NIM`/`NIP` tanpa titik dua,
  email, dan `Bidang Minat & Karir: ...` (atau ajakan melengkapi lewat
  `Edit Profil`). Bidang Minat & Karir hanya tampil untuk mahasiswa. Hanya
  tombol `Edit Profil` berupa pil putih dengan border, `rounded-full`, hover
  `bg-accent`, tanpa ikon; tombol `Sinkronkan`, label peran/verifikasi, dan
  titik status berdenyut tidak ditampilkan. Navbar profilen menampilkan nama
  dan NIM/NIP (`academic_identifier`) untuk semua peran.
- Konten profil hanya memuat dua kartu penuh di bawah header: `Identitas
  Akademik FTMM` dan `Ganti Kata Sandi` (layout satu kolom, tanpa akses cepat,
  keamanan & sesi, kontak & minat, atau pusat dukungan). Semua header section
  tanpa ikon; isi identitas memakai label `text-sm` dan nilai `text-base`
  dengan kartu `bg-background`, keterangan Tahun Ajaran pada semester aktif,
  tanpa label `Kurikulum Resmi UNAIR`, dan teks beban studi memakai ukuran
  `text-sm`/`text-xs` tanpa ikon. Form ganti kata sandi memakai judul yang sama
  besar, tombol submit pil `brand-gradient` berteks `text-xs`, dan teks input
  serta placeholder berukuran `text-sm`. Keterangan kurikulum ditulis singkat
  `Kurikulum 2021`/`Kurikulum 2025` tanpa awalan, dan blok `Tugas Pokok
  Pembimbingan Akademik` pada profil dosen sudah dihapus.
- Modal `Edit Profil` memakai header judul bergradasi tanpa ikon pensil,
  tombol tutup bulat 36px, field telepon dan (khusus mahasiswa) `Bidang Minat &
  Karir` berborder `border-border` warna `bg-surface` tinggi 44px tanpa ikon di
  dalam kolom, tanpa field bio. Footer memakai dua tombol pil: `Batal` putih
  berborder yang berubah merah lembut saat hover (seperti tombol keluar) dan
  `Simpan Perubahan` `brand-gradient`. Input minat disimpan sebagai array
  `career_interests` dan langsung tampil pada header profil.

### 5.15 Rekap Hasil Survei dan Kelola MK

- Halaman rekap memakai judul `Rekap Hasil Survei Mata Kuliah Pilihan` dengan
  label periode bergaya `StatusLabel` info, tanpa paragraf monitoring; tombol
  `Unduh CSV` berupa pil putih berborder dengan hover `bg-accent`. Ketiga KPI
  memakai angka gradasi brand dengan satuan muted: `X Mahasiswa`,
  `X Mata Kuliah Pilihan` (label `Mata Kuliah Pilihan Qualified (≥ 15 Peminat)`),
  dan `X Kelas` (label `Total Proyeksi Kelas Mata Kuliah Pilihan`). Kolom Semester, SKS,
  dan Total Peminat dapat diurutkan.
- Halaman Kelola MK tidak menampilkan header halaman/keterangan prodi/jumlah
  MK. Searchbar penuh berada di kartu putih bersama baris filter tanpa divider:
  segmented `Semua Tipe`/`Wajib`/`Pilihan` (aktif gradasi brand, radius mengikuti
  wadah), dropdown `Semua Semester`, `Semua SKS`, dan `Semua Status Kelas`
  tanpa panah bawah (`appearance-none`, hanya teks status filter), dengan
  hitungan `X dari Y mata kuliah` di kanan.
- Modal kelola MK: header menampilkan kode MK, nama MK, dan label
  `StatusLabel` netral `Semester X` serta `X SKS` (tanpa label
  Dibuka/Ditutup dan tanpa keterangan prodi). Section Kuota Mahasiswa tanpa
  paragraf penjelasan; input Jumlah kelas, Kapasitas per kelas, dan Total kuota
  memakai tampilan angka `font-mono text-sm font-semibold text-navy` dalam box
  tinggi 44px. Section Tim Pengajar tanpa ikon/deskripsi; baris pengajar hanya
  nama tanpa keterangan akun, tombol hapus ikon tempat sampah bulat sesuai
  tombol hapus lain, dan form tambah hanya kolom `Nama Pengajar` dengan
  placeholder `Nama lengkap pengajar` serta tombol `Tambah Pengajar` putih
  selebar penuh. Section Status Ketersediaan MK tanpa paragraf instruksi
  (kecuali alasan terkunci), dan tombol `Simpan` memakai pil `brand-gradient`.
- Error API dan notifikasi yang tampil ke pengguna memakai istilah
  `survei mata kuliah pilihan`, bukan `polling peminatan MK pilihan`.

### 5.16 Halaman PJMK

- Halaman PJMK hanya untuk dosen yang ditugaskan sebagai PJMK pada periode aktif
  dan tidak menampilkan header `PJMK`. Isinya grid kartu MK yang dipertanggung-
  jawabkan (gaya kartu sama dengan Kelola MK, tanpa label `Dibuka`/`Ditutup`).
- Klik kartu membuka modal `max-w-4xl` berisi daftar kelas (kode section dan
  jadwal), tim pengajar (label `PJMK` pada PJMK), lalu tabel `Pertemuan` (M1–M16),
  `Materi` (input teks; M8 terkunci `UTS`, M16 terkunci `UAS`), dan `Pengajar`
  (dropdown nama pengajar MK; M8/M16 tampil `-`). Bila MK punya lebih dari satu
  kelas, tabel diulang per kelas dan kelas setelah yang pertama memiliki tombol
  `Salin dari Kelas <kode kelas pertama>`.
- Tombol `Simpan` (`brand-gradient`) menyimpan seluruh rencana pertemuan lewat
  `PUT /api/v1/scheduling/my-pjmk/{curriculum_course_id}/meetings` lalu langsung
  menutup popup; perubahan belum tersimpan dijaga dialog `Buang perubahan?`.
  Data dibaca lewat `GET /api/v1/scheduling/my-pjmk/{curriculum_course_id}` dan
  disimpan pada tabel `class_meeting_plans`.

### 5.17 Dashboard dan Compass AI

- Dashboard memakai judul `Jadwal Perkuliahan` untuk jadwal kuliah mahasiswa dan
  label `Deadline Pengisian`. KPI semester hanya menampilkan angka semester dan
  `Tahun Ajaran 20XX/20XX` dari periode akademik aktif tanpa satuan `Genap
  20XX/20XX` di samping angka semester dan tanpa label `Status: Mahasiswa
  Aktif`.
  Di bawah jadwal tampil section `Jelajahi FTMM Compass`
  berisi kartu halaman sesuai peran (mahasiswa, dosen, admin) yang dapat diklik
  untuk berpindah halaman; setiap kartu menampilkan ikon Lucide outline, nama
  halaman, dan satu kalimat fungsi halaman.
- Compass AI hanya menampilkan bubble `Memproses pertanyaan Anda...` selama
  permintaan berjalan dan belum ada isi balasan asisten; begitu bubble balasan
  mulai terbentuk, indikator proses disembunyikan agar tidak ada dua bubble.

## 6. Ikon dan logo

### 6.1 Ikon UI

Lucide outline sebagai set ikon tunggal, ukuran 16–20px, tanpa ikon isi (filled) kecuali
status yang memang memakai glyph filled kecil. Warna ikon mengikuti teks di sekitarnya;
ikon interaktif memakai Blue 700/800 pada state aktif.

### 6.2 Ikon kompas (logo site)

- Aset: `src/assets/branding/logo-ftmm-compass.png` (PNG putih transparan, 184×256) —
  logo kompas resmi FTMM Compass, dipakai di semua lockup wordmark "FTMM COMPASS".
- Konteks gelap/gradient: dipakai langsung sebagai `<img>` (PUTIH) — lockup hero login.
 - Konteks terang (navbar): warnai ulang persis token dengan CSS mask
  (background gradasi brand yang sama dengan wordmark, kelas `brand-gradient` + `mask-image` aset yang sama) tanpa lingkaran
  atau background tambahan — glyph langsung di atas permukaan navbar (putih), bukan filter warna.
 - Ukuran lockup hero: ikon tinggi 32px (`h-8 w-auto`, mengikuti aspek asli glyph 184:256
  agar tidak ada ruang mati di dalam box), jarak ke teks 12px (`gap-3`); glyph navbar
  mask setinggi 28px (`h-7`) dengan aspect-ratio aset yang sama.
- Lockup teks hero: "FTMM COMPASS" Plus Jakarta Sans Bold 20px di atas "ACADEMIC ADVISOR"
  12px uppercase mono — subtitle selalu tepat di bawah judul, rata kiri sejajar.

### 6.3 Logo gabungan UNAIR–FTMM

- Aset: `src/assets/branding/logo-unair-ftmm-hero.png` (1000×265).
- Hero login: tanpa bingkai/background apa pun, tinggi 48px (`h-12`), di kanan atas sejajar
  baris brand. Wordmark putihnya mengandalkan zona biru yang cukup gelap pada gradient.
 - Navbar tidak menampilkan logo UNAIR/FTMM — hanya lockup FTMM COMPASS (glyph mask +
  wordmark); wordmark navbar memakai teks gradasi brand (`brand-gradient` + `bg-clip-text`
  + `text-transparent`), sama seperti judul form login. Logo UNAIR–FTMM hanya di hero login.
- Jangan menimpa palet logo dengan filter warna; logo resmi selalu ditampilkan apa adanya.

## 7. Dekorasi dan imagery

 - Dekorasi hero login yang diizinkan: gradient brand + grain (§2.7), blob blur berwarna
  lembut di sudut, dan pola titik radial opacity ±4% — semuanya hanya di panel hero.
- Konten visual lain memakai tangkapan nyata produk (screenshot UI asli) atau ikon Lucide;
  jangan membuat dashboard palsu dari bar abu-abu, jangan memakai emoji sebagai ikon UI.
- Tidak ada glassmorphism (backdrop-blur panel kaca), glow, atau blob gradasi dekoratif
  di luar hero.

## 8. Interaksi dan aksesibilitas

- Tinggi tombol klik 36px (`min-h-9`/`h-9`); lebar mengikuti konten. Field form (input,
  select, textarea) minimal 44px. Kontrol ikon-saja tetap diberi `aria-label` dan area
  klik yang masuk akal.
- Focus terlihat jelas: outline 2px token `--color-ring` pada `:focus-visible` untuk semua
  elemen interaktif; jangan mematikan outline tanpa pengganti setara.
- Kontras teks mengikuti §2.8; teks di atas gradient dinilai pada stop warnanya masing-masing.
- Transisi memakai properti bernama (warna/opacity/transform) dengan durasi singkat;
  hormati `prefers-reduced-motion` dengan menghilangkan perpindahan, bukan konten.
- Semua kontrol ikon-saja mempunyai `aria-label`; perubahan state tidak hanya disampaikan
  lewat warna.

## 9. Do & Don't

**Lakukan**

- Mulai dari token: ubah warna di `@theme`/`@layer utilities`, bukan di file komponen.
 - Pertahankan proporsi 45/25/15/10/5: putih & abu mendominasi, biru untuk aksi,
  teal & cyan terang sebagai aksen kecil dan momen brand.
 - Pakai gradient untuk hero/banner, teks display, pil/tab/filter aktif, dan tombol
  primer; selalu solid untuk tabel dan form.
- Uji setiap perubahan warna pada teks kecil terhadap kontras AA sebelum dipakai.

**Hindari**

 - Mengembalikan navbar atas atau panel konten ke biru/navy gelap pekat.
- Menulis hex warna langsung di JSX/TSX (di luar definisi token/utilitas di `index.css`).
 - Teks putih di atas Cyan 400/500; teks cyan terang untuk teks kecil.
- Bayangan pada kartu/tombol diam, gradient pada input/tabel, grain pada area kerja.
- Warna kategori prodi untuk keperluan selain identitas prodi.

## 10. Peta implementasi

| Kebutuhan | Lokasi |
| --- | --- |
| Token warna & font | `src/index.css` — blok `@theme` |
| Scrollbar global | `src/index.css` — `@layer base` (`::-webkit-scrollbar*`, §5.9) |
| Utility gradient brand & grain | `src/index.css` — `@layer utilities` (`.hero-gradient`, `.brand-gradient`, `.gradient-grain-overlay`) |
| Hero login & form | `src/features/auth/LoginPage.tsx` |
| Logo & lockup brand | `src/shared/ui/BrandLogo.tsx`, aset di `src/assets/branding/` |
 | Navbar & navigasi | `src/app/components/AppNavbar.tsx` |
| Komponen UI primitif | `src/shared/ui/` |
| Utility kelas `cn()` | `src/shared/utils.ts` |

Alur menambah warna baru: tambahkan sebagai token di `@theme` dengan nama skala/semantik
yang jelas, pakai token tersebut di komponen, lalu dokumentasikan di file ini pada commit
yang sama. Nama slot historis (`navy`, `gold`, `teal`) dipertahankan sebagai alias nilai
palette baru — jangan menambah makna baru pada slot lama.

## 11. Pengecualian yang disetujui

- Headline hero login tiga baris (56px, `text-balance`) — atas permintaan produk; headline
  lain tetap maksimal dua baris.
 - Gradient pada teks display, pil/tab/filter aktif, tombol primer aplikasi, dan header
  Compass AI (`.brand-gradient`/`.hero-gradient`) adalah pola aktif saat ini.
- Grain hero pada opacity 0,6 blend normal — melebihi rentang awal guideline
  (12–18% soft-light) atas keputusan produk agar tekstur terbaca pada zoom 100%.
- Label mono uppercase kecil hanya pada lockup brand hero dan data tabular (NIM/kode).
- Warna kategori prodi (§2.9) dipertahankan sebagai pengecualian identitas.
- Tinggi tombol klik 36px (di bawah standar sentuh 44px) adalah keputusan produk saat ini
  untuk densitas desktop; field form tetap 44px.
- Tombol Unduh Jadwal (Schedule Builder) lebih kecil dari standar tombol
  (`h-8`, teks xs), putih dengan hover `bg-secondary` — pengecualian dari tombol
  primer gradasi brand atas permintaan produk.

---

 *Terakhir diselaraskan dengan implementasi di `src/index.css`, `LoginPage.tsx`,
 `AppNavbar.tsx`, `BrandLogo.tsx`, `ScheduleBuilderPage.tsx`, `ClassSelectorPanel.tsx`,
 `ChatbotPage.tsx`, `ProfileHeader.tsx`, `PjmkPage.tsx`, `DegreePlannerPage.tsx`, dan
 `PollingPanel.tsx`. Perubahan guideline berikutnya wajib disertai penyesuaian
 token/komponen pada commit yang sama.*
