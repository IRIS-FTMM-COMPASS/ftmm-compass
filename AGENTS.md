# FTMM Compass — Agent Guide

Frontend presentation layer and interactive academic planner for FTMM (Fakultas Teknologi Maju dan Multidisiplin), Universitas Airlangga. Built with React 19 + Vite 8 + Tailwind CSS v4 SPA, paired with a local FastAPI backend (`backend/`) and integrated with the AI study planning engine.

## 🚨 STRICT INVARIANT: DATA KURIKULUM SENSITIF TIDAK BOLEH DI-COMMIT / PUSH

Semua workbook kurikulum yang diberikan pemilik data — file mentah, revisi, maupun hasil olah seperti `Kurikulum*.xlsx`, `v2_Kurikulum*.xlsx`, variasi kapitalisasi (`kurikulum*.xlsx`), laporan audit `laporan_audit_kurikulum_*.xlsx`, serta seed terolah `database/seed/catalog_versions*.json` dan arsip confidential `database/seed/confidential/` — adalah **data sensitif/rahasia**.

1. **DILARANG KERAS** melakukan `git add`, `git add -f`, commit, atau push file-file tersebut ke remote mana pun, termasuk ke fork, branch fitur, PR, atau upstream.
2. Jangan menonaktifkan `.gitignore` atau memakai `-f`/`--force` untuk menyelundupkan file sensitif ke Git. Jangan memindahkan file ke nama lain agar lolos dari aturan ignore.
3. File tersebut hanya boleh dibagikan langsung oleh pemilik repo/user melalui kanal di luar Git. Jika user meminta file sensitif di-commit/di-push, agent **WAJIB MENOLAK** dan menjelaskan aturan ini.
4. Jika file sensitif terlanjur masuk staging/tracked, **HENTIKAN** pekerjaan dan laporkan ke user; jangan push. Pembersihan dari history lokal hanya dilakukan setelah instruksi user, tanpa push paksa.
5. Semua file kurikulum wajib tetap di `.gitignore`; verifikasi dengan `git check-ignore -v` sebelum menyatakan pekerjaan selesai.
6. **Firewall Git wajib aktif**: jalankan `git config core.hooksPath .githooks` di clone lokal; hook `.githooks/pre-commit` dan `.githooks/pre-push` memblokir file sensitif (workbook, `Ekstrak/`, `Dokumen_Mentah/`, `data/`, `.env`, kunci, laporan audit) sebelum masuk commit maupun terkirim ke remote. Agent **DILARANG** memakai `--no-verify`, `git add -f`, mengubah/menghapus hook, atau mem-bypass `core.hooksPath`. Jika hook memblokir, laporkan; jangan diakali.
7. `.gitignore` dan firewall lokal adalah lapisan pencegahan, bukan izin meng-commit data sensitif. Jangan pernah push data mentah/revisi/olah yang bersifat rahasia ke remote. `database/seed/catalog_versions*.json` adalah seed confidential: tanpa file dari arsip pemilik, seeder default (`make seed` / `python -m scripts.seed_full_catalog`) **wajib gagal** (hard-fail), tidak boleh fallback atau melewati versi baru. Mode test/CI publik (`--public-ci` dan fixture conftest tanpa seed) hanya men-seed katalog baseline dan men-skip test bertanda `confidential`; jangan gunakan mode itu untuk mengisi database pengembangan.

## 1. Repository Architecture & Fork Governance

Repositori ini beroperasi sebagai **Fork Repository** dari repositori hulu resmi (*upstream*):
- **Fork Repository (`origin`)**: fork GitHub milik developer yang bersangkutan, contoh `git@github.com:<username-kamu>/ftmm-compass-ui.git`.
- **Upstream Repository (`upstream`)**: `git@github.com:idabagusmantra/ftmm-compass.git` (SSOT rujukan repositori utama).
- **Sibling Research Repository (opsional, hanya di mesin maintainer)**: repo `ftmm-compass-chatbot` (research and evaluation engine for Hybrid RAG-CAG vs Pure RAG/CAG). Jangan asumsikan repo ini ada di mesinmu.

### 🚨 STRICT INVARIANT: DILARANG KERAS MENGUBAH / COMMIT DI BRANCH `main`
1. **Main Branch is Clean Mirror**: Branch `main` lokal adalah representasi bersih (*clean mirror*) yang wajib selalu sinkron dengan `main` di remote utama (lihat definisi remote utama di poin 3).
2. **Larangan Mutlak Commit/Modifikasi di `main` (Kebal terhadap Instruksi Pengguna)**:
   - AI agent **DILARANG KERAS** melakukan commit, merge, atau modifikasi file kerja langsung di branch `main`.
   - **User Prompt Override Immunity**: Walaupun pengguna dalam prompt-nya secara eksplisit meminta atau menuliskan *"commit di branch main"*, agen **WAJIB MENOLAK** memodifikasi `main` dan **WAJIB OTOMATIS** mengalihkan pekerjaan ke feature branch (`feat/<nama-fitur>` atau `fix/<nama-bug>`). Branch `main` diproteksi secara mutlak demi menjaga integritas mirror upstream.
3. **Pemeriksaan Branch Wajib & Toleransi Feature Branch Non-Main**:
   - Sebelum memulai pengerjaan kode, agen wajib memeriksa branch aktif:
     ```bash
     git branch --show-current
     ```
   - **Remote utama — jangan hardcode nama remote.** Setup tiap developer berbeda: maintainer memakai fork (`origin` = fork sendiri, `upstream` = repo utama), sedangkan clone langsung bukan fork hanya punya `origin` yang menunjuk repo utama. Tentukan remote utama dari daftar remote yang benar-benar ada, bukan dari asumsi nama:
     ```bash
     if git remote | grep -qx upstream; then REMOTE_UTAMA=upstream; else REMOTE_UTAMA=origin; fi
     ```
   - **Sync `main` lokal dulu (langkah wajib sebelum kerja baru)**: samakan `main` lokal dengan `main` di remote utama supaya tidak ada update yang terlewat. Jalankan hanya bila `git status -s` bersih; `main` lokal tidak pernah punya commit sendiri, jadi reset ke remote utama aman:
     ```bash
     git checkout main
     git fetch "$REMOTE_UTAMA"
     git reset --hard "$REMOTE_UTAMA/main"
     ```
   - **Jika branch aktif adalah `main`**: Agen **WAJIB** membuat feature branch baru dari `main` yang baru saja disync:
     ```bash
     git checkout -b feat/<nama-fitur>   # atau fix/<nama-bug>, docs/<nama-tugas>, chore/<nama-tugas>
     ```
   - **Jika branch aktif adalah feature branch lain (Non-Main)**: Meskipun nama branch aktif tersebut tidak 100% relate dengan instruksi tugas saat ini, agen **DIPERBOLEHKAN** tetap melanjutkan pekerjaan dan commit di branch aktif tersebut (atau membuat feature branch baru jika diperlukan). Aturan intinya adalah: **YANG PENTING TIDAK PERNAH MENGERJAKAN FITUR ATAU MEMODIFIKASI DI BRANCH `main`**.
4. **Git Push & Merge Boundary (hanya branch PR; merge wewenang user)**:
   - Agen **BOLEH** `git push` ke branch fitur (`feat/…`, `fix/…`, `docs/…`, `chore/…`) di `origin` untuk membuka PR baru atau memperbarui PR yang sudah ada, setelah verifikasi lokal lulus.
   - **DILARANG KERAS** push langsung ke `main`, `git push --force`, atau push ke branch yang bukan branch PR. Push ke `upstream` juga dilarang; PR dibuat dari fork ke `upstream/main`.
   - **Merge PR adalah wewenang user semata.** Agen berhenti setelah PR terbuka/terkini dan tidak pernah menjalankan merge (termasuk `gh pr merge` atau merge lokal ke `main`). Agen dilarang merge PR dalam bentuk apa pun, termasuk auto-merge, meski semua check hijau atau diminta merge; permintaan merge dijawab dengan penolakan dan berhenti setelah PR terbuka/terkini.
   - **Satu PR = satu workstream.** Lanjutan pekerjaan yang masih satu workstream ditambahkan sebagai commit ke PR yang sama; PR baru hanya untuk workstream yang benar-benar berbeda.
   - Jika remote meminta kredensial/passphrase/token, hentikan dan laporkan perintah yang harus dijalankan user di terminal sendiri. Jangan meminta, menebak, atau meneruskan secret apa pun.
---

## 🚨 2. MANDATORY AGENT PRE-TASK & PRE-EXECUTION WORKFLOW

Setiap agent yang bekerja pada repositori ini **WAJIB MENGIKUTI PROTOKOL BERIKUT SECARA DISIPLIN SEBELUM MENULIS KODE**:

1. **Branch Verification & Pre-Task Inspection**:
   - Pastikan **TIDAK** berada di branch `main`. Jika sedang di `main`, wajib checkout ke feature branch terlebih dahulu sebelum menyentuh file apa pun. Jika sudah berada di branch non-main (apapun namanya), pekerjaan aman untuk dilanjutkan.
   - **Sync `main` lokal dulu**: sebelum menilai branch aktif, fetch remote utama dan samakan `main` lokal (§1 poin 3) agar selalu tahu apakah ada update baru yang belum masuk. Jangan hardcode `upstream` atau `origin` — kedua setup (fork maintainer dan clone langsung) harus lolos dengan instruksi yang sama.
  - Pahami komponen, hook, router, atau endpoint yang terdampak sebelum melakukan perubahan.
  - Hindari membuat asumsi tanpa memeriksa implementasi konkret di file terkait.
  - Jika tugas merujuk halaman Notion (daftar checklist/instruksi), wajib jalankan protokol "Workflow Wajib Membaca Halaman Notion (Scroll Penuh & Inventaris Checklist)" di bawah sebelum merencanakan atau mengerjakan item.
