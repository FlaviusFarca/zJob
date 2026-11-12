# Plan — Redesign vizual + fluxuri UX pentru partea de angajator (zJob / jobusor)

**Scop:** Opțiunea B — redesign vizual al paginilor angajator + noi fluxuri UX (draft-uri de joburi, închidere/arhivare joburi, filtrare + acțiuni în masă pentru candidaturi, programare interviu clară, checklist de încorporare angajator, contor aplicări vizualizate). Fără modificări de schema DB (se folosesc coloanele existente).

---

## Context (confirmat din cod)

Rolurile: `candidat`, `angajator`, `admin` (tabela `profiles.role`).
Flux angajator existent:
- `AuthPage` → înregistrare cu `role=angajator`
- `DashboardPage` → `AngajatorView` (statistici, acțiuni rapide, joburi recente, firme)
- `AddCompanyPage` → CUI (ANAF) + document → `companies.status='pending'`
- `CompanyStatusPage` → timeline verificare, status `pending/verified/rejected`
- `CreateJobPage` → job `status='activ'` doar dacă compania e `verified`
- `EmployerJobsPage` → listă joburi (tabel), link la aplicații
- `EmployerApplicationsPage` → candidaturi per job, schimbare status, respingere cu motiv, programare interviu, chat (doar după `acceptata`)

Probleme identificate (vizuale/UX):
- Paginile angajator folosesc inline-style-uri și culori brute (`#64748b`, `#dc2626`), nu sunt conectate la sistemul de design din `src/index.css` (folosit de landing/auth). Nu există componentă partajată.
- Fără stări de încărcare/skeletoane, goale simplu text; `dash-main` limita 1000px.
- `CreateJobPage`: fără previzualizare, fără draft, câmpuri lungi obligatorii fără ghidare.
- `EmployerJobsPage`: nu arată contor candidaturi/job; badge status greșit (`suspendat` → roșu/rejected); fără UI de închidere job (DB are `inchis` fără interfață).
- `EmployerApplicationsPage`: 415 de linii inline-style; fără filtrare/sortare candidaturi; fără acțiuni în masă; programare interviu inline fără calendar clar; chat deblocat doar după acceptare.
- `CompanyStatusPage`: fără estimată timp verificare, fără reîncărare documente după respingere.

---

## Decizii de design (rezolvate)

1. **Nu se modifică schema DB.** Se folosesc coloanele existente: `jobs.status` (`activ`, `inchis`, `suspendat`), `jobs.salary_min/max`, `applications.status` (`noua`, `vizualizata`, `acceptata`, `respinsa`), `applications.rejection_reason`, `interviews.scheduled_at/status`.
2. **Sistem de design unificat:** folosește variabilele CSS din `src/index.css` (`--c-accent`, `--c-dark`, `--c-text`, `--c-border`, `--radius-*`, `--shadow-*`) + componentă `EmpLayout` (sidebar angajator) + `EmpStatCard`, `EmpEmptyState`, `EmpSectionHeader`, `EmpTable`, `EmpStatusBadge`, `EmpButton`.
3. **Navigare angajator:** sidebar stânga (`/dashboard`, `/dashboard/companies`, `/dashboard/company/new`, `/dashboard/jobs`, `/dashboard/jobs/new`, `/dashboard/jobs/:id/applications`, `/dashboard/settings`) — reutilizează `Navbar` pentru topbar sau sidebar dedicat pe rotațiile `/dashboard/*`.
4. **Stare draft job:** `CreateJobPage` poate salva ca draft (job `status` rămâne `activ` în DB, dar se adaugă un flag vizual local `draft: true` + buton "Publică"; nu se introduce coloană nouă — draft-ul e marcat printr-un sesiune locală / localStorage și se publică la submit). *Decizie: draft local-only, fără migrație.*
5. **Închidere job:** buton "Închide anunțul" → setează `jobs.status='inchis'` (RLS permite update employer own jobs). Jobul închis nu mai apare în board-ul public (policy `status='activ'`).
6. **Candidaturi:** filtrare rapidă (nouă / vizualizată / acceptată / respinsă), sortare (dată, nume), selectare multiplă + acțiuni în masă (marchează vizualizată, respinge cu motiv, acceptă). Programare interviu în modal dedicat cu `<input type="datetime-local">` + link + mesaj, deschis de pe fila candidatului.
7. **Checklist încorporare angajator:** pe dashboard, pași: 1) completează profil companie, 2) adaugă firma (CUI), 3) așteaptă verificare, 4) postează primul job. Progres vizual (bara/pași).
8. **Contor aplicații vizualizate:** `EmployerJobsPage` arată `totalApplications` și `pendingApplications` (nouă) per job, preluate din relația `applications`.
9. **i18n:** toate string-urile noi adăugate în `ro.json`/`en.json` (chei `employer.*` există parțial; se extind).
10. **Responsive:** sidebar colapsă în meniu pe mobile (< 900px); tabele fac scroll orizontal.

---

## Scenarii (acceptance)

S1. Angajatorul intră pe dashboard și vede checklist de încorporare + statistici (joburi active, candidaturi noi, firme).
S2. Angajatorul adaugă firmă (CUI + doc) → vede timeline verificare + estimată; după respingere poate reîncărca document și retrimite.
S3. Angajatorul creează job → salvează ca draft → mai târziu publichează; jobul apare în board.
S4. Angajatorul vede lista joburilor cu contor candidaturi (total + noi) și poate închide un job (status `inchis`).
S5. Angajatorul deschide aplicațiile unui job, filtrează "Nouă", selectează mai multe, le marchează vizualizate / respinse (cu motiv) / acceptate.
S6. După acceptare, angajatorul programează interviu (dată/oră, link, mesaj) în modal clar; candidatul primește notificare (tabela `notifications` există — se folosește).
S7. Angajatorul deschide chat cu candidatul doar după `acceptata`.

