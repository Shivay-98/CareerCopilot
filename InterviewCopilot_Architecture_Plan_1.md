# InterviewCopilot — Architecture & Implementation Plan

**Product**: AI-powered mock interview platform for student internship/placement prep
**Stack**: Next.js 15 (App Router) · TypeScript · Tailwind · shadcn/ui · MongoDB/Mongoose · JWT · Cloudinary · Gemini API

---

## 1. Product Architecture

### 1.1 System Overview

InterviewCopilot is built as a **modular monolith** on Next.js 15: the App Router serves both the frontend (React Server Components + client components) and the backend (Route Handlers under `app/api`). This keeps deployment simple (single Vercel project) while the codebase internally separates concerns into a clean **service layer**, so it's easy to extract a standalone Node/FastAPI service later if a workload (e.g., heavy PDF parsing or queued AI jobs) needs to scale independently.

```
                         ┌─────────────────────────────┐
                         │        Client (Browser)      │
                         │  Next.js App Router (RSC +   │
                         │  Client Components, Tailwind,│
                         │  shadcn/ui)                  │
                         └───────────────┬──────────────┘
                                          │ HTTPS (fetch)
                                          ▼
                         ┌─────────────────────────────┐
                         │   Next.js Route Handlers     │
                         │   (app/api/**)  = "Backend"  │
                         │  ┌────────────────────────┐ │
                         │  │ Middleware: JWT auth,   │ │
                         │  │ rate limit, validation  │ │
                         │  └────────────────────────┘ │
                         │  ┌────────────────────────┐ │
                         │  │ Service Layer           │ │
                         │  │ (auth/resume/interview/ │ │
                         │  │  evaluation/report/ATS) │ │
                         │  └────────────────────────┘ │
                         └───┬───────────┬────────────┬─┘
                              │           │            │
                  ┌───────────▼──┐ ┌──────▼──────┐ ┌───▼─────────┐
                  │ MongoDB Atlas │ │ Cloudinary  │ │ Gemini API  │
                  │ (Mongoose)    │ │ (resume PDF)│ │ (LLM tasks) │
                  └───────────────┘ └─────────────┘ └─────────────┘
```

### 1.2 Core Modules

| Module | Responsibility |
|---|---|
| **Auth** | Register, login, logout, JWT issuance/refresh, route protection |
| **User/Dashboard** | Profile, aggregated view of resumes + interviews |
| **Resume** | Upload, Cloudinary storage, PDF text extraction, multi-version support |
| **Interview** | Company/role selection, question-set generation, session state |
| **Question Flow** | Serve one question at a time, accept answers, trigger evaluation |
| **Evaluation** | Per-answer AI scoring (score, technical depth, communication, confidence) |
| **Report** | Aggregate per-interview report (strengths, weaknesses, next steps) |
| **History** | List past interviews, reopen reports, compare progress over time |
| **ATS** | Score a resume against ATS heuristics, missing keywords, suggestions |

### 1.3 AI Integration Architecture

All AI calls go through a single `lib/ai/gemini.ts` client wrapper — never called directly from route handlers. This gives one place to handle retries, timeouts, JSON-mode parsing, and provider swapping (Gemini ↔ OpenRouter) without touching business logic.

| AI Task | Input | Output (structured JSON) |
|---|---|---|
| **Resume parsing (post-extraction enrichment)** | Raw extracted PDF text | Structured sections: skills, projects, experience, education |
| **Question generation** | Resume text + company + role | Array of questions tagged `resume_based` \| `technical` \| `behavioral` |
| **Answer evaluation** | Question + user's answer + role context | `score`, `technicalDepth`, `communication`, `confidence`, `suggestions` |
| **Report synthesis** | All Q&A + evaluations for an interview | `overallScore`, `strengths[]`, `weaknesses[]`, `recommendedTopics[]`, `nextSteps[]` |
| **ATS scoring** | Resume text + (optional) target role/JD | `atsScore`, `missingKeywords[]`, `suggestions[]` |

**Design principle**: Every AI call is prompted to return **strict JSON** (schema described in the prompt), parsed server-side with a validator (zod), and persisted immediately — the raw model output is also stored for debugging/audit (`aiRawResponse` field) but never shown to the user directly.