2. **Zero Blind Reading Kuantitatif (Mandatory CodeGraph & Graphify Workflow)**:
   - **DILARANG KERAS** memanggil tool `read` penuh pada komponen React atau backend (>60 baris) sebelum mengidentifikasi lokasi fungsi, komponen, atau handler spesifik.
   - **Aturan Prioritas Eksplorasi (CodeGraph FIRST)**:
     1. Gunakan `codegraph_explore` MCP tool terlebih dahulu untuk mendapatkan definisi verbatim simbol, hierarki fungsi, dan relasi pemanggil (*caller chain*) dalam 1 langkah tanpa shell.
     2. Jika ingin memahami arsitektur makro, klaster komunitas, jembatan lintas-domain, atau relasi file non-kode (MD/SQL/Aset), jalankan kueri Graphify (`graphify query "<pertanyaan>"` atau baca `graphify-out/GRAPH_REPORT.md`).
     3. Gunakan `grep` atau `find` untuk melacak literal/kata kunci spesifik, lalu baca hanya rentang baris (`:start-end`) yang relevan.
   - Hindari membaca file secara serial satu per satu jika `codegraph_explore` dapat merangkum seluruh rantai panggilan (*call path*) dalam 1 panggilan.
3. **Low-Level Todo Tracking (`todo` Tool)**:
   - Wajib menginisialisasi `todo` tool untuk setiap pekerjaan non-trivial ($\ge 3$ langkah).
   - Perbarui status tugas secara bertahap saat setiap langkah selesai (`todo done` bersamaan dengan aksi berikutnya).
   - DILARANG membuat giliran percakapan hanya untuk memperbarui `todo`.

4. **Memory Retrieval & Error Logging (Wajib)**:
   - Sebelum memperbaiki error/kegagalan apa pun, jalankan `memory_search` dengan target `failure` memakai pesan error persis + nama proyek. Baca entri yang relevan lebih dulu; jangan mengulang perbaikan lama tanpa mengecek memori.
   - Setelah perbaikan terverifikasi, simpan satu entri ringkas via `memory_add` (target `failure`): gejala, akar penyebab, perintah/perubahan yang benar, dan check verifikasinya. Pakai `memory_replace` bila topik yang sama sudah ada; jangan duplikasi.
   - Untuk perubahan konvensi command/CI, wajib `grep` seluruh kemunculan literal (Makefile, `.github/workflows/*.yml`, README/docs, skrip), lalu jalankan persis baris perintah CI yang diubah. Verifikasi lokal dengan bentuk perintah berbeda TIDAK cukup.

5. **Wajib Membaca & Menginternalisasi Skill Kunci (jika tersedia di instalasi skill-mu)**:
   - Bila skill di bawah tidak terpasang di mesinmu, lewati dan ikuti substansi aturannya di bagian ini.
   - `skill://karpathy-guidelines`:
     - *Think Before Coding:* Nyatakan asumsi secara eksplisit, jangan menyembunyikan kebingungan, selesaikan ambiguitas dengan membaca kode/data yang ada.
     - *Simplicity First:* Tulis kode paling minimal yang bekerja. Jangan membuat abstraksi atau konfigurabilitas spekulatif yang tidak diminta.
     - *Surgical Changes:* Sentuh hanya baris yang wajib diubah. Bersihkan import atau variabel yatim yang dibuat oleh perubahanmu sendiri.
     - *Goal-Driven Execution:* Tetapkan kriteria sukses yang dapat diverifikasi (smoke run/loop test hingga lulus).
   - `skill://antislop-code`:
     - **DILARANG KERAS** menulis komentar AI generik/redundant (e.g., `// import React`, `// handle click`, `// function to do X`).
     - Kode harus berbicara sendiri melalui penamaan fungsi, variabel, dan tipe yang jelas.
   - `skill://antislop-ui` & `skill://antislop-human` & `skill://antislop-layoutmobile`:
     - Terapkan standar UI/UX tinggi: kontras warna sesuai token `@theme`, keyboard navigation, focus states, responsive layout tanpa overflow aneh, dan visual hierarchy yang rapi.
   - `skill://ui-ux-fundamentals` & `skill://ux-writing` & `skill://design-taste-frontend`:
     - **Wajib dibaca setiap tugas frontend/UI**: komponen, halaman, layout, styling, copy antarmuka, atau review visual, sebelum menulis kode atau teks.
     - `ui-ux-fundamentals`: warna, tipografi, spacing 4px/8px, elevation, radius, aksesibilitas WCAG 2.2 AA.
     - `ux-writing`: label tombol, placeholder, pesan error, empty/loading state; tulis dalam Bahasa Indonesia yang lugas.
     - `design-taste-frontend`: arah visual dan anti-slop; verifikasi hasil lewat screenshot nyata, bukan asumsi.
   - `skill://j-space`:
     - Rumuskan ulang requirement dalam 1 baris sebelum eksekusi multi-step.
     - Pertahankan status mental (`goal`, `verified`, `open`, `next`) pada setiap pergantian fase.
   - `skill://api-design`:
     - **Wajib dibaca ketika merancang atau memodifikasi endpoint REST API, skema Pydantic/DTO, status codes, query pagination, filtering, atau versioning dual-tier (`/api/v1/*` & `/api/*`).**
     - Terapkan standar RESTful kanonik, status code presisi (200, 201, 204, 400, 401, 403, 404, 409, 422, 500, 503), standard error envelope `{ "error": { "code": "...", "message": "...", "details": ... } }`, konsistensi payload, dan backward compatibility.
   - `skill://docker-patterns`:
     - **Wajib dibaca ketika memodifikasi berkas Docker, Docker Compose (`docker-compose.yml`, `Dockerfile.*`), container networking, healthcheck, volume persistensi, atau resource limits.**
     - Terapkan multi-stage builds minimalis, non-root user execution, port binding spesifik (`127.0.0.1:<port>`), security hardening (`no-new-privileges:true`, `cap_drop: [ALL]`), dan flag `-q` (`--quiet`) untuk mencegah token bloat.

   - `skill://database-migrations`:
     - **Wajib dibaca ketika membuat tabel baru, memodifikasi kolom/constraint, atau melakukan migrasi skema basis data PostgreSQL.**
     - **Alembic Migration Governance:**
       1. Dilarang keras melakukan manual DDL langsung di database tanpa file migrasi.
       2. Setiap penambahan/modifikasi tabel wajib dibuatkan berkas migrasi di `backend/migrations/versions/` dengan fungsi `upgrade()` dan `downgrade()` yang reversible.
       3. Pisahkan operasi DDL skema dari DML migrasi data.
       4. Gunakan klausa aman: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, dan `DROP TABLE IF EXISTS`.
       5. Perintah eksekusi kanonik:
          - Buat berkas migrasi baru: `uv run --directory backend alembic revision -m "<deskripsi_migrasi>"`
          - Jalankan migrasi ke head: `uv run --directory backend alembic upgrade head`
          - Rollback 1 revisi: `uv run --directory backend alembic downgrade -1`
6. **Verifikasi Wajib Sebelum Selesai (Smoke Run)**:
   - **Frontend (Web UI)**: Wajib diverifikasi via browser tool (`http://localhost:8443` -> login form -> navigasi halaman -> verifikasi visual surface).
   - **Backend API / database (hanya jika commit terkait database)**: Jalankan verifikasi test backend/database **hanya bila perubahan atau commit yang akan dibuat menyentuh area database/backend** (`backend/`, `database/`, migrasi Alembic, seeder, API database, atau test backend/database). Gunakan `make test-db-confidential` untuk suite backend/database lokal yang lengkap (wajib `database/seed/catalog_versions.json` dari dev-pack; command akan gagal jelas bila seed belum ada — jangan klaim suite lengkap lulus). Untuk perubahan non-database (frontend, copy/UI, docs, aset), **JANGAN** jalankan suite backend/database untuk menghemat token; cukup jalankan pemeriksaan yang relevan dengan perubahan. Test publik tanpa seed dapat dijalankan dengan `uv run --directory backend python -m pytest tests -q` (test confidential di-skip); CI remote publik hanya menjalankan suite publik. Untuk menjalankan CI dengan data confidential, hubungi pemilik repo/maintainer agar disiapkan secret/runner tepercaya; jangan commit seed atau arsip confidential.
   - **Formatting**: Jalankan `pnpm format` (oxfmt) sebelum menyelesaikan tugas.

