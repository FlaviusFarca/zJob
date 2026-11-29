# zJob — Modern Hiring Platform for Romania

**zJob** is a full-stack, bilingual (**Romanian / English**) hiring platform connecting Romanian job seekers with verified local employers. Built to eliminate application bureaucracy on the candidate side and streamline applicant triage on the employer side.

---

## Key Features

### For Candidates
- **Job Discovery & Smart Filtering:** Search and filter active openings by work mode (`Remote`, `Hybrid`, `On-site`), city, experience level, employment type, and salary range.
- **Reusable Digital CV & Public Profile:** Structured profile with skills, work experience, education, certifications, projects, and printable CV preview (`/p/:username`).
- **One-Click Apply & Live Tracking:** Apply using the reusable profile, track pipeline status (`New`, `Viewed`, `Interview`, `Accepted`, `Rejected`), withdraw early applications, and manage interview proposals.
- **Saved Jobs & Job Alerts:** Bookmark roles and configure custom job alerts.

### For Employers
- **Company Verification & Team Management:** Submit company details (CUI validation) for verification and manage multiple companies.
- **Job Publishing with Live Card Preview:** Structured job creation form with auto-saved user-scoped drafts and a real-time candidate card preview.
- **ATS Applicant Triage:** Built-in skill-match scoring, screening progress KPI strip, progressive-disclosure filters (ATS match, experience, education, availability, language, city), internal team notes, pipeline stage controls, interview scheduling, and CSV export.

### For Platform Administrators
- **Company Verification Queue:** Review pending company submissions, inspect private verification documents via short-lived signed URLs, and approve or reject with reasons.
- **Job Moderation:** Monitor and moderate active/suspended listings across the platform.

---

## Security & Architecture Highlights

- **PostgreSQL Row Level Security (RLS):** Granular per-role policies (`candidat`, `angajator`, `admin`) across all tables with `BEFORE INSERT` / `BEFORE UPDATE` immutability triggers, `WITH CHECK` ownership enforcement, and server-side anti-spam quotas.
- **Secure Public Data Access:** Public candidate profiles and job listings are served via scoped `SECURITY DEFINER` RPCs and explicit column allowlists (no PII leakage).
- **Hardened Edge Function:** `send-notification-email` authenticates incoming database webhooks via constant-time `x-webhook-secret` verification, validates notification existence in DB, escapes HTML, and restricts links to safe relative paths.
- **Frontend & HTTP Defenses:** Strict URL scheme allowlisting (`toSafeHttpUrl`), CSV formula-injection neutralization, sanitized PostgREST search filters, hCaptcha protection, global session revocation on password reset, and HTTP security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `HSTS`, `nosniff`) via `vercel.json` / `public/_headers`.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router 6, i18next (RO / EN), Tailwind CSS + custom design tokens (`DESIGN.md`)
- **Backend:** Supabase (PostgreSQL 17, Auth, Row Level Security, Storage, Realtime, Deno Edge Functions)
- **Email Delivery:** Resend API (via Supabase Edge Function)
- **Bot Protection:** hCaptcha
- **Testing:** Vitest & React Testing Library

---

## Demo Accounts

You can explore the live application using the following demo accounts:

| Role | Email | Password |
|---|---|---|
| **Candidate** | `demo.candidat@zjob.ro` | `DemoCandidat2026!` |
| **Employer** | `demo.angajator@zjob.ro` | `DemoAngajator2026!` |

---

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/FlaviusFarca/zJob.git
   cd zJob
   npm install
   ```

2. **Configure environment variables:**
   Create a `.env` file in the project root:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_HCAPTCHA_SITEKEY=your-hcaptcha-sitekey
   ```

3. **Run database migrations:**
   Apply the SQL migrations in `supabase/migrations/` (`001_schema.sql` through `020_security_hardening_v2.sql`) to your Supabase project.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Build for production:**
   ```bash
   npm run build
   ```

---

## Deployment (Vercel)

This repository includes a pre-configured `vercel.json` with SPA rewrites and HTTP security headers.

1. Import `FlaviusFarca/zJob` in [Vercel](https://vercel.com/new).
2. Add the environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_HCAPTCHA_SITEKEY`.
3. Deploy — Vite builds automatically to `dist/`.