---

## 2. Database Schema (MongoDB Collections)

7 collections total — the 6 required, plus `refreshtokens` for secure JWT rotation (explained in §6).

### 2.1 `users`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `name` | String | required |
| `email` | String | required, unique, indexed |
| `passwordHash` | String | bcrypt hash, never returned in API responses |
| `role` | String enum | `student` \| `admin` (default `student`) |
| `targetCompanies` | String[] | optional, for personalization |
| `activeResumeId` | ObjectId (ref `resumes`) | currently selected default resume |
| `createdAt` / `updatedAt` | Date | timestamps |

### 2.2 `resumes`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `userId` | ObjectId (ref `users`) | indexed |
| `versionLabel` | String | e.g. "Resume v2 - SDE focus" |
| `originalFileName` | String | |
| `cloudinaryUrl` | String | secure URL |
| `cloudinaryPublicId` | String | for deletion/versioning |
| `parsedText` | String | raw extracted text |
| `parsedSections` | Object | `{ skills[], projects[], experience[], education[] }` |
| `atsScore` | Number | latest ATS scan result (cached) |
| `atsMissingKeywords` | String[] | latest scan |
| `atsSuggestions` | String[] | latest scan |
| `atsHistory` | Array | `[{ score, missingKeywords[], suggestions[], scannedAt }]` |
| `isActive` | Boolean | flags the user's current default resume |
| `uploadedAt` | Date | |

### 2.3 `interviews`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `userId` | ObjectId (ref `users`) | indexed |
| `resumeId` | ObjectId (ref `resumes`) | resume used for question generation |
| `company` | String enum | `Amazon` \| `Google` \| `Microsoft` \| `Atlassian` \| `Flipkart` \| ... (extensible list) |
| `role` | String enum | `SDE Intern` \| `Frontend Intern` \| `Backend Intern` \| `Full Stack Intern` |
| `status` | String enum | `in_progress` \| `completed` \| `abandoned` |
| `totalQuestions` | Number | |
| `currentQuestionIndex` | Number | drives "one question at a time" UI |
| `startedAt` | Date | |
| `completedAt` | Date | nullable |

### 2.4 `questions`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `interviewId` | ObjectId (ref `interviews`) | indexed |
| `type` | String enum | `resume_based` \| `technical` \| `behavioral` |
| `text` | String | the question itself |
| `order` | Number | sequence within the interview |
| `topicTags` | String[] | e.g. `["DSA", "System Design", "React"]` |
| `createdAt` | Date | |

### 2.5 `answers`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `interviewId` | ObjectId (ref `interviews`) | indexed |
| `questionId` | ObjectId (ref `questions`) | indexed, unique-per-interview |
| `userId` | ObjectId (ref `users`) | |
| `answerText` | String | |
| `timeTakenSeconds` | Number | |
| `submittedAt` | Date | |
| `evaluation.score` | Number (1–10) | embedded sub-document |
| `evaluation.technicalDepth` | Number (1–10) | |
| `evaluation.communication` | Number (1–10) | |
| `evaluation.confidence` | Number (1–10) | |
| `evaluation.suggestions` | String[] | improvement suggestions |
| `evaluation.aiRawResponse` | Mixed | stored for audit/debug only |
| `evaluation.evaluatedAt` | Date | |

> Evaluation is embedded directly in `answers` (rather than a separate collection) since it's always 1:1 with an answer and read together — matches the 6-collection requirement while keeping reads cheap.

### 2.6 `reports`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `interviewId` | ObjectId (ref `interviews`) | unique index — one report per interview |
| `userId` | ObjectId (ref `users`) | indexed, for history/compare queries |
| `overallScore` | Number | weighted aggregate |
| `avgTechnicalDepth` | Number | |
| `avgCommunication` | Number | |
| `avgConfidence` | Number | |
| `strengths` | String[] | |
| `weaknesses` | String[] | |
| `recommendedTopics` | String[] | |
| `suggestedNextSteps` | String[] | |
| `perQuestionBreakdown` | Array | `[{ questionId, type, score }]` — powers progress charts |
| `generatedAt` | Date | |

