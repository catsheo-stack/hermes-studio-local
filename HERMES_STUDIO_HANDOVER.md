# Hermes Studio — Developer Handover Document

**Version:** 1.0 (Phase 1 — UI Shell & Database Structure)
**Date:** 2 July 2026
**Platform:** Base44 (React + Vite + Tailwind CSS + shadcn/ui)
**Status:** Phase 1 complete — all screens built with mock data. Intelligence, automation, and integration layers pending.

---

## 1. App Overview

Hermes Studio is a premium, AI-powered real estate operations dashboard designed as a centralised management hub for real estate consultants. It serves as a bespoke advisory operating system — deliberately avoiding a generic CRM aesthetic in favour of a calm, elegant, premium interface.

The application is built in phases:

| Phase | Scope | Status |
|-------|-------|--------|
| **Phase 1** (current) | UI shell, database structure, mock data, manual workflows | ✅ Complete |
| **Phase 2** (planned) | Hermes Brain integration (AI extraction, draft generation, persona analysis) | ⏳ Pending |
| **Phase 3** (planned) | HermesPy automation layer (scheduled tasks, email polling, auto-reminders) | ⏳ Pending |
| **Phase 4** (planned) | External messaging integrations (Gmail, Telegram, SMS) | ⏳ Pending |

### Design System
- **Fonts:** Playfair Display (headings/display), Inter (body) — loaded via Google Fonts in `src/index.css`
- **Colour palette:** Warm neutrals — cream/warm-white backgrounds (`hsl(40, 20%, 97%)`), charcoal foreground (`hsl(30, 10%, 15%)`), soft gold accents (`hsl(40, 50%, 55%)`)
- **Component library:** shadcn/ui (New York style) with Radix UI primitives
- **Styling:** Tailwind CSS with CSS custom properties for design tokens defined in `src/index.css` and mapped in `tailwind.config.js`

### Tech Stack
- **Frontend:** React 18, React Router DOM 6, Tailwind CSS, shadcn/ui
- **Backend:** Base44 BaaS (entities, auth, SDK)
- **Key libraries:** moment (dates), recharts (charts), lucide-react (icons), @tanstack/react-query (data), react-hook-form, react-markdown

---

## 2. User Workflow

### Primary User
A real estate consultant (admin role) who manages multiple client journeys simultaneously.

### Daily Flow