---

## Task list (ordine de implementare)

Fiecare task este verificabil prin rularea `npm run dev` + test manual în browser.

### 0. Infra design system
- [ ] Adăugă variabile CSS lipsă în `src/index.css` (dacă nu există): `--c-bg`, `--c-surface`, `--radius-md` deja există; verifică `--c-text-secondary`.
- [ ] Creează `src/components/emp/` cu componente partajate: `EmpLayout.jsx` (sidebar + main), `EmpSidebar.jsx`, `EmpStatCard.jsx`, `EmpEmptyState.jsx`, `EmpSectionHeader.jsx`, `EmpTable.jsx`, `EmpStatusBadge.jsx` (reutilizează `StatusBadge`), `EmpButton.jsx`, `EmpLoading.jsx`, `EmpSkeleton.jsx`.
- [ ] Refactor `Navbar` pentru a nu se suprapune cu sidebar-ul angajator pe `/dashboard/*` (opțional: topbar rămâne, sidebar e opțional).

### 1. Dashboard angajator (AngajatorView)
- [ ] Reface `AngajatorView` în `DashboardPage.jsx` (înlocuiește inline-style-uri) cu: salut, 4 stat-cards (joburi active, candidaturi totale, candidaturi noi, firme), checklist de încorporare (4 pași), acțiuni rapide (Postează job, Adaugă firmă, Vezi joburi), joburi recente în tabel.
- [ ] Checklist salvează progresul în localStorage (fără DB).
- [ ] Stateless: când nu sunt firme → afișează `EmpEmptyState` cu CTA "Adaugă firmă".

### 2. Firma angajator (AddCompany + CompanyStatus)
- [ ] Reface `AddCompanyPage` cu `EmpLayout`, validări clare, upload document cu previzualizare nume/dimensiune, erori inline.
- [ ] Reface `CompanyStatusPage`: timeline cu estimată (creat + 5 zile din `auto_approve_at`), secțiune "Reîncarcă document" pentru `rejected`, buton "Retrimite cerere".

### 3. Joburi angajator (EmployerJobs + CreateJob)
- [ ] Reface `CreateJobPage`: form în secțiuni (Firma, Detalii job, Locație, Salariu), salvare ca draft (buton secundar "Salvează ca draft"), buton primar "Postează și publică", previzualizare scurtă a titlului/locației.
- [ ] Reface `EmployerJobsPage`: tabel cu coloane Titlu, Companie, Tip, Loc, Salariu, Postat, Status, Candidaturi (total/nouă), Acțiuni (Vezi aplicații, Editează, Închide/Deschide). Badge status corect (activ=verde, suspendat=galben, închis=gri).
- [ ] Acțiune "Închide job" → PATCH `jobs.status='inchis'` + mesaj de confirmare (toast/alert).

### 4. Aplicații angajator (EmployerApplications)
- [ ] Reface `EmployerApplicationsPage`: filtre rapide (Toate/Nouă/Vizualizată/Acceptată/Respinsă), sortare (dată/nume), selectare multiplă + bara de acțiuni în masă (Marchează vizualizate, Respinge cu motiv, Acceptă).
- [ ] Fiecard candidat: avatar inițiale, nume, data aplicație, status badge, scrisoare de intenție, abilități, CV PDF (signed URL), secțiune interviu.
- [ ] Modal "Programare interviu": dată/oră (`datetime-local`), link (Meet/Zoom), mesaj opțional, buton Trimite + Anulează. Salvează în `interviews`; actualizează `applications.status` dacă e cazul.
- [ ] Chat deblocat după `acceptata` (ChatWindow existent — reutilizează).

### 5. i18n
- [ ] Adăugă chei noi în `ro.json` și `en.json`: `employer.draft`, `employer.publish`, `employer.close_job`, `employer.reopen_job`, `employer.applications_total`, `employer.applications_new`, `employer.onboarding.*`, `employer.interview.schedule`, `employer.interview.send`, `employer.bulk.*`, `status.inchis` etc.

### 6. QA & validare
- [ ] `npm run dev` — pornește serverul, navighează toate rotațiile angajator.
- [ ] Verifică RLS: angajatorul nu vede joburile altor companii; nu poate posta job fără firmă verificată.
- [ ] Verifică responsive (< 900px, < 640px).
- [ ] Verifică i18n (ro/en) — textul nu e hardcodat în engleză în paginile refacute.

---

## Limite / out of scope

- Fără migrații DB noi (fără opțiunea C).
- Fără backend email real (tabela `email_logs` există, dar se poate mock/păstra logging existent).
- Fără autentificare socială, reset password e deja existent.
- Fără redesign paginile candidat/admin (fără cerere explicită).
- Nu se schimbă `jobs.status` din `activ` la altceva la submit inițial (jobul rămâne publicat imediat dacă compania e verificată — comportament existent păstrat).

---

## Rollback / riscuri

- Refacerea CSS-ului e pur frontend; dacă ceva e broken, revert la commit anterior (git disponibil).
- Draft-ul jobului e localStorage-only: ștergerea datelor de browser pierde draft-urile nepublicate — acceptat (fără schema nouă).
- RLS nu e modificat; toate scrierile respectă policile existente.

---

## Criteriu de finalizare

Planul e implement-ready: un agent poate executa task-urile în ordine fără să mai intrebe despre scop, schema sau design system. Orice modificare de schema sau nou tabel trebuie aprobat separat (opțiunea C).