### 2.7 `refreshtokens` *(supporting collection — security)*

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `userId` | ObjectId (ref `users`) | indexed |
| `tokenHash` | String | SHA-256 hash of refresh token (never store plaintext) |
| `expiresAt` | Date | TTL-indexed for auto-cleanup |
| `revoked` | Boolean | set true on logout/rotation |
| `createdAt` | Date | |

### 2.8 Relationships Diagram

```
users ──1:N── resumes
users ──1:N── interviews ──N:1── resumes (interview "snapshots" a resume version)
interviews ──1:N── questions
interviews ──1:N── answers ──N:1── questions
interviews ──1:1── reports
users ──1:N── refreshtokens
```

### 2.9 Key Indexes

- `users.email` — unique
- `resumes.userId` — for listing
- `interviews.userId` + `interviews.status` — compound, for dashboard queries
- `questions.interviewId` + `order` — compound, for ordered fetch
- `answers.interviewId` + `questionId` — compound unique
- `reports.interviewId` — unique
- `refreshtokens.expiresAt` — TTL index

---

## 3. API Design (REST)

Base path: `/api`. All protected routes require `Authorization: Bearer <accessToken>` (or httpOnly cookie — see §6).

### 3.1 Auth

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create user, hash password, issue tokens |
| POST | `/api/auth/login` | Public | Validate credentials, issue access + refresh tokens |
| POST | `/api/auth/logout` | Protected | Revoke refresh token |
| POST | `/api/auth/refresh` | Refresh token | Issue new access token (rotates refresh token) |
| GET | `/api/auth/me` | Protected | Return current user (sans password) |

### 3.2 User / Profile

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/users/me` | Protected | Full profile incl. resume/interview counts |
| PATCH | `/api/users/me` | Protected | Update name, target companies, etc. |

### 3.3 Resume

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/resumes` | Protected | Upload PDF (multipart) → Cloudinary → extract text → save |
| GET | `/api/resumes` | Protected | List all versions for the user |
| GET | `/api/resumes/:id` | Protected | Get one resume incl. parsed sections |
| PATCH | `/api/resumes/:id/activate` | Protected | Mark as the active/default resume |
| DELETE | `/api/resumes/:id` | Protected | Delete from Cloudinary + DB |
| POST | `/api/resumes/:id/ats-scan` | Protected | Run ATS scoring, append to `atsHistory` |

### 3.4 Interview

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/interviews` | Protected | Body: `{ company, role, resumeId }` → generates question set |
| GET | `/api/interviews` | Protected | List user's interviews (history), filter by status |
| GET | `/api/interviews/:id` | Protected | Interview detail + progress |
| PATCH | `/api/interviews/:id` | Protected | Update status (e.g., `abandoned`) |
| DELETE | `/api/interviews/:id` | Protected | Delete interview + cascading questions/answers/report |

### 3.5 Question Flow

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/interviews/:id/questions/current` | Protected | Returns the single next unanswered question |
| GET | `/api/interviews/:id/questions` | Protected | Full question list (for review/report screens) |
| POST | `/api/interviews/:id/questions/:questionId/answer` | Protected | Submit answer → triggers async AI evaluation → returns evaluation |

### 3.6 Report

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/interviews/:id/report` | Protected | Generate report (called once all questions answered) |
| GET | `/api/interviews/:id/report` | Protected | Fetch existing report |
| GET | `/api/reports` | Protected | All reports for history view |
| GET | `/api/reports/compare?ids=a,b,c` | Protected | Side-by-side progress comparison |

### 3.7 Error / Response Conventions

- Success: `{ success: true, data: ... }`
- Error: `{ success: false, error: { code, message } }`
- Standard HTTP codes: `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `422` AI parse failure, `429` rate-limited, `500` server error.

---

## 4. Folder Structure