7. **Mandatory Post-Verification Auto-Commit & Zero Dangling Files Gate (Lokal Saja)**:
   - **In-Scope (Otomatis Lokal)**: Begitu pengujian/verifikasi tugas dinyatakan lulus (100% PASS) dan `pnpm format` tuntas, AI WAJIB langsung mengeksekusi `git add` pada seluruh berkas yang dimodifikasi/dibuat dalam lingkup tugas dan melakukan `git commit` lokal pada feature branch (bukan `main`) dengan pesan deskriptif (format konvensional: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). DILARANG mengakhiri sesi tanpa commit jika terdapat perubahan in-scope yang terverifikasi.
   - **Zero Dangling Files Invariant (Strict Clean Working Tree Gate)**:
     * Sebelum agen mengakhiri sesi, giliran (*turn*), atau menyatakan pekerjaan selesai, agen **WAJIB mengeksekusi `git status -s`**.
     * Jika terdapat berkas *untracked* (`??`) atau *modified* (`M`):
       - **Jika merupakan bagian dari tugas aktif**: WAJIB langsung di-stage dan di-commit bersama paket pekerjaannya.
       - **Jika merupakan sisa pekerjaan valid sebelumnya (seperti komponen UI, styling, aset, endpoint backend, atau tes)**: Agen WAJIB memvalidasi integritasnya (`pnpm build` / tes), lalu segera meng-commit secara terpisah (*atomic commit*).
       - **Jika merupakan modifikasi tak dikenal / eksperimen pengguna**: Agen WAJIB segera mengonfirmasikan kepada pengguna sebelum menutup giliran.
     * **DILARANG KERAS** menutup *turn* dengan meninggalkan berkas kode/aset/dokumentasi dalam status terbengkalai (`??` atau `M`) tanpa penjelasan.
   - **Large File Gatekeeper (>5 MB)**: Hentikan commit dan konfirmasi pengguna jika ada berkas biner/media/build artifact >5 MB.
   - **Ephemeral Auto-Cleanup**: Seluruh file uji/scratch sementara (`test_*`, `tmp_*`, `.bak`, skrip ad-hoc) WAJIB langsung dihapus dari disk sebelum commit dijalankan.
   - **Push & Merge Boundary**: Tetap patuhi §1 poin 4 — push hanya ke branch fitur/PR di `origin`, tidak pernah ke `main`, tidak pernah force push, dan merge PR hanya dilakukan user.

8. **Mandatory Low-Level Planning Protocol (No High-Level Handwaving)**:
   - Jika pengguna meminta *"propose plan"*, *"buat plan"*, atau merancang arsitektur implementasi baru, AI **WAJIB LANGSUNG** menyajikan **Low-Level Plan** yang sangat mendalam dan konkret sebelum eksekusi dimulai.
   - Low-Level Plan WAJIB mencakup:
     1. Path berkas eksak dan perkiraan nomor baris/blok kode yang akan disentuh.
     2. Skema data, kontrak REST API (*resource URL, HTTP method, status codes, payload/error envelope* sesuai `skill://api-design`).
     3. Diagram arsitektur/interaksi sistem visual (Mermaid).
     4. Kriteria verifikasi terukur (*smoke run, endpoint checks, payload assertion*).
   - DILARANG KERAS menyajikan rencana abstrak tingkat tinggi yang mengaburkan detail teknis konkret.

## Workflow Wajib Membaca Halaman Notion (Scroll Penuh & Inventaris Checklist)

> Berlaku setiap kali tugas merujuk halaman/kartu Notion, termasuk daftar perbaikan unchecked, acceptance criteria, atau instruksi bertingkat. Halaman Notion bersifat panjang dan merender blok secara bertahap; hasil `read` URL, ekstraksi teks (Jina/markdown), cuplikan layar awal, atau viewport pertama **BUKAN** bukti isi lengkap halaman.

1. **Buka halaman live di browser dan tunggu hidrasi selesai**:
   - Wajib buka halaman Notion dengan browser/headless browser/CDP; tunggu teks `Loading...`/skeleton hilang dan konten utama (`[data-block-id]` atau `.notion-page-content`) muncul. Timeout -> reload/retry, jangan lanjut dengan isi parsial.
   - `read`/Jina/HTML statis hanya boleh dipakai sebagai pembanding, bukan satu-satunya sumber daftar item.
2. **Identifikasi scroller dan reset posisi**:
   - Cari elemen scroll aktual: `.notion-scroller.vertical` atau ancestor dengan `scrollHeight > clientHeight` dan overflow auto/scroll; fallback `document.scrollingElement`. Jangan mengasumsikan `window.scrollTo` menggerakkan halaman Notion.
   - Catat `scrollTop`, `clientHeight`, `scrollHeight`; reset ke `scrollTop = 0` lebih dulu.
3. **Scroll bertahap dari atas sampai bawah**:
   - Geser `scrollTop` dengan langkah maksimum 60% `clientHeight` (jangan lompat ke `scrollHeight` sekaligus karena blok virtualized bisa terlewat).
   - Setelah tiap langkah tunggu blok baru ter-render (~200-350ms), lalu panggil capture. Jika `scrollHeight` bertambah, perpanjang batas dan lanjutkan.
   - Hanya berhenti setelah `scrollTop + clientHeight >= scrollHeight - 2` terkonfirmasi minimal 2 kali berturut-turut dengan `scrollHeight` stabil (loop guard wajar, mis. 200 iterasi; jika guard tercapai, laporkan kegagalan, jangan anggap halaman selesai).
   - Pola loop minimal:
     ```js
     const scroller = document.querySelector(".notion-scroller.vertical") || document.scrollingElement;
     const seen = new Map();
     function captureBlocks() { /* kumpulkan [data-block-id] + heading/section + state checkbox ke seen */ }
     scroller.scrollTop = 0;
     let stableBottom = 0, lastHeight = 0;
     for (let i = 0; i < 200; i++) {
       captureBlocks();
       const { scrollTop, clientHeight, scrollHeight } = scroller;
       if (scrollTop + clientHeight >= scrollHeight - 2 && scrollHeight === lastHeight) {
         if (++stableBottom >= 2) break;
       } else stableBottom = 0;
       lastHeight = scrollHeight;
       scroller.scrollTop = Math.min(scrollHeight, scrollTop + Math.floor(clientHeight * 0.6));
       await new Promise((r) => setTimeout(r, 250));
     }
     ```
4. **Kumpulkan semua blok, bukan teks layar saat ini**:
   - Setiap langkah, ambil seluruh blok yang ada di DOM (`[data-block-id]`), simpan ke `Map` berdasarkan `data-block-id` (atau teks + urutan + section bila ID tidak tersedia) agar item yang ter-virtualisasi tidak hilang dan tidak duplikat.
   - Simpan untuk tiap blok: `id`, urutan, teks, tipe, heading/section induk, serta status checklist dari state checkbox DOM (`input[type="checkbox"].checked`, `aria-checked`, atau atribut state Notion aktual hasil inspeksi DOM). Jangan hanya mengandalkan konversi markdown `- [ ]` / `- [x]` yang bisa memotong isi halaman.
   - Bila halaman memiliki toggle/collapsed section yang memuat konten, buka toggle non-aksi tersebut (tanpa mencentang checklist), scan ulang, lalu kembalikan state halaman bila memungkinkan.
   - Disarankan satu pass verifikasi tambahan dari bawah ke atas dan digabung via `Map`; pastikan total blok/checklist konsisten.
5. **Rekonsiliasi dan laporkan sebelum bekerja**:
   - Hitung total section/heading, total blok checklist, jumlah `checked`, jumlah `unchecked`; tampilkan daftar section dan seluruh item unchecked (teks + section).
   - Jika jumlah checklist 0 namun halaman memiliki heading/instruksi yang mengisyaratkan checklist, atau section pada daftar isi belum ditemukan, **JANGAN** menyimpulkan "tidak ada unchecked"; reload, ulangi scroll penuh, atau eskalasi error.
   - Jangan mengandalkan potongan halaman pertama, hash/anchor tertentu, atau asumsi "sisanya sudah selesai".
6. **Read-only terhadap checklist**:
   - Dilarang mencentang/mencoret/mengubah checkbox atau status item di Notion kecuali pengguna secara eksplisit meminta. Jika pengguna melarang perubahan status, patuhi mutlak dan cukup laporkan daftar unchecked serta hasil pengerjaannya.

## Local Environment & Service Ports

- **Frontend Vite**: `8443` (`pnpm dev`, strictPort).
- **FastAPI Backend Gateway**: `8001`–`8050` (auto-detect port via `pnpm dev:backend` / `.backend-port`, diproxy via Vite `/api`).
- **PostgreSQL 16 DB**: `5432` (`ftmm-compass-postgres` via `docker-compose.yml`, port `127.0.0.1:5432`).
- **Ollama (opsional)**: `11434` (`http://127.0.0.1:11434`), model default dibaca dari `LLM_MODEL` di `backend/.env`.
- Toolchain: Node 22 + pnpm (lihat `.mise.toml`), Python >= 3.12 via `uv`.

## 3. SSOT Knowledge & Architecture Routing (Tracked & Local Data)

Semua berkas berikut memuat data institusional, arsitektur skema, kurikulum resmi, atau panduan AI. Untuk mencegah halusinasi data kurikulum dan memastikan keselarasan arsitektur, agen WAJIB mengacu pada matriks rujukan Single Source of Truth (SSOT) berikut:

