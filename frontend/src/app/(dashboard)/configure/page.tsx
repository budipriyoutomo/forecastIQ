import { Steps } from '@/components/ui/Steps'
import { ConfigForm } from '@/components/configure/ConfigForm'

export default function ConfigurePage() {
  return (
    <div className="p-9">
      <div className="mb-7">
        <div className="text-xl font-medium text-foreground">Konfigurasi</div>
        <div className="mt-0.5 text-[13px] text-secondary">
          Tentukan kolom dan periode prediksi
        </div>
      </div>
      <Steps current={1} />
      <ConfigForm />
    </div>
  )
}