```
┌─────────────────────────────────────────────────────────┐
│                    DAILY OPERATIONAL FLOW                │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  1. OPEN DASHBOARD                                      │
│     → Sees urgent tasks, pending drafts, hot buyers,   │
│       paused sellers, overdue reminders                │
│                                                         │
│  2. REVIEW AI INBOX                                     │
│     → Reads AI-analysed email summaries                 │
│     → Reviews detected contact, property, workflow,    │
│       persona, intent, urgency, confidence              │
│     → Marks emails as reviewed / actioned / dismissed   │
│                                                         │
│  3. APPROVE DRAFTS                                      │
│     → Three-column review: Original Email → Analysis → │
│       Draft Reply                                       │
│     → Approve / Edit / Regenerate / Reject /            │
│       No Reply Needed                                   │
│     → Sensitivity flags highlighted                     │
│                                                         │
│  4. CHECK CALENDAR & REMINDERS                          │
│     → List or Calendar view                             │
│     → Filter by: today, week, overdue, upcoming,       │
│       waiting on client, waiting on team                │
│                                                         │
│  5. MANAGE CONTACTS                                      │
│     → Search/filter by role                             │
│     → Open contact profile → see workflows, tasks,    │
│       reminders, linked properties, timeline            │
│                                                         │
│  6. MANAGE PROPERTIES                                    │
│     → Search/filter by campaign status                  │
│     → Open property profile → see facts, outgoings,    │
│       linked contacts, workflows, timeline              │
│                                                         │
│  7. REVIEW WORKFLOW BOARD                                │
│     → Kanban view grouped by 6 workflow types          │
│     → Filter by journey type                            │
│                                                         │
│  8. CONFIGURE PROTOCOLS (as needed)                     │
│     → Edit reply styles, reminder rules, no-reply      │
│       rules, persona rules, sensitive email rules      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Six Core Workflows

| Workflow Type | Description | Key Stages |
|--------------|-------------|------------|
| **Buyer Journey** | From initial enquiry through to purchase | enquiry → inspection → offer → contract → settlement |
| **Seller Journey** | From listing through to sale | listing → campaign → offer → contract → settlement |
| **Settlement Journey** | Settlement coordination | pre-settlement → settlement → post-settlement |
| **Property Access** | Key access, inspections, entry | request → approve → schedule → complete |
| **Internal Operations** | Administrative tasks | created → assigned → in_progress → completed |
| **Client Care** | Ongoing relationship maintenance | check-in → follow-up → review → nurture |

---

## 3. Screens and Purpose

### Route Map

| Route | Page File | Purpose |
|-------|-----------|---------|
| `/login` | `src/pages/Login.jsx` | Email/password login + Google OAuth |
| `/register` | `src/pages/Register.jsx` | Registration with OTP verification flow |
| `/forgot-password` | `src/pages/ForgotPassword.jsx` | Password reset request |
| `/reset-password` | `src/pages/ResetPassword.jsx` | Password reset (reads `?token=` param) |
| `/` | `src/pages/Home.jsx` | **Dashboard** — task-oriented overview with urgency cards |
| `/inbox` | `src/pages/InboxReview.jsx` | **AI Inbox Review** — analysed email feed with detail modal |
| `/drafts` | `src/pages/DraftApprovals.jsx` | **Draft Approval Queue** — three-column review layout |
| `/calendar` | `src/pages/CalendarView.jsx` | **Calendar & Reminders** — list + month-grid views with filters |
| `/contacts` | `src/pages/Contacts.jsx` | **Contacts list** — searchable, filterable by role |
| `/contacts/:id` | `src/pages/ContactProfile.jsx` | **Contact Profile** — full dossier with linked data + timeline |
| `/properties` | `src/pages/Properties.jsx` | **Properties list** — searchable, filterable by campaign status |
| `/properties/:id` | `src/pages/PropertyProfile.jsx` | **Property Profile** — full details + linked contacts + timeline |
| `/workflows` | `src/pages/WorkflowBoard.jsx` | **Workflow Board** — Kanban grouped by journey type |
| `/settings` | `src/pages/SettingsPage.jsx` | **Protocol Library** — editable reply styles, rules, templates |

### Layout
All authenticated pages are wrapped in `AppLayout` (`src/components/layout/AppLayout.jsx`) which provides:
- Fixed sidebar navigation (8 nav items + logo + sign out)
- Mobile-responsive with hamburger menu and overlay
- Main content area with max-width 1400px

### Shared Components (`src/components/shared/`)

| Component | Purpose |
|-----------|---------|
| `PriorityBadge.jsx` | Coloured badge for high/medium/low priority |
| `SensitivityBadge.jsx` | Shield icon badge for sensitive/highly_sensitive content |
| `StatusBadge.jsx` | Universal status badge with colour-coded variants |
| `ConfidenceScore.jsx` | Percentage display for AI confidence scores (green/amber/red) |

### Formatters (`src/lib/formatters.js`)
- `formatRole()` — Converts enum values (e.g. `first_home_buyer`) to Title Case
- `formatPersona()` — Same for persona enums
- `formatWorkflowType()` — Same for workflow types
- `formatStage()` — Same for stage strings
- `truncate()` — Truncates strings to a specified length

---

## 4. Data Structure

### Entities (9 total)

All entities are defined as JSON schemas in `base44/entities/`. Built-in fields on every record: `id`, `created_date`, `updated_date`, `created_by_id`.

#### Contact
```
full_name (string, required)
email (string)
phone (string)
role (enum): buyer | seller | landlord | tenant | conveyancer |
             property_manager | accounts | internal_staff | broker |
             past_client | unknown
persona (enum): first_home_buyer | investor | owner_occupier |
                experienced_investor | overseas_owner | cautious_vendor |
                analytical_seller | warm_lead | hot_buyer | past_client | unknown
preferred_contact_method (enum): email | phone | sms | telegram
relationship_status (enum): active | paused | past | new
linked_property_ids (array of string)
notes (string)
```

#### Property
```
address (string, required)
property_id (string)
property_type (enum): house | apartment | townhouse | unit | land | commercial
bedrooms, bathrooms, car_spaces (number)
rent_per_week (number)
lease_status (enum): vacant | leased | month_to_month | fixed_term | pending
council_rates, water_rates, owners_corp_fees (number)
key_number (string)
campaign_status (enum): not_listed | pre_market | listed | under_offer |
                        sold | withdrawn | off_market