```
interviewcopilot/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                 # protected layout, checks session
│   │   ├── dashboard/page.tsx
│   │   ├── profile/page.tsx
│   │   ├── resumes/
│   │   │   ├── page.tsx               # list + upload
│   │   │   └── [id]/page.tsx          # resume detail + ATS panel
│   │   └── interviews/
│   │       ├── page.tsx               # history list
│   │       ├── new/page.tsx           # company/role selection
│   │       └── [id]/
│   │           ├── page.tsx           # live Q&A flow
│   │           └── report/page.tsx    # report view
│   ├── api/
│   │   ├── auth/
│   │   │   ├── register/route.ts
│   │   │   ├── login/route.ts
│   │   │   ├── logout/route.ts
│   │   │   ├── refresh/route.ts
│   │   │   └── me/route.ts
│   │   ├── users/me/route.ts
│   │   ├── resumes/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── activate/route.ts
│   │   │       └── ats-scan/route.ts
│   │   ├── interviews/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── route.ts
│   │   │       ├── questions/
│   │   │       │   ├── route.ts
│   │   │       │   ├── current/route.ts
│   │   │       │   └── [questionId]/answer/route.ts
│   │   │       └── report/route.ts
│   │   └── reports/
│   │       ├── route.ts
│   │       └── compare/route.ts
│   ├── layout.tsx
│   └── page.tsx                       # landing page
│
├── lib/
│   ├── db.ts                          # Mongoose connection (cached)
│   ├── auth/
│   │   ├── jwt.ts                     # sign/verify access & refresh tokens
│   │   ├── password.ts                # bcrypt hash/compare
│   │   └── session.ts                 # cookie helpers
│   ├── cloudinary.ts
│   ├── pdf/
│   │   └── extractText.ts
│   ├── ai/
│   │   ├── client.ts                  # Gemini/OpenRouter wrapper
│   │   └── prompts/
│   │       ├── questionGeneration.ts
│   │       ├── evaluation.ts
│   │       ├── reportSynthesis.ts
│   │       └── atsScoring.ts
│   ├── validators/                    # zod schemas per route
│   ├── rateLimit.ts
│   └── apiResponse.ts                 # response/error shape helpers
│
├── models/
│   ├── User.ts
│   ├── Resume.ts
│   ├── Interview.ts
│   ├── Question.ts
│   ├── Answer.ts
│   ├── Report.ts
│   └── RefreshToken.ts
│
├── services/                          # business logic, called by route handlers
│   ├── authService.ts
│   ├── resumeService.ts
│   ├── interviewService.ts
│   ├── evaluationService.ts
│   ├── reportService.ts
│   └── atsService.ts
│
├── components/
│   ├── ui/                            # shadcn primitives
│   ├── shared/                        # Navbar, Sidebar, ProtectedRoute, Loading
│   ├── dashboard/                     # StatsCard, RecentInterviews
│   ├── resume/                        # UploadDropzone, ResumeCard, ATSPanel
│   ├── interview/                     # CompanyRoleSelector, QuestionCard, AnswerBox, Timer
│   └── report/                        # ScoreRadar, StrengthsList, ProgressCompareChart
│
├── hooks/
│   ├── useAuth.ts
│   ├── useInterviewSession.ts
│   └── useResumes.ts
│
├── types/
│   └── index.ts                       # shared TS interfaces (User, Resume, Interview, ...)
│
├── middleware.ts                      # Next.js middleware: route protection
├── .env.local
└── package.json
```

---

## 5. User Flow Diagrams

### 5.1 Auth Flow

```
[Landing] → [Register Form] → POST /auth/register
                                    │
                          hash password, create user,
                          issue access + refresh tokens
                                    │
                                    ▼
                          [Redirect → Dashboard]

[Login Form] → POST /auth/login → verify password → issue tokens → [Dashboard]

Protected route hit (no/expired access token)
        │
        ▼
middleware.ts checks cookie → if expired, client calls /auth/refresh
        │
        ├── valid refresh token → new access token → continue
        └── invalid/revoked → redirect → [Login]
```

### 5.2 Resume Upload Flow

```
[Resumes Page] → select PDF → POST /api/resumes (multipart)
        │
        ▼
 validate file (mime=pdf, size<5MB, magic bytes)
        │
        ▼
 upload buffer → Cloudinary (resource_type: raw)
        │
        ▼
 extract text from PDF (pdf-parse) ──► parsedText
        │
        ▼
 (optional) AI enrichment → parsedSections {skills, projects, experience, education}
        │
        ▼
 save Resume doc (versioned, isActive flag if first upload)
        │
        ▼
 [Resume card appears in list] ──► user can trigger ATS scan
```

### 5.3 Interview Creation + Question Generation

