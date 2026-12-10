import { AnnouncerRegion } from '@/components/common/AnnouncerRegion'
import { BOARD_ID } from '@/constants/pipeline'
import { PipelinePage } from '@/features/pipeline/PipelinePage'
import './App.css'

export default function App() {
  return (
    <>
      <a className="skip-link" href={`#${BOARD_ID}`}>Skip to deals</a>
      <PipelinePage />
      <AnnouncerRegion />
    </>
  )
}