price_range_low, price_range_high (number)
linked_contact_ids (array of string)
documents (array of string)
```

#### Workflow
```
workflow_type (enum, required): buyer_journey | seller_journey |
             settlement_journey | property_access | internal_operations |
             client_care
stage (string, required)
status (enum): active | paused | completed | waiting
urgency (enum): high | medium | low
confidence_score (number 0–1)
linked_contact_id (string)
linked_property_id (string)
related_email_summary (string)
next_action (string)
assigned_task_id (string)
reminder_date (date)
```

#### Task
```
title (string, required)
description (string)
task_type (enum): follow_up | inspection | settlement | document |
           admin | review_request | price_review | buyer_follow_up |
           seller_follow_up | lease_follow_up | sale_follow_up
priority (enum): high | medium | low
due_date (date)
linked_contact_id (string)
linked_property_id (string)
workflow_id (string)
status (enum): pending | in_progress | completed | cancelled
```

#### Reminder
```
reminder_type (enum, required): buyer_follow_up | seller_follow_up |
              inspection | settlement | deposit_deadline | price_review |
              review_request | lease_decision | sale_decision | general
date (date, required)
time (string)
linked_contact_id (string)
linked_property_id (string)
workflow_id (string)
note (string)
suggested_action (string)
status (enum): pending | completed | snoozed | cancelled
```

#### DraftApproval
```
original_email_summary (string, required)
hermes_extraction_summary (string)
workflow_type (string)
stage (string)
suggested_action (string)
draft_reply (string, required)
status (enum): pending | approved | edited | regenerating |
               rejected | no_reply_needed
sensitivity_level (enum): normal | sensitive | highly_sensitive
linked_contact_id (string)
linked_property_id (string)
workflow_id (string)
```

#### InboxItem
```
email_summary (string, required)
sender_name (string, required)
sender_email (string)
detected_contact_id (string)
detected_property_id (string)
role (string)
persona (string)
workflow_type (string)
stage (string)
intent (string)
urgency (enum): high | medium | low
confidence_score (number 0–1)
suggested_next_action (string)
reply_required (boolean)
draft_preview (string)
is_sensitive (boolean)
status (enum): new | reviewed | actioned | dismissed
```

#### TimelineNote
```
date (date, required)
linked_contact_id (string)
linked_property_id (string)
workflow_id (string)
summary (string, required)
source_email (string)
action_taken (string)
next_step (string)
```

#### Protocol
```
category (enum, required): buyer_reply_style | seller_update_style |
          valuation_referral_template | settlement_completion_template |
          no_reply_rules | reminder_rules | persona_rules |
          workflow_stage_rules | sensitive_email_rules
title (string, required)
content (string, required)
is_active (boolean)
```

### Entity Relationships

```
Contact ─┬── linked_property_ids ──→ Property
         │
         ├── linked via Workflow.linked_contact_id
         ├── linked via Task.linked_contact_id
         ├── linked via Reminder.linked_contact_id
         ├── linked via DraftApproval.linked_contact_id
         ├── linked via InboxItem.detected_contact_id
         └── linked via TimelineNote.linked_contact_id

Property ─┬── linked_contact_ids ──→ Contact
          ├── linked via Workflow.linked_property_id
          ├── linked via Task.linked_property_id
          ├── linked via Reminder.linked_property_id
          ├── linked via DraftApproval.linked_property_id
          └── linked via TimelineNote.linked_property_id

Workflow ─── linked via Task.workflow_id
         ├── linked via Reminder.workflow_id
         ├── linked via DraftApproval.workflow_id
         └── linked via TimelineNote.workflow_id
