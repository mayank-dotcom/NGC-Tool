# NGC App (v2.2.1)

Stealth glassmorphic AI Interview & Notes Desktop Overlay built with **Next.js 16 + Electron + Windows Display Affinity (`WDA_EXCLUDEFROMCAPTURE`)**.

## Project Structure

- `app/` & `components/` — Next.js 16 + Tailwind CSS v4 + TipTap + Mermaid UI
- `hooks/` & `types/` — Electron IPC hooks and TypeScript definitions
- `electron/` — Electron main process (`main.js`), `preload.js`, `.env`, icons, and Windows screen-capture exclusion native addon (`affinity.cc`, `binding.gyp`, and prebuilt `build/Release/affinity.node`)

## Setup & Development

1. Install frontend and Electron dependencies:
   ```powershell
   npm install
   cd electron
   npm install
   cd ..
   ```

2. Run in development mode (Next.js dev server + Electron window):
   ```powershell
   npm run electron:dev
   ```

3. Build static Next.js export (`electron/next-out`) and package Windows installer (`electron/dist`):
   ```powershell
   npm run electron:build
   ```

## Native Screen-Share Protection (`affinity.node`)

- Precompiled `affinity.node` is already included at `electron/build/Release/affinity.node`.
- Source code is in `electron/affinity.cc` (`SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)`). To recompile from source if needed:
  ```powershell
  cd electron
  npm run rebuild-native
  ```
