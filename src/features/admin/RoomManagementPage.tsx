import RoomAdminPanel from "@/features/scheduling/components/RoomAdminPanel"

export default function RoomManagementPage() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold brand-gradient bg-clip-text text-transparent md:text-3xl">
          Manajemen Ruangan
        </h1>
        <p className="max-w-3xl text-sm text-muted">
          Kelola master ruangan prodi: gedung, lantai, kapasitas, program studi
          pemilik, dan status aktif. Ruang PDB dikelola pada tab Jadwal PDB di
          halaman Jadwal Fakultas.
        </p>
      </header>
      <RoomAdminPanel />
    </div>
  )
}