```

### Seeded Mock Data
- **10 Contacts** — realistic buyers, sellers, conveyancers, PMs, accounts
- **7 Properties** — apartments, houses, townhouse across Melbourne suburbs
- **Cross-linked** — contacts ↔ properties bi-directionally linked
- Workflows, tasks, reminders, inbox items, drafts, timeline notes, and protocols are defined in schema but require seeding

---

## 5. Main Features

### Dashboard (`Home.jsx`)
- Time-aware greeting (morning/afternoon/evening)
- Four stat cards: Urgent Tasks, Drafts Awaiting, Active Workflows, Overdue Reminders
- Four priority panels: Today's Urgent Tasks, Drafts Awaiting Approval, Hot Buyers, Paused Sellers
- All items are clickable and deep-link to relevant detail pages
- Loads 5 entities in parallel via `Promise.all`

### AI Inbox Review (`InboxReview.jsx`)
- Filterable list (all / new / reviewed / actioned)
- Each card displays: sender, status, sensitivity, email summary, role, persona, workflow, stage, intent, urgency, confidence, reply required flag
- Detail modal with full analysis, suggested action, draft preview
- Status workflow: mark as reviewed, actioned, or dismissed
- Uses `StatusBadge`, `SensitivityBadge`, `ConfidenceScore`, `PriorityBadge` shared components

### Draft Approval Queue (`DraftApprovals.jsx`)
- Three-column layout: Original Email | Hermes Analysis | Draft Reply
- Navigation between pending drafts (prev/next with counter)
- Five actions: Approve, Edit (inline textarea), Regenerate, Reject, No Reply Needed
- Editing a draft then approving sets status to `edited` with updated content
- Sensitivity badges displayed on sensitive/highly_sensitive drafts
- Toast notifications on all status changes via `useToast`

### Calendar & Reminders (`CalendarView.jsx`)
- Two views: List (chronological) and Calendar (month grid)
- Seven filters: All, Today, This Week, Overdue, Upcoming, Waiting on Client, Waiting on Team
- Merges Reminder and Task (with due_date) entities into unified timeline
- Calendar view shows up to 3 items per day with "+N more" overflow
- Colour-coded left borders by reminder type
- Overdue items highlighted in destructive red

### Contact Profile (`ContactProfile.jsx`)
- Full contact dossier: details, linked properties, notes
- Three-column layout: Details & Properties | Workflows & Tasks & Reminders | Timeline
- Timeline rendered as vertical timeline with dots and date markers
- Deep-links to linked properties and workflows

### Property Profile (`PropertyProfile.jsx`)
- Full property details: facts (beds/baths/cars), outgoings, key number, lease status
- Price range display
- Three-column layout: Facts & Outgoings & Linked Contacts | Workflows & Tasks | Timeline
- Deep-links to linked contacts

### Workflow Board (`WorkflowBoard.jsx`)
- Kanban-style board with 6 columns (one per workflow type)
- Horizontal scroll on overflow via `ScrollArea`
- Each card shows: stage, urgency, contact, property, next action, status, confidence, reminder date
- Filter by individual journey type or view all
- Colour-coded top borders per workflow group

### Settings / Protocol Library (`SettingsPage.jsx`)
- Tabbed interface with 9 protocol categories
- Full CRUD: add new protocols, edit title/content, toggle active/inactive, delete
- Each protocol is an editable card with inline textarea and save button
- Active/inactive toggle via `Switch` component
- Toast notifications on save and delete

### Authentication
- Standard Base44 auth flow (login, register with OTP, forgot/reset password)
- All authenticated routes wrapped in `ProtectedRoute` + `AppLayout`
- Google OAuth supported on login and register pages
- Sign-out button in sidebar calls `base44.auth.logout('/login')`

---

## 6. AI Extraction Logic

> **Status: Architecture defined, implementation pending (Phase 2)**
> 
> The database schema and UI are fully prepared to receive AI-extracted data. The actual extraction will be performed by the **Hermes Brain** intelligence layer using `base44.integrations.Core.InvokeLLM`.

### Planned Extraction Pipeline

```
┌──────────────┐    ┌───────────────┐    ┌──────────────────┐
│  Inbound     │───▶│  Hermes Brain │───▶│  Structured Data │
│  Email       │    │  (InvokeLLM)  │    │  → InboxItem     │
└──────────────┘    └───────────────┘    └──────────────────┘
                           │
                           ├──▶ DraftApproval (if reply required)
                           ├──▶ TimelineNote (summary + action)
                           ├──▶ Workflow (create/update stage)
                           └──▶ Task / Reminder (if action needed)
