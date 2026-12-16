import type { AuthUser, StudentProfile } from "@/features/auth/authService"
import type { AcademicPeriod } from "@/shared/academic-period/academicService"
import { SKS_CAP_BY_IPS } from "@/shared/domain/academics"

type ProfileUser = AuthUser & { needs_revalidation?: boolean }

interface ProfileBodyProps {
  user: ProfileUser | null
  studentProfile: StudentProfile | undefined
  academicId: string
  period: AcademicPeriod | null
}

const infoCardClass = "rounded-xl border border-border bg-background p-4"

export default function ProfileBody({
  user,
  studentProfile,
  academicId,
  period,
}: ProfileBodyProps) {
  if (user?.role === "admin") {
    return (
      <section
        aria-labelledby="profile-identity-title"
        className="space-y-5 rounded-2xl border border-border bg-surface p-6 md:p-8"
      >
        <div className="border-b border-border pb-4">
          <h2
            id="profile-identity-title"
            className="font-heading text-xl font-bold brand-gradient bg-clip-text text-transparent"
          >
            Identitas Pengelola Akademik FTMM
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Unit Pengelola
            </span>
            <p className="text-base font-semibold text-foreground">
              {user.unit_name || "Belum diatur"}
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Fakultas &amp; Kampus
            </span>
            <p className="text-base font-semibold text-foreground">
              Fakultas Teknologi Maju dan Multidisiplin
            </p>
            <p className="mt-1 text-xs text-muted">
              Gedung Nano Lantai 1, Kampus C Mulyorejo, Surabaya
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              NIP / ID Staf Administrator
            </span>
            <p className="text-base font-semibold text-foreground">
              {academicId}
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Lingkup Kewenangan
            </span>
            <p className="text-base font-semibold text-foreground">
              5 Program Studi FTMM
            </p>
            <p className="mt-1 text-xs text-muted">TSD, TRKB, RN, TI, TE</p>
          </div>
        </div>

        <div className="rounded-xl border border-info-bg bg-info-bg/50 p-4 text-sm">
          <p className="font-semibold text-navy">
            Cakupan Hak Akses Super Administrator FTMM
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-muted">
            <li>Manajemen master kurikulum &amp; silabus 5 program studi.</li>
            <li>
              Monitoring kuorum &amp; rekapitulasi survei mata kuliah pilihan
              pra-KRS.
            </li>
            <li>
              Validasi dan pengawasan alur prasyarat rencana studi mahasiswa.
            </li>
          </ul>
        </div>
      </section>
    )
  }

  if (user?.role === "lecturer") {
    return (
      <section
        aria-labelledby="profile-identity-title"
        className="space-y-5 rounded-2xl border border-border bg-surface p-6 md:p-8"
      >
        <div className="border-b border-border pb-4">
          <h2
            id="profile-identity-title"
            className="font-heading text-xl font-bold brand-gradient bg-clip-text text-transparent"
          >
            Identitas Akademik Dosen FTMM
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Program Studi Homebase
            </span>
            <p className="text-base font-semibold text-foreground">
              {user.unit_name || "Belum diatur"}
            </p>
            <p className="mt-1 text-xs text-muted">
              Fakultas Teknologi Maju dan Multidisiplin
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Fakultas &amp; Kampus
            </span>
            <p className="text-base font-semibold text-foreground">
              Fakultas Teknologi Maju dan Multidisiplin
            </p>
            <p className="mt-1 text-xs text-muted">
              Kampus C Mulyorejo, Surabaya
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">NIP / NIDN</span>
            <p className="text-base font-semibold text-foreground">
              {academicId}
            </p>
            <p className="mt-1 text-xs text-muted">
              Homebase: {user.unit_name || "Belum diatur"}
            </p>
          </div>

          <div className={infoCardClass}>
            <span className="mb-1 block text-sm text-muted">
              Beban Mengajar Semester Ini
            </span>
            <p className="text-base font-semibold text-foreground">
              Belum tersedia
            </p>
            <p className="mt-1 text-xs text-muted">{period?.label ?? "—"}</p>
          </div>
        </div>

        <div className="rounded-xl border border-info-bg bg-info-bg/50 p-4 text-sm">
          <p className="font-semibold text-navy">
            Tugas Pokok Pembimbingan Akademik (Dosen Wali &amp; Pengajar)
          </p>
          <p className="mt-2 leading-relaxed text-muted">
            Melakukan pembimbingan rencana studi mahasiswa perwalian,
            memverifikasi kepatuhan prasyarat mata kuliah, dan meninjau
            rekapitulasi kuorum peminatan MK pilihan program studi.
          </p>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-labelledby="profile-identity-title"
      className="space-y-5 rounded-2xl border border-border bg-surface p-6 md:p-8"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <h2
          id="profile-identity-title"
          className="font-heading text-xl font-bold brand-gradient bg-clip-text text-transparent"
        >
          Identitas Akademik FTMM
        </h2>
        {user?.needs_revalidation && (
          <span className="rounded-full border border-orange/30 bg-warning-bg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-orange">
            Perlu validasi ulang
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className={infoCardClass}>
          <span className="mb-1 block text-sm text-muted">Program Studi</span>
          <p className="text-base font-semibold text-foreground">
            {studentProfile?.study_program || user?.unit_name || "Belum diatur"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Kode Prodi: {studentProfile?.program_code || "—"}
          </p>
        </div>

        <div className={infoCardClass}>
          <span className="mb-1 block text-sm text-muted">
            Fakultas &amp; Kampus
          </span>
          <p className="text-base font-semibold text-foreground">
            Fakultas Teknologi Maju dan Multidisiplin
          </p>
          <p className="mt-1 text-xs text-muted">
            Kampus C Mulyorejo, Surabaya
          </p>
        </div>

        <div className={infoCardClass}>
          <span className="mb-1 block text-sm text-muted">Tahun Angkatan</span>
          <p className="text-base font-semibold text-foreground">
            {studentProfile?.admission_year || 2023}
          </p>
          <p className="mt-1 text-xs text-muted">
            Kurikulum Berlaku:{" "}
            {(studentProfile?.admission_year || 2023) <= 2024
              ? "Kurikulum 2021"
              : "Kurikulum 2025"}
          </p>
        </div>

        <div className={infoCardClass}>
          <span className="mb-1 block text-sm text-muted">Semester Aktif</span>
          <p className="text-base font-semibold text-foreground">
            Semester {studentProfile?.current_semester || 3}
          </p>
          <p className="mt-1 text-xs text-muted">
            Tahun Ajaran {period?.academic_year ?? "—"}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-info-bg bg-info-bg/50 p-4">
        <p className="text-sm font-semibold text-navy">
          Ketentuan Beban Studi Semester (SOP Akademik FTMM UNAIR)
        </p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Batas maksimal SKS yang dapat diambil pada semester berikutnya
          ditentukan oleh Indeks Prestasi Semester (IPS):
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {SKS_CAP_BY_IPS.map((band) => (
            <span
              key={band.label}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-foreground"
            >
              {band.label}: <strong>{band.sks} SKS</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
