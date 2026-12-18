import LecturerPreferenceTab from "./components/LecturerPreferenceTab"

export default function LecturerManagementPage() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Manajemen Dosen
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Pantau kelengkapan preferensi jadwal dosen per periode akademik. Data
          dan akun dosen dikelola di halaman Manajemen Akun.
        </p>
      </header>

      <LecturerPreferenceTab />
    </div>
  )
}