```

### How It Will Work

1. **Email Ingestion** (Phase 3 — HermesPy): Emails are polled from Gmail via OAuth connector. Raw email text is captured.

2. **LLM Analysis** (Phase 2 — Hermes Brain): The email is sent to `InvokeLLM` with a structured prompt that asks the model to extract:
   - Sender identity → match to existing Contact or create new
   - Detected property → match to existing Property
   - Role classification (buyer, seller, conveyancer, etc.)
   - Persona classification (first_home_buyer, investor, cautious_vendor, etc.)
   - Workflow type + stage detection
   - Intent classification
   - Urgency assessment (high/medium/low)
   - Confidence score (0.0–1.0)
   - Whether a reply is required
   - Whether content is sensitive (financial, legal, emotional)

3. **Structured Output**: The LLM is called with `response_json_schema` to ensure structured output matching the `InboxItem` entity schema.

4. **Draft Generation**: If `reply_required` is true, a second `InvokeLLM` call generates a draft reply using:
   - The extracted context
   - Matching Protocol from the Protocol Library (reply style, persona rules, etc.)
   - Sensitivity-appropriate tone

5. **Sensitivity Detection**: The system uses Protocol entries in the `sensitive_email_rules` category to flag emails containing financial details, legal documents, emotional content, or confidential terms.

### Current State
- `InboxItem` entity stores all AI-extracted fields
- `DraftApproval` entity stores the generated draft + extraction summary
- Inbox Review page renders all extracted fields
- Draft Approvals page shows the three-column review layout
- Protocol Library is editable and stores the rules/templates the AI will use
- **No actual LLM calls are made yet** — data is manually seeded or will be populated by Phase 2

---

## 7. Report Generation Logic

> **Status: Not yet implemented**
> 
> The data model supports reporting, but no report generation UI or backend logic exists yet.

### Planned Reports

The following reports are architecturally supported by the current data model:

| Report | Data Source | Purpose |
|--------|------------|---------|
| **Client Activity Summary** | TimelineNote + Task + Reminder filtered by contact | Per-contact activity report for client reviews |
| **Campaign Performance** | Property + Workflow (seller_journey) | Listing-to-sale timeline, days on market |
| **Pipeline Overview** | Workflow (all types) | Funnel from enquiry through settlement |
| **Task Completion Rate** | Task (grouped by status) | Productivity metrics |
| **Reminder Compliance** | Reminder (pending vs completed) | Follow-up adherence |
| **Draft Approval Metrics** | DraftApproval (grouped by status) | AI accuracy and approval rates |

### Implementation Approach (When Built)

Reports would be generated client-side using:
- `recharts` (already installed) for visual charts
- Entity SDK calls with `.filter()` to pull relevant data
- Date-range filtering using `moment` for period comparisons
- Optionally, a backend function could aggregate data server-side for large datasets

No backend function exists yet for report generation. This is a Phase 2+ feature.

---

## 8. PDF Export Logic

> **Status: Not yet implemented**
> 
> The app has `jspdf` and `html2canvas` installed as dependencies, but no export functionality has been built.

### Planned Implementation

PDF export would use the already-installed packages:

```javascript
// Example pattern (not yet implemented):
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// 1. Capture a DOM element as canvas
const canvas = await html2canvas(document.getElementById('report-content'));
// 2. Add to PDF
const pdf = new jsPDF('p', 'mm', 'a4');
const imgData = canvas.toDataURL('image/png');
pdf.addImage(imgData, 'PNG', 10, 10, 190, 0);
// 3. Save
pdf.save('client-activity-report.pdf');
```

### Planned Export Targets
- Contact Profile → full client dossier PDF
- Property Profile → property fact sheet PDF
- Timeline → chronological activity report PDF
- Workflow Board → pipeline snapshot PDF
- Calendar → schedule export PDF

### Current State
- `jspdf@^4.2.1` and `html2canvas@^1.4.1` are installed and available
- No export buttons or functions exist in any page yet
- This is a Phase 2+ feature

---

## 9. Known Limitations

### Phase 1 Limitations (by design)

1. **No AI Integration** — All InboxItem, DraftApproval, and analysis data is manually seeded. No `InvokeLLM` calls are made. The Hermes Brain does not exist yet.

2. **No Email Connectivity** — No Gmail/Outlook OAuth connector is configured. Emails are not ingested; they exist only as seeded `InboxItem` records.

3. **No Automation Engine** — HermesPy is not built. There are no scheduled tasks, no email polling, no automatic reminder generation. All reminders and tasks are manual.

4. **No Real-time Updates** — Pages use `useEffect` + `Promise.all` to load data on mount. Base44's realtime subscription API (`base44.entities.X.subscribe()`) is not used. Data refreshes require page reload or navigation.

5. **No Create/Edit Forms for Core Entities** — Contacts, Properties, Workflows, Tasks, and Reminders can only be created via the Base44 dashboard or SDK. No in-app create/edit forms exist (except Protocols in Settings). The app is read-only for these entities.

6. **No Report Generation** — Despite the data model supporting it, no reporting UI or logic exists.

7. **No PDF Export** — Libraries are installed but no export functionality is built.

8. **No User Management UI** — No invite-user interface. Users must be invited via the Base44 dashboard or SDK (`base44.users.inviteUser()`).

9. **No Pagination** — All entity lists fetch up to 50 records. No infinite scroll or pagination for large datasets.

10. **No Error Boundaries** — Entity fetch errors are not caught (by design, per Base44 conventions — uncaught errors surface to the developer). Only auth and form flows have try/catch.

11. **Mobile Limitations** — The Workflow Board horizontal scroll and three-column Draft Approval layout are functional but not optimally designed for mobile. The Draft Approvals three-column layout stacks vertically on mobile but may feel cramped.

12. **No Search Across Entities** — Search exists within Contacts and Properties pages, but there is no global/cross-entity search.

13. **No File Upload** — The `documents` array on Property and `file_urls` capability on InboxItem are defined but no upload UI exists.

### Technical Debt

1. **Unused Imports** — `Home.jsx` imports `Phone`, `Scale`, `Star`, `Calendar` that are not currently used in the rendered output (designed for future dashboard widgets).

2. **Missing Mock Data** — Workflows, Tasks, Reminders, InboxItems, DraftApprovals, TimelineNotes, and Protocols are not yet seeded. The entities exist and the pages will render empty states until data is added.

3. **No Loading Skeletons** — All pages use a simple spinner. No skeleton/shimmer loading states.

4. **No Dark Mode** — CSS variables include `.dark` token definitions but no dark mode toggle exists in the UI.

---

## 10. Suggested Improvements

### Phase 2 — Intelligence Layer (Hermes Brain)

1. **Wire up `InvokeLLM` for email analysis** — Create a backend function that takes an email summary and returns structured `InboxItem` data using `response_json_schema`.

2. **Implement draft generation** — Backend function that reads relevant Protocols from the Protocol Library and generates a contextually appropriate draft reply.

3. **Add real-time subscriptions** — Use `base44.entities.X.subscribe()` on the Dashboard and Inbox pages so new items appear without page refresh.

4. **Add sensitivity detection** — Use the `sensitive_email_rules` Protocols to automatically flag InboxItems and DraftApprovals.

### Phase 3 — Automation Layer (HermesPy)

5. **Scheduled task runner** — Backend function on a cron schedule to poll Gmail, trigger Hermes Brain analysis, and create InboxItems automatically.

6. **Auto-reminder generation** — Backend logic that scans Workflow stages and generates Reminder records based on `reminder_rules` Protocols.

7. **No-reply rule enforcement** — Backend logic that evaluates `no_reply_rules` Protocols and auto-sets DraftApproval status to `no_reply_needed` when rules match.

### Feature Improvements

8. **Create/Edit forms** — Add in-app forms for creating Contacts, Properties, Tasks, Reminders, and Workflows. Currently read-only.

9. **Global search** — A command palette (using the installed `cmdk` package) that searches across all entities.

10. **Report generation UI** — Build a Reports page using `recharts` to visualise pipeline, activity, and performance metrics.

11. **PDF export** — Add export buttons on Contact Profile, Property Profile, and Timeline views using the installed `jspdf` + `html2canvas` packages.

12. **Pagination** — Implement cursor-based pagination for entity lists that may exceed 50 records.

13. **File upload** — Wire up `UploadFile` integration for property documents and email attachments.

14. **Dark mode** — Add a theme toggle using `next-themes` (already installed) with the dark token definitions already in `src/index.css`.

15. **User management** — Add an admin-only Users page with invite functionality via `base44.users.inviteUser()`.

16. **Workflow stage automation** — When a task is completed, automatically advance the linked Workflow to the next stage.

17. **Timeline auto-creation** — When an InboxItem is actioned or a DraftApproval is approved, automatically create a TimelineNote entry.

18. **Notification system** — In-app toast notifications for new inbox items, overdue reminders, and draft approvals needed.

19. **Mobile-optimised workflow board** — Redesign the Kanban board for mobile (single-column swipe view with horizontal indicators).

20. **Audit trail** — Track who approved/rejected drafts, who changed workflow stages, and who edited protocols.

---

## Appendix A: File Structure

```
hermes-studio/
├── base44/
│   ├── entities/
│   │   ├── Contact.jsonc
│   │   ├── Property.jsonc
│   │   ├── Workflow.jsonc
│   │   ├── Task.jsonc
│   │   ├── Reminder.jsonc
│   │   ├── DraftApproval.jsonc
│   │   ├── InboxItem.jsonc
│   │   ├── TimelineNote.jsonc
│   │   └── Protocol.jsonc
│   └── agents/                     (empty — no agents created yet)
├── src/
│   ├── api/
│   │   └── base44Client.js          (pre-initialised SDK client)
│   ├── components/
│   │   ├── layout/
│   │   │   └── AppLayout.jsx        (sidebar + main content wrapper)
│   │   ├── shared/
│   │   │   ├── PriorityBadge.jsx
│   │   │   ├── SensitivityBadge.jsx
│   │   │   ├── StatusBadge.jsx
│   │   │   └── ConfidenceScore.jsx
│   │   ├── ui/                      (shadcn/ui components — 40+ files)
│   │   ├── ProtectedRoute.jsx
│   │   ├── AuthLayout.jsx
│   │   ├── GoogleIcon.jsx
│   │   ├── ScrollToTop.jsx
│   │   └── UserNotRegisteredError.jsx
│   ├── lib/
│   │   ├── AuthContext.jsx
│   │   ├── PageNotFound.jsx
│   │   ├── app-params.js
│   │   ├── query-client.js
│   │   ├── utils.js
│   │   └── formatters.js
│   ├── pages/
│   │   ├── Home.jsx                 (Dashboard)
│   │   ├── InboxReview.jsx          (AI Inbox)
│   │   ├── DraftApprovals.jsx       (Draft Queue)
│   │   ├── CalendarView.jsx         (Calendar & Reminders)
│   │   ├── Contacts.jsx             (Contacts list)
│   │   ├── ContactProfile.jsx       (Contact detail)
│   │   ├── Properties.jsx           (Properties list)
│   │   ├── PropertyProfile.jsx      (Property detail)
│   │   ├── WorkflowBoard.jsx        (Kanban board)
│   │   ├── SettingsPage.jsx         (Protocol Library)
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── ForgotPassword.jsx
│   │   └── ResetPassword.jsx
│   ├── App.jsx                      (Router + auth provider)
│   ├── main.jsx                     (Entry point)
│   └── index.css                    (Design tokens + Tailwind)
├── tailwind.config.js               (Tailwind config with custom tokens)
├── index.html
├── package.json
└── README.md
```

## Appendix B: Key SDK Patterns Used

```javascript
// Entity operations (from @/api/base44Client)
import { base44 } from '@/api/base44Client';

// List with sort and limit
base44.entities.Task.list('-created_date', 50);

// Filter by field
base44.entities.Task.filter({ linked_contact_id: id });

// Get single record
base44.entities.Contact.get(id);

// Update
base44.entities.DraftApproval.update(id, { status: 'approved' });

// Create
base44.entities.Protocol.create({ category, title, content, is_active: true });

// Delete
base44.entities.Protocol.delete(id);

// Parallel loading on Dashboard
Promise.all([
  base44.entities.Task.list('-created_date', 50),
  base44.entities.DraftApproval.list('-created_date', 50),
  // ...
]).then(([tasks, drafts, ...]) => { ... });

// Auth
base44.auth.logout('/login');
base44.auth.isAuthenticated();

// Future: LLM integration (not yet used)
base44.integrations.Core.InvokeLLM({
  prompt: "...",
  response_json_schema: { type: "object", properties: { ... } }
});

// Future: Realtime subscriptions (not yet used)
const unsubscribe = base44.entities.InboxItem.subscribe((event) => { ... });
```

---

*End of document.*