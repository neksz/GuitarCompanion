import type { IGuitarTab } from '../../../shared/types'
import type { IResumeRecord, ISectionRecord } from '../../../shared/practice'

/** What every tab viewer gets. */
export interface TabViewerProps {
  tab: IGuitarTab
  name: string
  data: Uint8Array<ArrayBuffer>
  /** Where the song was left last time. */
  resume?: IResumeRecord
  /** A section to go to right away. It goes before `resume`. */
  section?: ISectionRecord
  onClose: () => void
}
