import { Steps } from '@/components/ui/Steps'
import { UploadForm } from '@/components/upload/UploadForm'

export default function UploadPage() {
  return (
    <div className="p-9">
      <div className="mb-7">
        <div className="text-xl font-medium text-foreground">New forecast</div>
        <div className="mt-0.5 text-[13px] text-secondary">
          Upload data historis untuk memulai
        </div>
      </div>
      <Steps current={0} />
      <UploadForm />
    </div>
  )
}
