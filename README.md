# 🎸 Guitar Companion

> **The ultimate modern guitar tablature and sheet music manager, practice tracker, and player.**  
> Built with **React 19**, **TypeScript**, **Electron**, and **PWA** support with seamless **MEGA Cloud Sync**.

---

## 📖 Overview

**Guitar Companion** is a dedicated music library app designed for guitarists, bassists, and musicians. It brings all your guitar tabs (PDFs, Guitar Pro files, and chord sheets) together in one clean, responsive workspace.

It uses your own MEGA cloud storage for synchronization and backups. All tabs and metadata are stored in your cloud. It's all client side, the app never touches your files directly, only via MEGA service.

---

## ✨ Key Features

### 🎼 Interactive Guitar Pro Player

- **Universal Format Support**: Opens and plays `.gp3`, `.gp4`, `.gp5`, `.gpx`, modern `.gp` files and MusicXML (`.musicxml`, `.mxl`).
- **Audio Synthesizer & Soundfonts**: Realistic instrument audio playback powered by AlphaTab and custom soundfonts.
- **Multi-Track Mixing**: Switch between lead guitar, rhythm guitar, bass, drums, keyboards, and vocal lines on the fly.
- **Practice Controls**:
  - Variable speed playback (from 50% half-speed up to 150% double-speed).
  - Interactive playback timeline scrubbing, seeking, and section navigation.
  - Saved loops, a speed trainer that gets faster by itself, and a count-in.
  - Mute, solo and volume for each instrument, and a pitch change to match your guitar.
  - A small fretboard that shows the notes as they play.
- **Stage & Night Themes**: Toggle between Light, Dark OLED (Stage), and Warm Sepia reading modes.

### 📄 Advanced PDF Sheet Music Reader

- **Flexible Reading Layouts**:
  - **Single Page Mode**: Fit height/width for focused reading.
  - **Double Page Mode**: Side-by-side book-spread layout for desktop and wide screens.
  - **Continuous Scroll Mode**: Smooth vertical scroll for fast skimming.
- **Touch & Gesture Navigation**: Swipe left/right on touchscreens to flip pages smoothly.
- **Page Rotation & Smooth Zoom**: 50% to 250% zoom with quick keyboard shortcuts.
- **Dark & Sepia Inversion**: Inverted night mode for comfortable low-light stage practice.

- **Auto-Scroll, Sections & Drawing**: Hands-free scrolling, marked sections, and notes drawn on the page without changing the file.

### 📝 Text Tabs

- Open in the app with auto-scroll, text size, themes and practice time.

### 🧰 Tools

- Chord finder, scales and arpeggios, capo helper, and chord loops to improvise over.
- Metronome with accents, subdivisions, gradual speed-up and silent bars.
- Ear training in a key: scale degrees, melodies, progressions and singing, answered with buttons, on the neck or with your own guitar. It remembers what you mix up and asks it more often.
- A fretboard quiz, a recorder, and your own audio files at a slower speed.

### 🗓️ Practice Plan

- Routines with timed blocks, setlists, a weekly goal, and learned songs that are due for review.
- Notes, links, section progress, clean speeds and recordings for each song.

### 🔍 Smart Tab Analyzer

- **Automatic Metadata Extraction**: Automatically parses uploaded PDFs and Guitar Pro files to detect:
  - **Tuning** (_Standard, Drop D, Drop C, DADGAD, Open G, Open D, Half-Step Down, etc._)
  - **Capo Position** (_Capo 1–12 or No Capo_)
  - **Song Title & Artist Metadata**
  - **First-page visual preview thumbnail**

### 📊 Comprehensive Statistics & Practice Analytics

- **Dedicated Statistics Panel**: Access deep insights into your practice habits directly from the sidebar, with a practice calendar and progress for each song.

### ⏱️ Practice Tracker

- **Live Practice Timer**: Tracks exact seconds spent practicing each piece.
- **Cumulative Metrics**: Automatically updates total practice hours and times played on tab close.
- **Status Badges**: Tag and organize songs by `Favorite`, `Learning`, or `Learned`.

### ☁️ Secure Cloud Sync (MEGA)

- Direct integration with **MEGA Cloud Storage** using client-side encryption.
- **2FA / MFA Support**: Secure two-factor authentication login.
- **Cross-Device Sync**: Keep your library, progress, custom attributes, practice session logs, and settings in sync across all your devices.

- **Offline Tabs**: Recently opened tabs, and those you choose to keep, also open without a connection.
- **Backup & Import**: Save everything to one zip file and import it again with all details and history.

### 🔎 Search, Filter & Sort

- **Instant Search**: Search by song title, artist, or filename.
- **Multi-Filter**: Filter by file type (`PDF`, `Guitar Pro`, `Text`), learning status, tuning, or capo position.
- **Edit Several Tabs at Once**: Status, tuning, tags, setlists and offline use.
- **Sorting Options**:
  - Alphabetical (A–Z / Z–A)
  - Practice Time (Most time practiced)
  - Most Played (Times opened)
  - Recently Accessed
  - Date Added / Created
  - Artist

---

## 🛠️ Technology Stack

- **Framework**: [Electron](https://www.electronjs.org/) + [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Data Visualization**: [Recharts](https://recharts.org/)
- **Music Score & Sound Engine**: [@coderline/alphatab](https://alphatab.net/)
- **PDF Engine**: [pdfjs-dist](https://mozilla.github.io/pdf.js/)
- **Cloud Storage**: [megajs](https://github.com/tonistiigi/megajs) + Web MEGA Service
- **Icons**: [Lucide React](https://lucide.dev/)
- **PWA & Offline**: Custom Service Worker + Web App Manifest + Screen Wake Lock API

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: `v18.0.0` or newer (LTS recommended)
- **npm**: `v9.0.0` or newer

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/GuitarCompanion.git
cd GuitarCompanion

# Install dependencies
npm install
```

### Running Locally

```bash
# Start development server (Desktop Electron & Web renderer)
npm run dev
```

### Quality & Diagnostics

```bash
# Run TypeScript compilation check
npm run typecheck

# Run the tests
npm test

# Run ESLint validation
npm run lint

# Format codebase with Prettier
npm run format
```

### Packaging & Builds

```bash
# Build for Windows installer / portable executable
npm run build:win

# Build for macOS (.dmg / .zip)
npm run build:mac

# Build for Linux (.AppImage / .deb)
npm run build:linux

# Build static PWA web app bundle
npm run build:web
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

The guitar notes of the tools are from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus P. Brosowsky, licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), and were [trimmed and matched in volume](src/renderer/src/assets/guitar/LICENSE.md).
