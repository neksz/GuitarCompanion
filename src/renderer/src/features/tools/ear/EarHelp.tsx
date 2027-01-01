import React, { useState } from 'react'
import { CircleHelp, X } from 'lucide-react'
import type { EarExercise } from '../../../../../shared/ear'
import { Modal } from '../../../components/Modal'
import { Presence } from '../../../components/Presence'

interface Help {
  what: string
  listen: string
  why: string
}

const HELP: Record<EarExercise | 'mix', Help> = {
  mix: {
    what: 'A bit of everything except scales, at your current levels. Singing joins in when you answer with your guitar or voice.',
    listen:
      'Check what is asked before you answer. In a key, find home first. Without one, compare the notes with each other.',
    why: 'Switching between kinds of questions is harder than repeating one, but it tends to stick better. Ten to fifteen minutes a day do more than one long session a week.'
  },
  degrees: {
    what: 'You hear a key, then one note. Name its place in the key, where 1 is home.',
    listen:
      'Hum home, then the note. Does it feel finished or does it want to move? 1 is fully at rest, 3 is stable and sweet, and 5 is stable and open. In minor, b3 takes the place of 3 and sounds darker. If you’re unsure, sing down the scale to home and count.',
    why: 'Songs are built around a home note. Once you know how each number feels, you can use it in any key.'
  },
  melody: {
    what: 'You hear a key, then a short melody. Name its notes in order.',
    listen:
      'Hum the whole melody back before answering. Find one note you’re sure of, then work out the others. Does the melody go up or down, or come back to a note? Is it a small step or a jump?',
    why: 'It trains you to remember a phrase and work it out, which is what you do when learning a song by ear.'
  },
  progressions: {
    what: 'You hear a key, then a few chords or only their bass notes. Name each one by its place in the key. Small letters are minor chords.',
    listen:
      'Ignore the full chord and hum the lowest note. I feels like home, IV feels like moving away, and V feels tense and wants to return to I. vi is minor and sounds like a sadder home.',
    why: 'Many songs use the same few chords. Following the bass is a good way to find them without tabs.'
  },
  sing: {
    what: 'Sing a note into the microphone and see how close you are. At first you hear the note, later you only get its number. Any octave counts.',
    listen:
      'Hear the note in your head before you sing. Slide up or down until it matches, then hold it steady. The first note you hold is your answer. Your voice doesn’t need to sound good.',
    why: 'Listening practice alone may not improve your singing. Seeing your pitch helps you correct it, and singing a note first makes it easier to find on the guitar.'
  },
  intervals: {
    what: 'You hear two notes without a key, going up, going down or together. Name the distance between them.',
    listen:
      'Hum both notes and feel the size of the gap. Counted on one string, a minor 3rd is 3 frets and sounds darker. A major 3rd is 4 and sounds brighter. A perfect 4th is 5, a perfect 5th is 7 and sounds open, and an octave is 12 and sounds like the same note again.',
    why: 'It helps you judge jumps in a melody. Use it as a 2–3 minute warm-up, because it doesn’t teach you how notes work in a key.'
  },
  chords: {
    what: 'You hear one chord. Name its type, such as major or minor.',
    listen:
      'Start with the overall mood. Major usually sounds brighter and minor darker. Then try to pick out the 3rd, the note that makes the difference. A power chord has none and sounds neutral. A 7 adds a note that wants to move on.',
    why: 'When you learn a song, the bass suggests which chord it is, and the type tells you how to play it.'
  },
  scales: {
    what: 'You hear a scale played upwards. Name its type.',
    listen:
      'Focus on the 3rd first: higher sounds major, lower sounds minor. Pentatonic scales have fewer notes and wider gaps, so in the minor one the 3rd is already the second note you hear. Then compare the rest. Many similar scales differ in the last steps before the top, but Phrygian has a low 2nd and Lydian a high 4th.',
    why: 'It helps you recognize the overall sound of a song or solo, and which notes are likely to fit.'
  }
}

/** A button that opens what an exercise is and how to go about it. */
export const EarHelp: React.FC<{ exercise: EarExercise | 'mix'; title: string }> = ({
  exercise,
  title
}) => {
  const [open, setOpen] = useState(false)
  const { what, listen, why } = HELP[exercise]
  const close = (): void => setOpen(false)
  return (
    <>
      <button
        type="button"
        className="btn btn-quiet btn-small ear-help-btn"
        aria-haspopup="dialog"
        aria-label="How it works"
        onClick={() => setOpen(true)}
      >
        <CircleHelp size={16} aria-hidden /> <span>How it works</span>
      </button>
      <Presence>
        {open && (
          <Modal label={`How it works: ${title}`} onClose={close} width={520}>
            <div className="modal-header">
              <h3 className="modal-title">{title}</h3>
              <button type="button" className="icon-btn ghost" onClick={close} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body ear-help">
              <p>{what}</p>
              <dl>
                <dt>What to listen for</dt>
                <dd>{listen}</dd>
                <dt>Why it helps</dt>
                <dd>{why}</dd>
              </dl>
            </div>
          </Modal>
        )}
      </Presence>
    </>
  )
}