```
[Interviews → New] → select Company + Role + Resume version
        │
        ▼
 POST /api/interviews { company, role, resumeId }
        │
        ▼
 interviewService.create()
   ├── create Interview doc (status: in_progress)
   ├── call AI: questionGeneration(resumeText, company, role)
   │       → returns N questions tagged resume_based/technical/behavioral
   └── bulk-insert Question docs (ordered)
        │
        ▼
 [Redirect → /interviews/:id]  (Question Flow screen)
```

### 5.4 Question Flow + Evaluation

```
[Interview Page] → GET /questions/current → render Question 1
        │
        ▼
 user types answer → submit → POST /questions/:qid/answer
        │
        ▼
 answerService.submit()
   ├── save Answer doc (answerText, timeTaken)
   ├── call AI: evaluate(question, answer, role)
   │       → { score, technicalDepth, communication, confidence, suggestions }
   └── update Answer.evaluation
        │
        ▼
 increment interview.currentQuestionIndex
        │
        ├── more questions remain → fetch next question → repeat
        └── last question answered → POST /interviews/:id/report
                                              │
                                              ▼
                                  reportService.generate()
                                  aggregates all answers/evaluations
                                  → AI: reportSynthesis()
                                  → save Report doc
                                              │
                                              ▼
                                  [Redirect → Report Page]
```

### 5.5 ATS Scan Flow

```
[Resume Detail Page] → "Run ATS Scan" → POST /resumes/:id/ats-scan
        │
        ▼
 atsService.scan(resumeText)
   → AI: atsScoring(resumeText) → { atsScore, missingKeywords[], suggestions[] }
        │
        ▼
 update resume.atsScore / atsMissingKeywords / atsSuggestions
 push entry into resume.atsHistory[]
        │
        ▼
 [ATS Panel renders score gauge + keyword chips + suggestion list]
```

### 5.6 History & Compare Flow

```
[Interviews History] → GET /api/interviews?status=completed
        │
        ▼
 list cards (company, role, date, overallScore)
        │
        ├── click card → GET /interviews/:id/report → [Report Page]
        └── select multiple → GET /reports/compare?ids=... → [Compare View: trend chart of overallScore over time, per-skill radar deltas]
```

---

## 6. Security Architecture

| Concern | Approach |
|---|---|
| **Password hashing** | bcrypt, cost factor 12; never log or return `passwordHash` |
| **JWT strategy** | Short-lived **access token** (15 min, httpOnly cookie) + long-lived **refresh token** (7 days, httpOnly + `Secure` + `SameSite=Strict` cookie) |
| **Refresh rotation** | Each `/auth/refresh` call issues a new refresh token and **revokes the old one** (stored hashed in `refreshtokens`, TTL-indexed); detects reuse of a revoked token as a possible theft signal and invalidates all sessions for that user |
| **Route protection** | `middleware.ts` intercepts `(dashboard)` routes, verifies access token, redirects unauthenticated users to `/login` |
| **File validation** | On upload: enforce `.pdf` mime type, check magic bytes (`%PDF-`), cap size (e.g. 5MB), reject macro-laden or non-PDF disguised files |
| **Rate limiting** | Sliding-window limiter (e.g., Upstash Redis or in-memory for dev) on: `/auth/login` (brute-force protection), `/auth/register`, and all AI-calling endpoints (question generation, evaluation, ATS) since these are the most expensive |
| **Input validation** | zod schemas on every route handler body/query before touching the service layer |
| **Authorization** | Every resource query scoped by `userId` from the verified token — never trust a client-supplied user ID |
| **Secrets** | All API keys (Gemini, Cloudinary, JWT secrets, Mongo URI) in environment variables, never committed |
| **Transport** | HTTPS enforced in production (Vercel default); secure cookies only |
| **CORS** | API routes same-origin by default; if a separate frontend domain is ever used, explicit allow-list |

---

## 7. Deployment Architecture

```
┌──────────────┐      ┌────────────────────┐      ┌───────────────┐
│   Vercel     │      │   MongoDB Atlas     │      │  Cloudinary   │
│ (Next.js app:│◄────►│  (users, resumes,   │      │ (resume PDFs) │
│  frontend +  │      │   interviews, etc.) │      │               │
│  API routes) │      └────────────────────┘      └───────────────┘
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  Gemini API  │
│ (or OpenRouter)
└──────────────┘
```

