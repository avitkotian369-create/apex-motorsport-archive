# MONOCOQUE — Project Rules & Engineering Conventions

Persistent design, performance, and workflow rules for all future edits in the MONOCOQUE monorepo (`web/` and `backend/`).

## Brand & Color Palette

- **Identity:** MONOCOQUE — Automotive Anatomy & CAD Terminal, inspired by McLaren F1 precision and motorsport paddock energy.
- **Base Surfaces:** Dark obsidian (`#06080E` / `#07090E`), elevated dark graphite (`#0B0F17` / `#0D111A`).
- **Primary Accent:** Electric lime (`#D2FF00`) for primary CTAs, active selections, telemetry highlights, and key focus states.
- **Secondary Telemetry Accents:** Cyan (`#00E5FF` / `#38BDF8`) and amber (`#FFB800` / `#FF8000`) for aerodynamics, airflow, caliper datums, and thermal/mechanical telemetry.
- **Brand Consistency:** Use `MONOCOQUE` consistently across all new UI copy, badges, headers, and metadata. Flag any leftover `APEX ARCHIVE` or `Apex Motorsport` strings instead of silently mixing both brands.

## Hard UI & Performance Constraints

- **No Hand-Drawn SVG Vehicles:** Do NOT hand-draw car bodies or silhouettes with raw SVG polygons or `<path>` coordinates. Always use real raster studio/blueprint assets or pure geometric CAD grid/reticle elements.
- **Full-Width Editorial Hero:** Do NOT put framed widget cards on the right side of the homepage hero (`web/components/hero/hero.tsx`).
- **No Overlapping Sticky Filter Headers:** Do NOT use `sticky top-*` on the vehicle search/filter header (`web/app/page.tsx`) where it can overlap catalog cards.
- **Stable Telemetry Numbers:** Always apply `tabular-nums font-mono` and fixed `min-w-*` widths on rapidly changing telemetry numbers and preloader counters to prevent layout jitter.
- **Lightweight Card Surfaces:** Avoid stacking heavy `backdrop-blur-*` layers on catalog cards; prefer solid dark translucent fills (`bg-[#0D111A]/95`).
- **Throttled Motion & Off-Screen Pausing:** Throttle mouse/scroll listeners via `requestAnimationFrame`, and pause background canvas/streamline animation loops with `IntersectionObserver` when scrolled off-screen. Respect `prefers-reduced-motion`.
- **Viewport Integrity:** Verify no `overflow-x` scrollbar or vertical headline clipping occurs across mobile, 1366×768 laptop, and 1080p desktop viewports.

## Architecture & Workflow

- **Frontend (`web/`):** Next.js App Router + Tailwind CSS v4 + TypeScript.
- **Backend (`backend/`):** FastAPI + async SQLAlchemy (`seed.py` seeds PostgreSQL/SQLite; keep roster slugs synced with `web/data/vehicle-roster.ts`).
- **Pre-Commit Verification:** Always run `npm run build` in `web/` before committing and ensure zero TypeScript, ESLint, or build errors.
- **Change Reporting:** Always summarize the exact files modified and any brand/data inconsistencies discovered during the edit.