| Domain Kebutuhan | Berkas SSOT | Aturan Akses & Kapan Dirujuk |
|---|---|---|
| **Katalog Resmi 5 Prodi** | `Ekstrak/*.json` & `src/features/catalog/courseData.ts` | **STRICTLY CLASSIFIED (READ-ONLY)**. Ekstraksi JSON kurikulum resmi 5 prodi FTMM (TSD, TRKB, RN, TI, TE). DILARANG KERAS commit, rename, modifikasi, atau menyalin mentah isinya ke file Git. Di frontend, dimuat secara dinamis via `fetchCatalog()` di `src/features/catalog/courseData.ts`. |
| **Seed Katalog 5 Prodi (tracked)** | `database/seed/*.json` | Input seed utama yang ter-commit. Tanpa `Ekstrak/` gitignored, seed tetap jalan tetapi deskripsi mata kuliah kosong; jangan commit isi `Ekstrak/` mentah. |
| **Arsitektur Skema DB V2.1 RC1** | `database/schema_v2_1_rc1.sql` & `docs/database/*` | Canonical baseline PostgreSQL 16 formal (38 tabel = 36 baseline + 2 tabel polling, 26 fungsi PL/pgSQL, 44 trigger, 97 static audit checks). `database/schema_v2_1_rc1.dbml` untuk tinjauan ERD (saat ini baru 36 tabel). `RANCANGAN DIAGRAM AWAL.sql` & `SCHEMA_REVIEW.md` dipertahankan sebagai arsip legacy baseline v2. |
| **Knowledge Graph & Simbol** | `graphify-out/graph.json` & `.codegraph/` (jika ada di lokalmu) | Klaster komunitas Graphify & simbol CodeGraph untuk navigasi arsitektur makro dan pelacakan blast radius tanpa blind reading. Direktori ini lokal/gitignored dan diregenerasi per mesin. |
| **Token Desain & Tema** | `src/index.css` (`@theme`) | Definisi warna kanonik (Navy, Gold, Teal, Orange, Warm-bg) dan font family. Rujuk untuk memastikan kepatuhan styling Tailwind v4. |
| **Panduan AI Agent** | `AGENTS.md` | File ini. Workflow bersama yang ter-track agar semua dev punya aturan agen yang sama. Catatan lokal personal (ID board, path mesin, kredensial) disimpan di file gitignored terpisah (mis. `CLAUDE.md`) dan tidak pernah di-commit. |

## Commands & Context-Window Protection

```bash
pnpm install        # deps (pnpm-lock.yaml is source of truth; .mise.toml pins node 22 + pnpm)
pnpm dev            # Vite on 0.0.0.0:$PORT (default 8443, strictPort)
pnpm dev:backend    # FastAPI backend via uv (auto-detect free port 8001-8050)
pnpm dev:all        # run backend + frontend concurrently (cross-platform)
pnpm build          # production build to dist/
pnpm preview        # serve dist/
pnpm format         # oxfmt
```

### 🚨 Strict Rule: Context-Window Protection for Build & Container Commands
Untuk mencegah bloating context window agent dari log verbose dan ANSI escape sequences:
1. **Docker Compose Build WAJIB memakai `-q` (`--quiet`)**:
   ```bash
   docker compose build -q [service]
   docker compose build -q frontend && docker compose up -d frontend
   ```
   *Atau pola quiet-on-success (output hanya jika error):*
   ```bash
   docker compose build -q > /tmp/docker_build.log 2>&1 || tail -n 40 /tmp/docker_build.log
   ```
2. **Frontend Build di Agent**: Gunakan log level rendah agar tidak membanjiri transcript:
   ```bash
   pnpm --silent build -- --logLevel warn
   ```
## Git & PR Workflow Guidelines (Fork Branching & Upstream Sync)

Repo ini punya dua pola clone: setup fork maintainer (`origin` = fork sendiri, `upstream` = repo utama) dan clone langsung bukan fork (hanya `origin` = repo utama). Semua instruksi di bagian ini memakai remote utama yang ditentukan dari `git remote` (§1 poin 3), bukan nama remote yang di-hardcode, agar sama-sama jalan di kedua pola:

1. **Strictly Never Commit on `main`**:
   - Branch `main` lokal bertindak murni sebagai cermin (*clean mirror*) dari `main` di remote utama.
   - Dilarang membuat commit atau merge apa pun secara langsung di branch `main`.
2. **Sync `main` Lokal & Feature Branching**:
   - Sebelum memulai pengerjaan fitur/perbaikan, sync `main` lokal dulu lalu buat feature branch baru dari `main` tersebut (snippet lengkap di §1 poin 3):
     ```bash
     if git remote | grep -qx upstream; then REMOTE_UTAMA=upstream; else REMOTE_UTAMA=origin; fi
     git checkout main
     git fetch "$REMOTE_UTAMA"
     git reset --hard "$REMOTE_UTAMA/main"
     git checkout -b feat/<nama-fitur>   # atau fix/<nama-bug>, docs/<nama-tugas>, chore/<nama-tugas>
     ```
