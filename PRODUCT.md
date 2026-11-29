# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

zJob serves two primary audiences equally in the Romanian hiring market:

- **Candidates (Romanian job seekers):** people actively browsing and applying for roles across Romania (including remote and hybrid positions) who want to avoid repeatedly filling out forms or re-uploading tailored resumes for every application.
- **Employers (local SMB and tech companies):** hiring managers and small recruiting teams who need to verify their company, publish structured job listings, evaluate candidates efficiently, and manage applicants in one place.
- **Platform Administrators (internal):** operators who review company verification requests and moderate job listings.

## Product Purpose

zJob is a modern hiring platform connecting Romanian job seekers with verified local employers. It exists to eliminate application bureaucracy on the candidate side and streamline applicant triage on the employer side. Success means candidates can discover relevant roles, understand their fit immediately, and apply in one click using a reusable structured CV, while employers can verify their company, publish clear openings, and move qualified applicants through screening and interviews without friction.

## Positioning

**Complete your structured digital CV once, then apply to as many jobs as you want in one click with transparent skill-match scoring.** Rather than forcing candidates through repetitive external application portals or unstructured PDF-only submissions, zJob centers both sides around a structured candidate profile (experience, education, skills, projects, certifications, and clean PDF export) paired directly with skill-match visibility and an in-app application workflow.

## Operating Context

- **Candidate workflow:** browse jobs publicly without an account (`/job-board`, `/jobs/:id`, `/companies/:id`), build a structured digital CV (`/profile`, shareable via `/p/:username`, with PDF preview/export), save jobs, configure custom job alerts (`/alerts`), apply with one click, track application stages (`/applications`), and communicate with employers via in-app threads and notifications.
- **Employer workflow:** register and add a company (`/dashboard/company/new`) with Romanian CUI lookup (via ANAF API) and domain/admin verification, manage company team members, create and edit structured job listings (work mode, experience level, salary range, location), triage applicants with skill-match indicators, and coordinate interviews and messages in-app.
- **Admin workflow:** verify employer company submissions (`/admin/verifications`) and moderate active listings (`/admin/jobs`).
- **Languages:** Bilingual interface in **Romanian (default)** and **English**, switchable in-app via `i18next`.

## Capabilities and Constraints

- **Confirmed core capabilities (implemented in codebase):**
  - Role-based authentication and routing (`candidat`, `angajator`, `admin`) backed by Supabase, with hCaptcha protection on auth flows.
  - Public job board with filtering (search, city, work mode, experience level, education) and public company/candidate profile pages.
  - Structured digital CV builder (personal details, experience, education, skills, projects, certifications) with PDF preview/export.
  - Skill-matching engine comparing candidate profiles against job requirements.
  - Application lifecycle tracking, withdrawal, rejection reasons, interview scheduling, in-app messaging threads, and email/in-app notifications.
  - Romanian company CUI lookup (`src/utils/anafApi.js`) and admin verification workflow.
  - GDPR cookie consent banner and legal pages (`/termeni`, `/confidentialitate`, `/cookie-uri`).
- **Durable constraints:**
  - All user-facing copy and workflows must support both **Romanian (default)** and **English**.
  - Existing route structure, role boundaries, and Supabase-backed data model are authoritative unless explicitly changed.
- **Undecided product facts (do not invent):**
  - Pricing model, paid employer tiers, and commercial packaging are not defined.
  - Final legal entity details and lawyer-reviewed Terms / Privacy Policy copy are not yet finalized (current legal pages carry a demo disclaimer).
  - Target accessibility compliance level (e.g., WCAG standard) is not formally specified yet.

## Brand Commitments

- **Official brand name:** `zJob` (used across all user-facing surfaces; repository/package name `jobusor` is internal only).
- **Language & voice:** Bilingual Romanian (default) and English; direct, practical, low-bureaucracy tone.

## Evidence on Hand

- **Live application data:** Active job listings and counts are loaded dynamically from Supabase (with test-job filtering in production).
- **Absences (do not fabricate):** No confirmed customer testimonials, press mentions, partner logos, satisfaction benchmarks, or hiring volume guarantees exist in the repository. Future work must not invent social proof, statistics, or customer quotes.

## Product Principles

1. **Build once, apply everywhere:** Candidate profile data should stay structured and reusable across one-click applications, skill matching, public profiles, and PDF export.
2. **Equal clarity for both sides:** Every workflow must respect both the candidate's time and the employer's triage speed—no unnecessary forms or dead-end states.
3. **Trust through real verification and transparency:** Highlight verified company status, clear role metadata (work mode, location, salary when provided), and honest skill-match signals rather than hype.
4. **Bilingual by default:** Treat Romanian and English as first-class experiences across navigation, forms, notifications, and validation messages.
5. **No fabricated proof:** Surface real database activity and concrete product capabilities; never pad surfaces with invented metrics, logos, or testimonials.