**Default plan**: Since the backend is implemented as Next.js Route Handlers, the entire app (frontend + API) deploys as a **single Vercel project** — no separate Render/Railway service is required for the MVP.

**When to introduce Render/Railway**: only if a workload needs to run outside Vercel's serverless execution limits — e.g., a background job queue for batch resume re-parsing, long-running AI report generation, or a dedicated FastAPI microservice for advanced PDF/NLP processing. This is called out explicitly as a **Phase 2 decision**, not part of the MVP critical path.

| Service | Role |
|---|---|
| Vercel | Hosts Next.js app (SSR/RSC pages + `/api` route handlers), environment variables, preview deployments per PR |
| MongoDB Atlas | Managed DB cluster, IP allow-list or VPC peering, daily backups |
| Cloudinary | Resume PDF storage, signed upload presets, auto-delete on resume deletion |
| Gemini API / OpenRouter | LLM calls for question generation, evaluation, report synthesis, ATS scoring |
| (Optional) Render/Railway | Only if a standalone Node/FastAPI worker is introduced later |

---

## 8. Development Roadmap

| Phase | Scope | Est. Duration |
|---|---|---|
| **0. Project setup** | Repo, Next.js + TS + Tailwind + shadcn init, Mongo connection, env config, base layout | 1–2 days |
| **1. Auth module** | Register/login/logout, JWT issuance + refresh rotation, protected middleware | 3–4 days |
| **2. Resume module** | Upload UI, Cloudinary integration, PDF text extraction, multi-version list/activate | 4–5 days |
| **3. Interview setup** | Company/role selector, AI question generation, Interview + Question persistence | 5–6 days |
| **4. Question flow + evaluation** | One-at-a-time UI, answer submission, AI evaluation pipeline | 5–6 days |
| **5. Report module** | Aggregation logic, AI report synthesis, report UI (radar/score cards) | 4–5 days |
| **6. History & compare** | Interview list, reopen report, multi-interview progress comparison | 3–4 days |
| **7. ATS module** | ATS scan trigger, scoring prompt, keyword/suggestion UI | 3–4 days |
| **8. Security hardening** | Rate limiting, file validation edge cases, refresh-token reuse detection, audit | 2–3 days |
| **9. Polish & QA** | Responsive UI pass, loading/error states, empty states, accessibility | 4–5 days |
| **10. Deployment** | Vercel + Atlas + Cloudinary prod config, env secrets, smoke tests | 2–3 days |

**Total MVP estimate**: ~5–6 weeks for a single developer working steadily; faster with parallelization across modules.

---

## 9. Open Decisions Before Implementation

These should be confirmed before writing code:

1. **Gemini vs OpenRouter** — pick one as the primary provider for v1 (OpenRouter gives model flexibility; Gemini is simpler to integrate directly). The `lib/ai/client.ts` wrapper is designed to make this swappable either way.
2. **Question count per interview** — fixed (e.g., 8: 3 resume-based, 3 technical, 2 behavioral) or configurable by the user at creation time?
3. **Resume parsing depth** — is raw text + AI-enriched sections sufficient, or do you want structured field extraction validated against a strict schema (more reliable but more engineering)?
4. **Synchronous vs background evaluation** — evaluate each answer immediately (simpler, slightly slower UX per question) vs. queue it and let the user move on (faster UX, more infra). Recommended for MVP: synchronous.
5. **Company/role list** — fixed enum (cleaner data, easier prompt-tuning per company) vs. free text (more flexible, harder to validate/tune). Recommended: fixed enum with an "Other" fallback.
6. **Admin/analytics needs** — any requirement for an admin view (e.g., usage stats across all students) in v1, or strictly out of scope?

---

## 10. Next Steps

Once this architecture is approved:
1. Scaffold the project structure (§4).
2. Implement Mongoose models (§2) with validation.
3. Build the Auth module end-to-end (§5.1) before anything else — every other module depends on it.
4. Proceed module-by-module per the roadmap (§8), with the AI client wrapper (§1.3) built early since Resume, Interview, Evaluation, Report, and ATS all depend on it.