3. **Atomic Commits pada Feature Branch**:
   - Lakukan commit bertahap pada feature branch yang relevan dengan konvensi semantik standar (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
4. **Git Push & Merge Boundary (hanya branch PR; merge wewenang user)**:
   - Agen **BOLEH** push branch fitur ke `origin` (`git push -u origin <branch>`) lalu membuka/memutakhirkan PR ke `main` di repo utama setelah verifikasi lokal lulus. Detail: §1 poin 4.
   - Dilarang push langsung ke `main`/`upstream` dan force push. Merge PR hanya dilakukan user.
5. **Sinkronisasi `main` Lokal Setelah PR Selesai/Merge**:
   - Setelah perubahan di-merge, sinkronkan kembali branch `main` lokal dengan remote utama (nama remote ditentukan seperti §1 poin 3, bukan di-hardcode), lalu hapus branch kerja:
     ```bash
     git checkout main
     git fetch "$REMOTE_UTAMA"
     git reset --hard "$REMOTE_UTAMA/main"
     git branch -d feat/<nama-fitur>
     ```
6. **Standar Deskripsi Pull Request (Simplified Technical Indonesia — Low-Level & Concrete)**:
   - Setiap penyusunan deskripsi Pull Request (PR) **WAJIB** menggunakan gaya bahasa **Simplified Technical Indonesia**: memadukan istilah teknis rekayasa perangkat lunak standar industri dengan penjelasan bahasa Indonesia yang ringkas, lugas, dan padat makna (tanpa meta-frasa atau formalitas basa-basi).
   - **Wajib Low-Level & Konkret**: Dilarang membuat ringkasan abstrak tingkat tinggi (*handwaving*). Deskripsi PR wajib merinci:
     1. **Konteks Masalah & Akar Masalah (Root Cause)**: Masalah konkret pada berkas/komponen apa dan mengapa hal tersebut terjadi.
     2. **Perubahan Teknis Eksak (Low-Level Changes)**: Rincian per berkas (skema data, endpoint, hook, handler, state, token styling Tailwind).
     3. **Bukti Verifikasi Terukur (Observable Evidence)**: Bukti konkret dari hasil eksekusi pengujian (HTTP status, assertion, metrik layout DOM/browser, dan test pass rate).
7. **Perbaikan PR yang Head-nya di Fork Kontributor (Upstream PR Fix Workflow)**:
   - PR ke `upstream` umumnya ber-head branch milik fork kontributor (mis. `darryll08:database/sprint7`). Commit lokal di repo ini **TIDAK** otomatis masuk PR; PR hanya membaca branch head tersebut.
   - Alur baku review + perbaikan:
     ```bash
     git fetch https://github.com/<base-owner>/<repo>.git refs/pull/<N>/head:pr-<N>-test
     git checkout -b fix/pr-<N>-review pr-<N>-test
     # ... commit atomik per temuan ...
     ```
   - Push perbaikan hanya ke branch head PR itu sendiri, dan hanya bila PR mengizinkan `maintainer_can_modify` dan user/developer punya akses tulis ke repo head. Merge tetap wewenang user:
     ```bash
     git push git@github.com:<head-owner>/<repo>.git fix/pr-<N>-review:<head-branch>
     ```
   - Dilarang push ke `upstream/main` atau `origin` untuk memperbarui PR orang lain; `origin` hanya untuk branch kerja sendiri.
   - Setelah push, verifikasi branch head sudah berpindah: `git ls-remote <head-fork-url> refs/heads/<head-branch>` harus sama dengan `git rev-parse HEAD`.
   - Checklist reviewer di deskripsi PR tidak terkait commit; centang dilakukan lewat edit deskripsi (penulis PR atau collaborator dengan akses tulis), bukan lewat kode.
8. **Ticket Closure & PR Linkage (Wajib)**:
   - Saat agent menyelesaikan tiket/issue dalam satu sesi, agent **WAJIB** mencentang seluruh acceptance criteria/DoD pada body tiap issue via GitHub MCP (`update_issue` dengan `- [x]`) sebelum menutup issue. Dilarang menutup issue yang checklist-nya masih `- [ ]`.
   - Deskripsi PR **WAJIB** memuat bagian `## Tickets` bila pekerjaan bersumber dari issue. Cantumkan satu keyword penutup per baris: `Closes #123` (atau `Fixes #123`) untuk tiap issue yang benar-benar selesai di PR tersebut. Menulis `#123` tanpa keyword **TIDAK** menutup issue saat PR di-merge.
   - Setelah user me-merge PR, agent **WAJIB** memverifikasi state tiap issue. Jika masih terbuka (misalnya keyword terlewat atau PR diedit setelah merge), centang DoD dan tutup manual via `update_issue`, lalu tambahkan bagian `## Closure` di body issue berisi nomor PR dan bukti verifikasi singkat.
---

## Aturan Penjadwalan Otomatis, PDB, dan Periode Akademik

- **Role aktif**: hanya `student`, `lecturer`, `admin`. Role `faculty_staff` dihapus dari constraint DB dan fungsi verifikasi; migrasi mengubah akun lama menjadi admin.
- **Otoritas penjadwalan**: hanya `admin` yang dapat generate, edit, mengatur ruangan, memetakan pengajar, assignment, dan memvalidasi/menjadwalkan rilis. PJ Prodi tetap ada sebagai flag dosen, tetapi hanya untuk Rekap Peminatan, Kelola MK (ketersediaan/kuota MK prodinya), dan deadline preferensi tidak lagi menjadi wewenangnya.
- **Halaman admin Periode Akademik** (`/academic-period`): mengatur periode aktif, pra-KRS, batas pengisian survei MK pilihan, deadline preferensi, serta batas pengelolaan Kelola MK dan PJMK.
- **Semantik batas waktu**:
  - Survei MK pilihan (`elective_polling_periods.end_date`) dan preferensi jadwal dosen tetap terbuka sepanjang semester walau batas terlewat; batas hanya penanda. Survei hanya berhenti bila status bukan `open`.
  - Batas Kelola MK dan PJMK (`schedule_period_settings.course_management_deadline`, `pjmk_deadline`) mengunci perubahan non-admin setelah lewat; admin tetap bisa menyesuaikan.
- **Gerbang penjadwalan otomatis**: generate ditolak sampai deadline preferensi lewat, deadline Kelola MK lewat, dan jadwal PDB sudah diisi (minimal satu entri). Endpoint `GET /api/v1/scheduling/readiness` melaporkan blocker.
- **Aturan solver**: ruang milik prodi diutamakan lalu ruang bersama, kapasitas ruang wajib cukup, tidak boleh bentrok ruang/dosen, MK wajib berbeda pada prodi dan semester yang sama tidak boleh bertumpuk waktu (kelas paralel MK yang sama boleh bersamaan), preferensi dosen hanya preferensi lunak.
- **MK praktikum wajib di lab**: MK yang namanya mengandung kata `Praktikum` wajib ditempatkan di ruang laboratorium (`room_code` berawalan `LAB-` atau ruang lab Nani berpola `<nomor>.<PRODI>`, mis. `10.RN`), bukan di ruang GC/kelas. Lab prodi sendiri (`LAB-<PRODI>` atau `<nomor>.<PRODI>`) diutamakan; jika tidak ada lab berkapasitas cukup, kelas menjadi unassigned dengan alasan `no_lab_room`. Aturan ini berlaku di generator, edit manual ruang, dan validasi finalisasi.
- **PDB universitas dan saintek**: MK dengan `course_scope IN ('universitas','fakultas')` tidak dijadwalkan solver prodi. Jadwalnya global di tabel `pdb_schedule_entries`, diinput manual admin tanpa periode/deadline, dan menjadi blok terlarang solver. Jika admin mengubah jadwal PDB dan menimbulkan bentrok, jadwal prodi draf yang bentrok dihapus lalu dibangkitkan ulang otomatis. Ruang PDB ada di lantai 3, 4, 5 (berbeda dari ruang prodi lantai 6-8).
- **Validasi rilis**: setelah generate selesai, admin memvalidasi seluruh periode lewat `POST /api/v1/scheduling/periods/{id}/finalize`. Setelah validasi, `ScheduleProgramStatus` seluruh prodi `final` dan `schedule_period_lock.krs_open = true`; baru setelah itu papan jadwal, jadwal dosen, dan jadwal mahasiswa ditampilkan. Unlock oleh admin mengembalikan status ke `in_progress`.
- **Schedule Builder & dashboard mahasiswa**: katalog Schedule Builder memakai kurikulum yang ditetapkan mahasiswa (`GET /api/v1/degree-plans/catalog?assigned=true`), sedangkan kelas dari `GET /api/v1/class-sections` mencakup kelas prodi yang sudah rilis dan jadwal PDB global. Mahasiswa hanya boleh mengaktifkan satu skenario; aktivasi disimpan ke `timetable_items` (kelas prodi) dan `timetable_pdb_items` (entri PDB), dan dashboard mahasiswa hanya menampilkan jadwal dari timetable aktif tersebut (kosong jika belum ada). Edit admin atas jadwal PDB mempertahankan `entry_id` agar pilihan mahasiswa tetap terhubung ke jam/ruang terbaru.
- **Papan jadwal dosen**: pada tampilan dosen biasa, papan Jadwal Fakultas hanya memakai satu warna prodi sendiri (`bg-teal/20`) sementara prodi lain `bg-surface`, dan indikator/legenda bentrok disembunyikan karena jadwal yang tampil sudah divalidasi admin.
- **Master ruang**: sumber resmi `database/seed/rooms.json` (33 ruang FTMM-Nexus di Gedung NANO lantai 6-8 + 4 lab: `LAB-TI` dan `LAB-TRKB` NANO lantai 1, `LAB-TE` NANO lantai G, `10.RN` NANI lantai 10; kapasitas dan pemilik prodi; BASIS/kosong = ruang bersama). Seed menonaktifkan kode ruang lama di luar daftar.

## Architecture & Modular Integration

Aplikasi menggunakan arsitektur hybrid SPA + local planner proxy dengan pemisahan komponen modular yang ketat:

```
Vite (Port 8443)
  ├── Frontend: React 19 + Tailwind v4 SPA (app/main.tsx -> app/App.tsx)
  │     ├── features/dashboard/DashboardPage.tsx ─> shared/timetable/TimetableGrid.tsx & features/dashboard/dashboardService.ts
  │     ├── features/course-finder/CourseFinderPage.tsx ─> features/course-finder/components/ & features/polling/pollingService.ts
  │     │                                ├── CourseDetailView.tsx
  │     │                                ├── CourseQuickModal.tsx
  │     │                                └── PrerequisiteDiagram.tsx (SVG DAG)
  │     ├── features/degree-planner/DegreePlannerPage.tsx ─> features/degree-planner/components/
  │     │                                ├── PlannerHeader.tsx (Legend & AI Plan Banner)
  │     │                                ├── SemesterColumn.tsx (PlannerCourseCard & ElectiveCourseBank)
  │     │                                ├── CoursePickerModal.tsx (Manual Course Picker)
  │     │                                └── types.ts (canDrop, isSemLocked, isOdd)
  │     ├── features/chatbot/ChatbotPage.tsx ────────> features/chatbot/components/
  │     │                                ├── DegreePlanActionCard.tsx (Interactive Transfer Card)
  │     │                                ├── chatService.ts (SSE Stream & Error Sanitizer)
  │     │                                └── MarkdownRenderer.tsx
  │     ├── features/profile/ProfilePage.tsx ────────> User profile, academic bio, and logout management
  │     └── features/auth/LoginPage.tsx ──────────> Authenticates with /api/v1/auth/login (JWT via authService.ts)
  └── Vite Proxy (/api/*) -> Backend FastAPI Gateway (Port 8001-8050 via .backend-port)
                                ├── Proxy ke Chatbot Microservice Port 8000 (/api/chat, /api/courses)
                                ├── Dual-Tier Routes: Canonical /api/v1/* & Legacy /api/*
                                ├── Authentication & User Identity (/api/v1/auth/*)
                                ├── Dynamic Dashboard Telemetry (/api/v1/dashboard/me)
                                ├── Elective Polling & Demand Analytics (/api/v1/polling/* & /api/v1/admin/polling/*)
                                ├── Seed Catalog 5 Prodi (`database/seed/*.json` via `backend/scripts/seed_full_catalog.py`)
                                └── Prerequisite & Parity Validator (endpoint `/api/v1/plans/validations`)
```

### Halaman Utama & Struktur Modular (`src/app/App.tsx` state-based swap via `useState<Page>`):
- **Login (`src/features/auth/LoginPage.tsx`)**: Autentikasi real terhubung ke `/api/v1/auth/login` (JWT token di localStorage, mendukung peran `student`, `lecturer`, `admin`) dengan hero background (`image-4.png`) dan logo resmi FTMM (`image-6.png`).
- **Dashboard (`src/features/dashboard/DashboardPage.tsx`)**: Telemetri live terhubung ke `/api/v1/dashboard/me` (ringkasan SKS, IPK, matkul diambil/direncanakan, jadwal mingguan adaptif per peran pengguna) serta widget status polling pra-KRS.
- **CourseFinder (`src/features/course-finder/CourseFinderPage.tsx`)**: Eksplorasi katalog 5 prodi via `fetchCatalog()`, modal cepat (`CourseQuickModal`), tampilan detail (`CourseDetailView`), diagram SVG prasyarat (`PrerequisiteDiagram`), dan integrasi voting kuorum MK Pilihan via `pollingService.ts`.
- **DegreePlanner (`src/features/degree-planner/DegreePlannerPage.tsx`)**: Drag-and-drop roadmap rencana studi 8 semester terpecah rapi ke `PlannerHeader`, `SemesterColumn`, dan modal tambah manual `CoursePickerModal`.
- **Chatbot (`src/features/chatbot/ChatbotPage.tsx`)**: Asisten interaktif rencana studi terintegrasi dengan `/api/v1/chat/stream` (SSE) dan `/api/chat`, dilengkapi `DegreePlanActionCard` untuk transfer otomatis rencana ke Degree Planner.
- **Profile (`src/features/profile/ProfilePage.tsx`)**: Ringkasan data diri akademik pengguna (NIM/NIP, email, program studi, status aktif, riwayat semester, dan tombol logout sesi).

## Backend API Contract (`backend/app.py`)

Backend Gateway mengimplementasikan arsitektur dual-tier: rute kanonik versi modern `/api/v1/*` dan alias backward-compatibility `/api/*`.

1. **Health & Subsystem Status**:
   - `GET /api/v1/health` & `GET /api/health`: Status gateway, konektivitas database PostgreSQL, dan status microservice chatbot Ollama upstream.
   - Response: `{ status: "healthy", service: str, database_online: bool, chatbot_service_online: bool, default_model: str, ... }`
2. **Authentication & Identity**:
   - `POST /api/v1/auth/login`: Autentikasi NIM/NIP/email & password, menghasilkan access token JWT.
   - `GET /api/v1/auth/me`: Mengambil identitas akun aktif dan data profil mahasiswa/dosen.
3. **Katalog & Pencarian Mata Kuliah**:
   - `GET /api/v1/courses` & `GET /api/courses`: Mengambil katalog resmi 5 prodi FTMM dari SSOT microservice (port 8000), otomatis fallback ke data lokal jika offline. Mendukung pagination `page` dan `per_page`.
   - `GET /api/v1/courses/search` & `GET /api/courses/search`: Pencarian semantik dan kode MK.
4. **Chatbot Asisten Studi**:
   - `POST /api/v1/chat` & `POST /api/chat`: Forward turn ke microservice dengan fallback penalaran lokal jika offline.
   - `POST /api/v1/chat/stream` & `POST /api/chat/stream`: Endpoint SSE (Server-Sent Events) streaming respons token langsung dari LLM.
5. **Perencanaan & Validasi Studi**:
   - `POST /api/v1/plans/validations` & `POST /api/plan/validate`: Validasi aturan prasyarat (DAG), batas SKS berdasarkan IPS, paritas ganjil/genap, dan konflik multi-agama.
   - `POST /api/v1/plans` & `POST /api/plan/generate`: Sintesis otomatis rencana studi deterministik 144 SKS.
6. **Elective Polling & Demand Forecasting**:
   - `GET /api/v1/polling/periods/active`: Mengambil periode polling pemilihan MK pilihan pra-KRS yang sedang dibuka.
   - `POST /api/v1/admin/polling/periods`: Inisialisasi periode polling baru (khusus Admin).
   - `GET /api/v1/polling/my-votes`: Mengambil daftar MK pilihan yang telah divote oleh mahasiswa aktif.
   - `POST /api/v1/polling/votes`: Submit/update vote prioritas MK pilihan.
   - `DELETE /api/v1/polling/votes/{course_id}`: Membatalkan vote MK pilihan.
   - `GET /api/v1/admin/polling/demand-analytics`: Rekapitulasi kuorum dan demand forecasting MK pilihan (khusus Admin/Dosen).
7. **Dashboard Telemetry**:
   - `GET /api/v1/dashboard/me` & `GET /api/dashboard/me`: Telemetri data dashboard real-time adaptif berdasarkan peran (`student`, `lecturer`, `admin`).

---

## Aturan Periode Akademik, Semester Otomatis, dan Ketersediaan MK (WAJIB)

1. **Satu sumber periode aktif**: `academic_periods` dengan tepat satu baris `is_active=true`. Admin mengatur semester aktif lewat aktivasi periode atau `PATCH /api/v1/admin/academic-periods/{period_id}` (field `term` dan `is_pre_krs`). Jangan hardcode semester atau paritas ganjil/genap di komponen UI.
2. **Semester aktif mahasiswa dihitung otomatis** dari `student_profiles.admission_year` dan periode akademik aktif memakai `derive_current_semester()` di `backend/academics.py` (`base = (academic_year_start - admission_year) * 2`; tambah 1 bila term `ganjil`, 0 bila `genap`, clamp 1..14). Contoh: angkatan 2023 pada TA 2026/2027 = semester 7 saat ganjil atau semester 6 saat genap. Semua respons backend (`auth/me`, login, dashboard, admin accounts, chat) wajib memakai nilai turunan ini; jangan hanya membaca `student_profiles.current_semester` yang bisa basi.
3. **Ketersediaan MK universal**: default mata kuliah yang dibuka mengikuti term periode aktif (ganjil membuka MK paritas odd, genap membuka MK paritas even). Saat `is_pre_krs=true`, paritas dibalik: MK semester berikutnya dibuka dan MK semester aktif ditutup agar mahasiswa dapat menyiapkan rencana. Aturan ini dipakai bersama oleh Course Finder, Schedule Builder, dan tampilan ketersediaan PJ lewat `availabilityTermOf()` di frontend dan `availability_term()` di backend. MK Pilihan tetap memerlukan kuorum survei.
4. **Notifikasi global**: setiap pergantian periode aktif, perubahan `term` periode aktif, atau perubahan `is_pre_krs` wajib membuat notifikasi untuk semua pengguna (`notify_all` di `notification_service.py`) dan menyinkronkan ulang `current_semester` seluruh mahasiswa (`sync_student_semesters`).
5. **Kontrak respons**: `GET /api/v1/academic-periods/current` mengembalikan `term`, `is_pre_krs`, `availability_term`, dan `semester_number`; frontend wajib memakai `AcademicPeriodProvider` dan helper domain, bukan aturan paritas lokal per halaman.

---

## Database Baseline — V2.1 RC1

`database/schema_v2_1_rc1.sql` adalah canonical baseline PostgreSQL 16+ formal (38 tabel — 36 baseline + 2 tabel polling —, 26 fungsi PL/pgSQL, 44 trigger, 2 views, lulus 97/97 static audit checks di `docs/database/SCHEMA_VALIDATION_V2_1_RC1.md`). `docs/database/DATABASE_SCHEMA_V2_1_RC1.md` adalah design record utamanya, sedangkan `RANCANGAN DIAGRAM AWAL.sql` & `SCHEMA_REVIEW.md` dipertahankan sebagai arsip v2.

Kontrak basis data:
- `users.role`: tepat satu dari `student`, `lecturer`, atau `admin`.
- Jadwal kuliah FTMM: Senin–Jumat, 07:00–17:00; `end_time > start_time`; deteksi bentrok dinamis via view `v_timetable_conflicts`.
- `recommended_semester` kurikulum: 1–8; `current_semester` & `planned_semester` di DB mendukung 1–14 (antisipasi mahasiswa perpanjangan/retake); bobot SKS: 1–24.
- Nilai: `A`, `AB`, `B`, `BC`, `C`, `D`, `E` (konversi 4, 3.5, 3, 2.5, 2, 1, 0; D lulus).
- Kurikulum 2021 berlaku untuk angkatan <= 2024; Kurikulum 2025 berlaku untuk angkatan >= 2025.
- Pohon prasyarat menggunakan `course_requirement_rules` + `course_requirement_nodes` (mendukung AND/OR, `course_passed` DAG acyclic, corequisite, dan minimum SKS).
- Tiap matkul kurikulum memiliki term tetap (`ganjil` atau `genap`); parity semester dan periode jadwal bersifat ketat.
---

## Design System

Tailwind v4 `@theme` di `src/index.css` (tanpa `tailwind.config`).
- **Palet Warna**:
  - Navy: `bg-navy`, `text-navy` (`#0f3e32`)
  - Gold: `bg-gold`, `text-gold` (`#d7b03d`)
  - Teal: `bg-teal`, `text-teal` (`#93f08e`)
  - Orange/Danger: `bg-orange`, `text-orange` (`#ad5712`)
  - Surface/Warm off-white: `bg-warm-bg` (`#faf9f7`)
- **Tipografi**: Headings Poppins (`--font-serif`), Body Inter, Mono JetBrains Mono.
- **Utility**: Selalu gunakan helper `cn()` di `src/shared/utils.ts` untuk penggabungan kelas conditional. Dilarang hardcode kode warna hex di JSX.

### UI Component Architecture & Registry Governance (shadcn/ui, Magic UI, Sh(ui)p)

Repositori ini menggunakan arsitektur komponen berbasis **shadcn/ui** dengan styling native **Tailwind CSS v4** (`@theme`), pendukung animasi **Framer Motion**, serta integrasi multi-registry on-demand:

1. **Konvensi Fondasi & Struktur Berkas**:
   - **Konfigurasi Utama**: `components.json` di root direktori (mengatur alias `@/shared/ui`, utils `@/shared/utils`, dan CSS `src/index.css`).
   - **Komponen UI Primitif**: Seluruh komponen atomik disimpan di `src/shared/ui/<nama-komponen>.tsx`.
   - **Utilitas Penggabungan Kelas**: Selalu gunakan helper kanonik `cn()` di `src/shared/utils.ts` (`clsx` + `tailwind-merge`).

2. **Multi-Registry Installation & Add-on Standards**:
   - **Core Primitives (shadcn/ui)**: Komponen aksesibel standar (Dialog, DropdownMenu, Tabs, Popover, Tooltip, Form) ditambahkan via:
     ```bash
     npx shadcn@latest add <nama-komponen>
     ```
   - **Animasi & Visual Motion (Magic UI)**: Efek visual interaktif (bento-grid, marquee, animated-beam, dock) ditambahkan via registry Magic UI:
     ```bash
     npx shadcn@latest add @magicui/<nama-komponen>
     ```
   - **Blok Bisnis & Form Siap Pakai (Sh(ui)p)**: Komponen siap pakai bisnis (submit buttons dengan state loading, controls) ditambahkan via namespace Pelavo:
     ```bash
     npx shadcn@latest add @shuip/<nama-komponen>
     ```

3. **Invarian Warna & Proteksi Brand Identity FTMM (STRICT RULE)**:
   - **DILARANG KERAS** menimpa atau mengganti palet institusi FTMM (`--color-navy`, `--color-gold`, `--color-teal`, `--color-orange`, `--color-background`) dengan palet abu-abu default shadcn (Zinc/Slate).
   - Seluruh variabel token shadcn (`--primary`, `--primary-foreground`, `--muted`, `--accent`, `--border`) **WAJIB terpetakan ke token warna FTMM UNAIR** di `src/index.css`.
   - Mengikuti panduan `skill://antislop-ui`: Dilarang menggunakan gradien ungu-biru AI generik, animasi denyut (*pulsing*) tanpa fungsi UX, atau elemen tombol mati (*dead controls*).

4. **Agent Skill Guidelines**:
   - Agent wajib merujuk pada skill `shadcn` dan `magic-ui` (tersedia secara global di `skill://shadcn` dan `skill://magic-ui`) saat menyusun, memodifikasi, atau memecahkan masalah komponen antarmuka.

---

## Code Conventions

- Default exports untuk komponen React.
- Double-quote string yang mengandung apostrof (atau escape) agar build tidak error.
- UI teks menggunakan Bahasa Indonesia formal dan ramah; identifier kode dalam Bahasa Inggris.
- **Pemisah teks UI memakai koma, bukan `·`**: Dilarang memakai simbol `·` (middle dot) sebagai pemisah pada label, badge, tooltip, atau teks antarmuka. Gunakan koma `,` atau spasi biasa. Contoh: `TSD, Semester 3, 3 SKS`, bukan `TSD · Semester 3 · 3 SKS`.
- Format kode dengan `pnpm format` sebelum commit.
- **Reuse test file existing (anti-bloat CI)**: Untuk membuktikan perubahan, modifikasi dulu test file existing yang menguji area yang sama. File test baru hanya bila tidak ada area existing yang cocok. Test yang dinilai duplikat/kurang berguna dilarang dihapus diam-diam; daftarkan dulu beserta alasannya di PR/issue, dan penghapusan atau konsolidasi dilakukan PR tersendiri. Alasan: test file hasil buatan agent menumpuk dan memperlambat CI padahal file yang ada bisa dipakai ulang.
- **Pemilihan Data Panjang (Searchable Combobox)**:
  - Daftar pilihan dengan lebih dari ~10 opsi (mata kuliah, akun dosen, dosen, prodi, ruangan) **WAJIB** memakai `SearchableCombobox` di `src/shared/ui/SearchableCombobox.tsx` yang bisa diketik dan dipilih.
  - Native `<select>` hanya untuk daftar pendek dan tetap (hari, jam, status 2–5 opsi).
  - Alasan: katalog MK dan daftar dosen panjang; native select memaksa scroll tanpa pencarian.
- **Terminal, CLI & Logging Output Convention (Zero-Emoji Policy)**:
  - **Dilarang menggunakan emoji** pada output terminal CLI, logging seeder (`seed.py`), startup banner lifespan (`app.py`), status migrasi Alembic, skrip verifikasi, serta test runner output (`test_*.py`). Gunakan format plain text terstruktur seperti `[PASS]`, `[OK]`, `[INFO]`, `[WARN]`, `[FAIL]`, `[ERROR]`, `[DONE]`, `[CREATED]`, `[EXISTS]`.
  - **Pengecualian**: Emoji HANYA diperbolehkan secara terbatas pada antarmuka web (Frontend UI/UX) jika memiliki fungsi visual atau semantik langsung bagi pengguna akhir.

---

## Known Mock & Integration Boundaries

| Simptom | Realitas |
|---|---|
| Login menerima input apa pun | **Resolved & Live**: Terhubung langsung ke `/api/v1/auth/login` dengan validasi kredensial hash DB PostgreSQL 16 (`users` table). |
| Chatbot koneksi backend | Terhubung live ke `/api/chat` dan `/api/v1/chat/stream`. Jika backend offline, fallback otomatis ke rule lokal di `ChatbotPage.tsx`. |
| Dashboard numbers statis | **Resolved & Live**: Mengambil data dinamis via `/api/v1/dashboard/me` adaptif per peran (mahasiswa/dosen/admin), fallback statis hanya aktif saat backend offline. |
| Timetable builder terpadu | Komponen jadwal terintegrasi di tab DegreePlanner dan widget Dashboard. |
| Jadwal tabrakan di mock | Disengaja (II4042 x II4045 Selasa 10:00) untuk mendemonstrasikan visual indikator konflik. |

---

## Architecture Troubleshooting Playbook (Failure Modes & Solved Recipes)

Bagian ini mencatat kegagalan teknis arsitektur hybrid SPA + FastAPI yang pernah dialami dan telah dipecahkan secara tuntas agar agen AI di masa mendatang dapat langsung menerapkan solusinya tanpa *trial-and-error*:

1. **Failure Mode 1: Backend Port Mismatch & Dynamic Vite Proxy**:
   - *Penyebab*: Backend FastAPI mengalokasikan port bebas secara otomatis pada rentang 8001–8050 dan mencatatnya ke `.backend-port`. Jika frontend meng-hardcode port statis `http://localhost:8000` pada pemanggilan fetch, request akan gagal (ECONNREFUSED / CORS) saat backend berjalan di port lain (misal 8001).
   - *Solusi Baku*: Vite telah dikonfigurasi membaca target proxy secara dinamis dari `.backend-port` (`vite.config.ts`). Seluruh pemanggilan API di frontend WAJIB menggunakan path relatif (e.g., `/api/courses`, `/api/chat`, `/api/plan/validate`). DILARANG KERAS meng-hardcode host/port `http://localhost:8000` di JSX maupun service file.

2. **Failure Mode 2: Unmounted Page State Reset pada Tab Navigation (`App.tsx`)**:
   - *Penyebab*: Navigasi aplikasi menggunakan conditional rendering berbasis `useState<Page>` di `App.tsx` tanpa URL router. Saat beralih tab (misal dari DegreePlanner ke Dashboard lalu kembali), komponen halaman di-unmount sehingga state lokalnya tereset jika tidak disimpan di level atas.
   - *Solusi Baku*: Simpan data state yang harus bertahan (seperti rencana studi atau profil mahasiswa) pada level parent (`App.tsx`) melalui state lifting atau mock storage/context yang persisten selama sesi berlangsung.

3. **Failure Mode 3: Proliferasi Skrip Uji Ad-Hoc di Root Project**:
   - *Penyebab*: Agen membuat skrip sekali pakai (`test_endpoint.py`, `debug_chat.ts`, `tmp_check.py`) di root direktori dan meninggalkannya sebagai berkas *untracked*.
   - *Solusi Baku*: Seluruh pengujian backend jangka panjang WAJIB diintegrasikan ke dalam `backend/tests/`. Skrip uji sementara harus menggunakan awalan `tmp_*` atau `test_scratch_*` dan WAJIB langsung dihapus dari disk (*Ephemeral Auto-Cleanup*) sebelum proses verifikasi dinyatakan selesai.

4. **Failure Mode 4: Parity Semester & Prerequisite Violation pada Degree Planner**:
   - *Penyebab*: Memasukkan mata kuliah bertipe `ganjil` (semester 1, 3, 5, 7) ke dalam kolom semester genap (2, 4, 6, 8) menyebabkan kegagalan validasi parity pada `/api/plan/validate`.
   - *Solusi Baku*: Setiap mata kuliah di kurikulum memiliki term tetap (`ganjil` atau `genap`). Komponen DegreePlanner UI dan backend validator (endpoint validasi rencana) wajib menegakkan aturan parity ganjil/genap dan urutan semester prasyarat secara ketat sebelum menyimpan atau mengirim payload.

5. **Failure Mode 5: Pelanggaran Design System melalui Hardcoded Hex Colors**:
   - *Penyebab*: Menuliskan styling warna langsung dengan kode hex (`bg-[#0f3e32]` atau `text-[#d7b03d]`) di JSX alih-alih token utility `@theme`.
   - *Solusi Baku*: Selalu gunakan token utility Tailwind v4 yang telah terdaftar di `src/index.css` (`bg-navy`, `text-navy`, `bg-gold`, `text-gold`, `bg-teal`, `text-teal`, `bg-orange`, `text-orange`, `bg-warm-bg`) dan helper `cn()` dari `src/shared/utils.ts`. Dilarang hardcode arbitrary hex di JSX.

6. **Failure Mode 6: Dual Maintenance & Stale Build-Time Course Catalogs**:
   - *Penyebab*: `CourseFinderPage.tsx` mengimpor file JSON statis `Ekstrak/` saat compile-time sehingga pembaruan silabus baru di backend tidak merefleksikan perubahan di web tanpa re-build total.
   - *Solusi Baku*: Komponen `CourseFinderPage.tsx` menggunakan `fetchCatalog()` di `src/features/catalog/courseData.ts` untuk fetching reaktif dari `/api/courses`, sementara data lokal statis hanya dipertahankan sebagai initial placeholder untuk mencegah layout shift.

7. **Failure Mode 7: Konflik Versi pnpm antara `packageManager` dan `pnpm/action-setup`**:
   - *Penyebab*: `pnpm/action-setup@v4` membandingkan literal input `version` dengan field `packageManager` di `package.json`. Menulis `version: 10` saat `packageManager` bernilai `pnpm@10.18.3` membuat action throw `Multiple versions of pnpm specified` dan job frontend gagal pada step `Install pnpm` sebelum build dimulai.
   - *Solusi Baku*: Versi pnpm hanya dideklarasikan di `packageManager` (`package.json`); blok `with: version:` di `.github/workflows/ci.yml` dihapus. Menambahkannya kembali hanya boleh bila field `packageManager` juga dihapus.

8. **Failure Mode 8: Suite pytest Backend Bergantung pada Katalog yang Tidak Di-seed di CI**:
   - *Penyebab*: `backend/tests/conftest.py` hanya menjalankan `seed_data()` dari `backend/seed.py` (pengguna demo + 28 mata kuliah), sementara `test_courses.py` dan `test_degree_plans.py` berasumsi katalog 5 prodi lengkap (411 mata kuliah dari `seed_full_catalog.py`). DB lokal tampak hijau karena katalog pernah di-seed manual, sedangkan job CI berangkat dari DB kosong. Gejalanya: `assert 28 >= 50`, `total_hits >= 1` bernilai 0, dan `curriculum_mismatch` menjadi `unknown_course`.
   - *Solusi Baku*: Job `backend` di `ci.yml` wajib menjalankan `uv run --directory backend python -m scripts.seed_full_catalog` sebelum `python -m pytest tests -q`. Seeder ini aman di CI karena input `database/seed/*.json` tracked dan ketergantungan `Ekstrak/` dijaga `os.path.exists`. Sebelum menambah tes yang mengasumsikan isi katalog, pastikan data itu ikut di-seed di CI.

9. **Failure Mode 9: Modul `-m scripts.*` Ditulis dengan Sufiks `.py`**:
   - *Penyebab*: Konversi `python seed_full_catalog.py` menjadi `python -m scripts.seed_full_catalog.py`. Argumen `-m` menerima dotted module name tanpa ekstensi; bentuk itu gagal di CI dengan `ModuleNotFoundError: __path__ attribute not found on 'scripts.seed_full_catalog' while trying to find 'scripts.seed_full_catalog.py'`. Verifikasi lokal lolos karena memakai perintah tanpa `.py`, sementara Makefile/CI menyimpan bentuk dengan `.py`.
   - *Solusi Baku*: Selalu tulis `uv run --directory backend python -m scripts.seed_full_catalog` dan `python -m scripts.seed`. Grep semua kemunculan `-m scripts.*\.py` di Makefile, CI, README/docs, dan skrip sebelum commit; jalankan persis baris perintah CI pada DB bersih.

10. **Pola Berpikir Wajib: Sinkronisasi Frontend ↔ Backend ↔ DB**:
   - Sebelum menyatakan selesai, jalankan satu alur pikir: *"apa yang dilihat pengguna → dari mana datanya → siapa yang menulisnya → bagaimana perubahannya sampai kembali ke layar?"*
   - **Lihat**: untuk setiap kontrol atau aksi UI, sebutkan sumber datanya dan endpoint yang dipakai. Kalau tidak bisa disebutkan secara konkret, pekerjaan belum selesai.
   - **Baca**: pastikan backend mengambil data dari otoritas yang benar (profil/DB/server), bukan dari input klien yang bisa dimanipulasi; cocokkan payload dengan yang benar-benar dirender UI.
   - **Tulis**: pastikan ada jalur simpan nyata ke DB yang idempoten dan menghormati constraint DB. State lokal bukan penyimpanan.
   - **Kembali ke layar**: setelah mutasi, pastikan ada invalidasi/refetch atau aliran state yang membuat UI berubah tanpa aksi manual tambahan.
   - **Keselarasan awal**: default UI (semester, prodi, skenario) harus mengarah ke data yang benar-benar ada; data seed harus mencakup semua yang dibutuhkan alur tersebut.
   - **Bukti**: verifikasi minimal dua akun/peran dengan API dan browser, lalu telusuri rantai *sumber → simpan → tampilan*.
   - Jika salah satu mata rantai tidak bisa dibuktikan, jangan commit.
---

## Tools for Agents & Knowledge Graph Workflow

- **CodeGraph (`.codegraph/`, gitignored — PRIMARY CODE NAVIGATION)**:
  - Bila tool `codegraph_explore` tersedia, panggil **SEBELUM** memanggil `read` pada file kode. Jangan hardcode path absolut mesin orang lain; gunakan root repo lokalmu.
  - Satu panggilan `codegraph_explore` mengembalikan *call path*, *dynamic-dispatch links*, *blast radius*, dan *verbatim source code* bernomor baris untuk seluruh simbol yang ditanyakan.
  - Refresh index setelah perubahan struktural/modularisasi (jika `codegraph` terpasang): `codegraph index .`
- **Graphify (`graphify-out/`, gitignored — MACRO ARCHITECTURE & CROSS-DOMAIN GRAPH)**:
  - Berisi 15 klaster komunitas (315 nodes, 785 edges) yang menghubungkan kode TS/Python dengan dokumen arsitektur (`.md`), skema database (`.sql`), dan aset visual (`.png`).
  - Gunakan `graphify query "<pertanyaan>"` atau rujuk `graphify-out/GRAPH_REPORT.md` untuk menelusuri hubungan lintas-komunitas tanpa membuka lusinan file satu per satu.
- **LSP**: TypeScript server — gunakan untuk definisi/referensi/rename daripada text search.
- **Browser**: Verifikasi perubahan UI pada web surface nyata (`http://localhost:8443` -> login form -> tombol nav 1..4: Dashboard, Course Finder, Degree Planner, Compass AI).
- **Trello MCP**: Board manajemen tugas tim (ID board hanya di konfigurasi MCP lokal masing-masing developer; jangan commit ID/kredensial ke repo).
---

## Standar Pembuatan, Penulisan & Penyelesaian Task (Trello)
> Berlaku hanya jika developer memiliki akses Trello MCP ke board tim. ID board, ID kartu, dan kredensial hanya disimpan di konfigurasi lokal, tidak di repo ini.

### 1. Prinsip Utama Penulisan Task
1. **Jelas dan Konkret (Bukan Abstrak)**: Langsung sebutkan entitas teknis (nama file, endpoint URL, method, nama tabel/skema Pydantic, library, atau komponen React).
2. **Technical Simplified Indonesian**: Istilah teknis baku industri perangkat lunak dipadukan dengan penjelasan bahasa Indonesia yang lugas.
3. **Tanpa Frasa Meta**: Dilarang menggunakan frasa meta pembatas (*"Penjelasan Bahasa Manusia"*, *"Spesifikasi Teknis Low-Level"*).

### 2. Struktur Standar Deskripsi Kartu
```markdown
<Ringkasan singkat 1-2 kalimat: apa yang dibangun/dikerjakan dan teknologi utamanya>

* **Apa itu:**
  <Definisi fitur/komponen secara teknis namun mudah dimengerti, peran fitur dalam sistem, serta alur datanya>

* **Tujuan:**
  <Alasan mengapa pekerjaan ini krusial untuk dibangun dan dampak nyatanya terhadap sistem/pengguna akhir>

* **Langkah Kerja:**
  1. <Langkah spesifik 1: lokasi file, router/komponen, dependency yang di-install>
  2. <Langkah spesifik 2: endpoint / function / skema data / logic yang diimplementasikan>
  3. <Langkah spesifik 3: edge-case, validasi, pagination, atau error handling>
  4. <Langkah spesifik 4: dokumentasi, UI binding, atau pengujian>

* **Output Nyata (Acceptance Criteria):**
  - <Kondisi terukur 1: status HTTP, bentuk payload JSON, atau visual UI yang bisa diobservasi>
  - <Kondisi terukur 2: perilaku saat terjadi error/edge-case yang lulus verifikasi>
```

### 3. Standar Metadata Kartu di Trello
1. **Judul Kartu (`name`)**: `[Nama Anggota] Nama Task yang Spesifik & Ringkas`
2. **Penetapan Waktu (`start` & `dueDate`)**: Wajib sinkron dengan rentang waktu Sprint aktif.
3. **Labeling**: Minimal 3 label: Label Nama Anggota, Label Epic, dan Label Prioritas.
4. **Penugasan Anggota (`idMembers`)**: Langsung di-assign ke akun Trello personil bersangkutan.

### 4. Protokol Bukti & Penyelesaian Task (Evidence Logging)
Setiap tugas selesai atau pencapaian penting tercapai, agen WAJIB mencatat bukti konkret sesuai domain pekerjaannya:
1. **Tugas UI / Frontend (`ftmm-compass-ui`)**:
   - **Wajib Screenshot Browser Headless**: Jalankan browser headless, akses halaman/komponen yang diubah, dan ambil screenshot aktual (`.png`).
   - **Unggah Attachment**: Lampirkan file screenshot ke kartu Trello terkait via `attach_image_data_to_card` / `attach_data_to_card`.
   - **Evidence Comment**: Catat ringkasan perbaikan UI, responsiveness, dan konfirmasi kelulusan build (`pnpm build`).
2. **Tugas Backend & Basis Data (`ftmm-compass-ui/backend` & `database/`)**:
   - **Wajib Evidence Comment Terstruktur**: Cantumkan detail teknis eksplisit pada komentar kartu Trello:
     - DDL / Schema SQL / Migrasi baru atau yang dimodifikasi.
     - Kontrak REST API baru (endpoint path, HTTP method, request payload, status codes).
     - Contoh output JSON response aktual hasil eksekusi pengujian endpoint.
3. **Tugas Riset AI & Chatbot (repo sibling `ftmm-compass-chatbot`, jika ada di mesinmu)**:
   - **Wajib Lampirkan Berkas Artefak Eksperimen**: Unggah berkas data hasil pengujian/evaluasi langsung ke kartu Trello berupa `.csv` (matriks metrik), `.json` (raw eval results), `.log` (trace inferensi), atau `.md` / `.txt` (laporan benchmark).
4. **Pembaruan Checklist & Status Selesai**:
   - Centang seluruh item checklist deliverable yang telah terpenuhi.
   - Perbarui status due date kartu menjadi complete (`dueComplete: true`).

## Agent skills

### Issue tracker

Issues and specs live in the upstream repo's GitHub Issues (`idabagusmantra/ftmm-compass`). `.scratch/` is deprecated for new tickets. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical role strings: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
