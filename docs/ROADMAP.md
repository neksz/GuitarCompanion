# Guitar Companion roadmap

Features that help with learning and practicing guitar, in an order we can work through. Each step gets its own short design before any code.

Items marked **(new)** came from a second look through the code.

## Rules that keep it lean

- A feature goes inside the open tab, or into one **Tools** screen that takes over the metronome's place in the menu. No other new menu items.
- Extra controls stay hidden until needed. The player bar keeps only play, loop, speed and metronome.
- Everything works on desktop and phone, and syncs through MEGA.
- One step at a time: design, build, try it, then start the next.

## Step 1: Groundwork

Fixes:

- [x] **Protect practice history.** If loading fails, the app treats history as empty and the next save replaces it. Saving also deletes the old file before uploading the new one. Two devices can overwrite each other. Stop saving after a failed load, upload before deleting, and merge sessions by id. (`src/renderer/src/services/PlaySessionService.ts`, `src/renderer/src/services/WebMegaService.ts`, `src/main/megaService.ts`)
- [x] **(new) Keep practice time if the app closes.** Time is saved only when you close the tab's viewer, so closing the app loses the session. Save a local draft and recover it on the next start.
- [x] **(new) Stop logging the MEGA session.** Desktop login prints the saved session data to the console. (`src/main/megaService.ts`)

Foundations:

- [x] **One synced file for practice data** (loops, notes, routines, setlists), separate from the tab's own details and hidden from the library. Steps 2, 3 and 5 use it.
- [x] **(new) One shared way to open tabs.** The library and statistics screens each have their own copy of this code; a third viewer would make it worse. (`src/renderer/src/features/FileBrowser.tsx`, `src/renderer/src/features/StatisticsPage.tsx`, `src/renderer/src/services/tabOpening.ts`)
- [x] **(new) Automated tests** for history, merging and practice calculations. The project has none today.

Features:

- [x] **Text tabs open in the app**, with auto-scroll, text size, themes and tracked practice time. They open outside the app today.

## Step 2: Practice a section (Guitar Pro)

- [x] Saved, named loops ("Solo, bars 33–40")
- [x] **(new)** Jump to or loop the sections already marked in the file (Intro, Verse, Solo)
- [x] Speed trainer: start at 60%, add 5% every few repeats, stop at the target
- [x] Count-in before playing and, optionally, before each repeat
- [x] Mute, solo and volume for each instrument. Today volume changes all of them together
- [x] **(new)** Show speed as real BPM next to the percentage
- [x] **(new)** Change pitch to match your guitar's tuning without retuning. This changes the sound, not the tab
- [x] **(new)** Small fretboard showing the notes as they play, hidden by default

The installed player library (alphaTab 1.8.4) already has count-in, mute, solo, pitch change and loop ranges, so most of this is interface work.

## Step 3: Remember each song

- [x] Notes for each song and section
- [x] Progress for each section: not started, slow, at speed, memorized
- [x] Best clean speed, confirmed by you, with its history
- [x] Auto-scroll for PDFs, with the speed saved for each song
- [x] **(new)** Reopen where you left off: page, zoom, instrument, speed and loop
- [x] **(new)** Mark a PDF section and jump back to it, including repeats on earlier pages
- [x] **(new)** Draw and highlight on PDFs, such as fingerings. Saved separately so the original file never changes
- [x] **(new)** Reference links for each song, such as a lesson or recording. They open in the browser

## Step 4: Tools screen

- [x] Chord finder: shapes by name, and name a chord from the frets you tap
- [x] Scales and arpeggios on the fretboard, in any tuning
- [x] Metronome: gradual speed-up
- [x] **(new)** Metronome: eighths, triplets and sixteenths, and custom accents
- [x] **(new)** Metronome: silent bars, to test your own timing
- [x] **(new)** Capo and key helper: "play these shapes with capo 3 to match the recording"

## Step 5: Practice plan

- [x] Routines with timed blocks, using songs, loops or tools ("10 min warm-up, 15 min solo")
- [x] Weekly goal
- [x] "Due for review": learned songs you haven't played for a while
- [x] Setlists with next and previous song
- [x] **(new)** "Continue practicing" at the top of the library: last song, last loop, today's routine
- [x] **(new)** Practice calendar and progress for each song in Statistics
- [x] **(new)** Count active practice only: pause the timer after a period without playing or input, with a manual override
- [x] **(new)** Log practice away from a tab, such as a lesson or improvising

## Step 6: Recording and ear training

- [x] Record yourself, listen back and keep chosen takes with the song
- [x] Practice with your own audio files at slower speed without changing pitch, with loops
- [x] Ear training: intervals, chords and scales
- [x] **(new)** Relative pitch: notes, melodies and progressions in a key, singing with a live pitch line, answers on the neck or a real guitar, and saved progress that decides what is asked
- [x] Fretboard note quiz
- [x] **(new)** Simple drone or chord loop to improvise over

Recording needs microphone permission, including a macOS build setting that is missing today (`build/entitlements.mac.plist`).

## Library and comfort (small, fits between steps)

- [x] **(new)** **Artist support.** The app reads the artist from Guitar Pro files at upload, then drops it. Save it, search it and group by it. The README already promises artist search
- [x] **(new)** **Tabs available offline.** The app itself opens offline, but your tabs don't. Keep chosen or recent tabs on the device
- [x] **(new)** **Bluetooth page-turn pedals** in every viewer. PDFs accept some pedal keys; Guitar Pro tabs accept none
- [x] **(new)** Shortcut list, opened with `?`
- [x] **(new)** Edit several tabs at once: tags, status, tuning
- [x] **(new)** Open MusicXML files, which the player library can read
- [x] **(new)** **Full library backup and import.** Export everything to one file: tabs with all their details (tuning, capo, tempo, tags, status, favorites, play counts), practice history, settings, and the practice data from steps 2, 3 and 5. Importing restores all of it, keeps history linked to the right tabs, and asks what to do with tabs you already have
- [x] **(new)** Smaller desktop window. The current minimum of 1400 × 850 is too wide for some laptops
- [x] **(new)** Phone back button closes the open tab instead of leaving the app

## Left out on purpose

- Scoring your playing through the microphone: unreliable for chords and a very large project. Ear training only listens for single notes
- Built-in lessons, social features and leaderboards
- A tuner
- A "no retuning needed" filter and sorting by tuning distance: the existing filters are enough
- Playing a real recording in sync with a Guitar Pro tab
- A tab editor: Guitar Pro and MuseScore do this well
- Downloading tabs from other sites: copyright and upkeep problems

## Suggested order

1. Step 1, then Step 2
2. Artist support and pedals, as quick wins
3. Step 3, then Step 4
4. Offline tabs, then backup and import
5. Step 5, then Step 6
