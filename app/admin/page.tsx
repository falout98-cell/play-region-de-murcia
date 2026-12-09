import ImportarEventosJson from '@/components/ImportarEventosJson'
import AdminPanel from '@/components/AdminPanel'

export default function AdminPage() {
  return (
    <div className="space-y-8">
      <AdminPanel />
      <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <ImportarEventosJson />
      </div>
    </div>
  )
}