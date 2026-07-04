import { Steps } from '@/components/ui/Steps'
import { ResultView } from '@/components/results/ResultView'

export default function ResultsPage() {
  return (
    <div className="p-9">
      <Steps current={2} />
      <ResultView />
    </div>
  )
}
