import type { Project } from './types.ts'

/**
 * Every claim here was checked against each project's GitHub repository,
 * AEGIS handoff records, and the SmartFeather capstone paper
 * (`Envizio.Capstone.Paper.FinalRevised (1).pdf`) on 2026-12-06. Update
 * only after verified milestones.
 */
export const projects: Project[] = [
  {
    slug: 'careertrack',
    title: 'CareerTrack',
    summary: 'A full-stack workspace for managing a job search, with AI-assisted résumé analysis.',
    teamLabel: 'Solo project',
    problem:
      'Job seekers track applications, interviews, résumés, and skills across scattered notes and spreadsheets.',
    role: 'Designed and built the entire application: frontend, API, database, AI features, security, tests, and deployment.',
    collaboration: 'Solo project.',
    status: 'completed',
    featured: true,
    stack: [
      { name: 'Next.js', evidence: 'confirmed' },
      { name: 'React', evidence: 'confirmed' },
      { name: 'TypeScript', evidence: 'confirmed' },
      { name: 'Tailwind CSS', evidence: 'confirmed' },
      { name: 'FastAPI', evidence: 'confirmed' },
      { name: 'SQLAlchemy', evidence: 'confirmed' },
      { name: 'PostgreSQL', evidence: 'confirmed' },
      { name: 'Supabase', evidence: 'confirmed' },
      { name: 'Gemini API', evidence: 'confirmed' },
      { name: 'Docker', evidence: 'confirmed' },
    ],
    features: [
      'Jobs, applications, interviews, résumés, and skills management',
      'AI résumé analysis against job requirements, with missing skills and improvement suggestions',
      'Cookie-based JWT authentication with CSRF protection and protected routes',
      'Responsive workspace with a public landing page',
      'In-browser demo with sample data: try every page without an account',
    ],
    // CareerTrack rechecked 2026-12-21 against PR #6 (editorial redesign, demo) and a local test run.
    // Backend 76 from chore/cleanup-and-security (339d03e), local only when set; master had 66.
    validation: [
      '68 Vitest unit/component tests and 31 Playwright E2E tests, each run on desktop and mobile (mocked API)',
      '76 backend unittest checks covering auth, login limits, resource ownership, S3 uploads, and Supabase Data API lockdown',
      'Security-hardening pass: HttpOnly JWT cookies + CSRF, HSTS/anti-framing headers, and migration d8a0b2c4e6f7 revoking public PostgREST access',
    ],
    links: {
      repository: 'https://github.com/Clive-04/CareerTrack',
      live: 'https://career-track-bice.vercel.app/',
    },
    screenshots: [
      {
        src: '/projects/careertrack.webp',
        alt: 'CareerTrack landing page: the headline “Organize your job search, in focus.” with Try the demo and Create account buttons, beside an example application moving from Saved to Offer.',
        width: 1600,
        height: 768,
      },
    ],
    limitations: [
      'Free hosting tiers: Render Free sleeps after idle (~1 min cold start) and inactive Supabase Free projects can pause.',
      'Production CSP still allows inline scripts/styles for Next.js; per-request nonces and gateway rate limits are deferred.',
      'Per-user isolation is enforced in FastAPI rather than database-level FORCE RLS (non-owner role deferred).',
    ],
    flow: [
      { label: 'Next.js app', detail: 'The Next.js and React frontend on Vercel proxies /api so the JWT auth cookies stay first-party.' },
      { label: 'FastAPI', detail: 'The FastAPI backend on Render validates the JWT and CSRF token, runs the business logic, and orchestrates AI analysis.' },
      { label: 'Gemini analysis', detail: 'The Gemini API compares a résumé against job requirements to surface missing skills and improvements.' },
      { label: 'Supabase', detail: 'Supabase keeps the relational data in RLS-locked PostgreSQL and stores résumés in a private bucket.' },
    ],
    ownership: {
      owned: [
        'The whole Next.js workspace, including the editorial redesign, landing page, and in-browser demo',
        'The FastAPI API, the SQLAlchemy and Alembic schema, and the Gemini integration',
        'Vitest and Playwright end-to-end tests',
        'The security audit (CSP, HSTS, RLS) and free-tier deployment',
      ],
    },
  },
  {
    slug: 'pasa-buy',
    title: 'Pasa-Buy',
    summary: 'A community errand app: neighbors post what they need from nearby stores, and runners buy and deliver it.',
    teamLabel: 'Client project · with one collaborator',
    problem: 'People need a simple way to ask others to buy or deliver items and to coordinate those errands.',
    role: 'Built the frontend and most backend features: profiles, messaging with attachments, notifications, wallet, user search, ratings, and referrals. Later led an AI-assisted hardening and deployment pass: receipt-based price approval, real-time chat, admin tools, security, automated tests, CI, and deployment.',
    collaboration:
      'Client project, built with one collaborator, who wrote the core authentication and request backend. The later hardening pass was carried out with AI coding agents (Claude Code and Codex) under my direction and review. The repository was re-created after completion, so the original history is kept in a separate repository.',
    status: 'completed',
    featured: true,
    stack: [
      { name: 'PHP', evidence: 'confirmed' },
      { name: 'CodeIgniter 4', evidence: 'confirmed' },
      { name: 'MySQL', evidence: 'confirmed' },
      { name: 'JavaScript', evidence: 'confirmed' },
      { name: 'CSS', evidence: 'confirmed' },
      // Added in the AI-assisted hardening pass (directed and reviewed, not hand-written).
      { name: 'PHPUnit', evidence: 'qualified' },
      { name: 'TalkJS', evidence: 'qualified' },
      { name: 'Xendit (test mode)', evidence: 'qualified' },
      { name: 'Turbo', evidence: 'qualified' },
      { name: 'GitHub Actions', evidence: 'qualified' },
    ],
    features: [
      'Post, browse, filter, and accept errands, with a step-by-step status tracker',
      'Receipt-backed approval of the actual price before any payment, and a wallet with a full ledger',
      'Real-time chat with block, report, and an admin moderation queue',
      'Admin dashboard with charts, user suspension, request filters, and CSV export',
    ],
    validation: [
      '233 automated PHPUnit tests (1,115 assertions), including multi-process MySQL concurrency races for payments and price approval',
      'GitHub Actions CI running composer audit, PHP lint, and PHPUnit across PHP 8.2/8.3 and MySQL 8.0/MariaDB 10.6',
      'Local production-mode staging rehearsals: 51/51 smoke checks, upgrade, checksummed backup/restore, and rollback',
      'Enforced Content-Security-Policy with externalized scripts (no inline scripts), verified with zero violations',
    ],
    links: {
      repository: 'https://github.com/Clive-04/Pasa-Buy',
      history: 'https://github.com/Clive-04/Pasa-Buy-Project',
      live: 'https://pasa-buy.infinityfree.io/',
    },
    screenshots: [
      {
        src: '/projects/pasa-buy.webp',
        alt: 'Pasa-Buy log-in page: the headline “Errands done by your neighbours” beside a store-to-home delivery illustration and the log-in form.',
        width: 1600,
        height: 768,
      },
    ],
    limitations: [
      'Portfolio demo on temporary InfinityFree hosting: Xendit runs in test mode and wallet credits are simulated (no real money or refunds).',
      'Free host blocks inbound webhooks and cron backups, so top-ups rely on a manual “Check payment” step.',
      'No WebSockets or email delivery: notification badges poll every 30 s and referrals are recorded only.',
    ],
    flow: [
      { label: 'Errand post', detail: 'A requester posts an errand in the CodeIgniter 4 app, with live coordination through TalkJS and a native MySQL fallback.' },
      { label: 'Price lock', detail: 'A private receipt upload and approval of the actual item price come before any payment.' },
      { label: 'Atomic ledger', detail: 'Integer-centavo money math, a 10% platform fee on the service fee, and row-locked wallet and COD settlement.' },
      { label: 'Admin & CI', detail: 'Reconciliation, moderation, a CSP with no inline scripts, and PHPUnit tests run by GitHub Actions CI.' },
    ],
    ownership: {
      owned: [
        'Frontend views and CSS',
        'Profiles, private-attachment messaging, notifications, wallet, user search, ratings, and referrals',
        'Directed and verified the release hardening, CI, and InfinityFree demo deployment',
      ],
      team: ['A collaborator built the initial authentication, the core request backend, the models, and the filters.'],
      ai: ['The later hardening pass was executed with Claude Code and Codex under my direction and review.'],
    },
  },
  {
    slug: 'pedalya',
    title: 'Pedalya',
    summary: 'A bike-repair booking system: choose a service, schedule it, pay, and follow the repair.',
    teamLabel: 'Team project · customer frontend',
    problem: 'Repair-shop customers need to book services, pay, and follow repair progress without calling the shop.',
    role: 'Designed and built the customer-facing frontend: booking flow, bookings, repair tracking, payment preview, dashboard, profile, and responsive navigation. Wrote a k6 load test.',
    collaboration:
      'Team project. Teammates integrated the frontend with the Laravel backend and payment provider, and wrote the automated tests.',
    status: 'in-progress',
    featured: true,
    stack: [
      { name: 'Laravel', evidence: 'confirmed' },
      { name: 'Blade', evidence: 'confirmed' },
      { name: 'JavaScript', evidence: 'confirmed' },
      { name: 'CSS', evidence: 'confirmed' },
      { name: 'Vite', evidence: 'confirmed' },
      { name: 'k6', evidence: 'confirmed' },
    ],
    features: [
      'Multi-step booking: service, schedule, review, and confirmation',
      'Bookings list, booking detail, and repair tracking pages',
      'Payment preview and result pages',
      'Customer dashboard and profile',
    ],
    validation: [
      'k6 load tests on frontend-customer-portal (ramping to 10 VUs, p95 < 2000 ms, < 5% errors) plus a fixed-load check',
      '10 Laravel Manager feature tests covering booking review, schedule, repairs lifecycle, and activity logs',
      'Maya webhook re-verifies payment status directly via Maya’s API before updating records; Google OAuth refresh tokens stored encrypted',
    ],
    links: {
      repository: 'https://github.com/Alcoreza/Pedalya',
    },
    screenshots: [
      {
        src: '/projects/pedalya.webp',
        alt: 'Pedalya landing page: the headline “Book smarter. Ride sooner.” beside a bicycle illustration and booking-status cards.',
        width: 1600,
        height: 768,
      },
    ],
    limitations: [
      'Not publicly deployed yet; Maya Checkout defaults to sandbox (pg-sandbox.paymaya.com) and Google Calendar OAuth targets local dev.',
      'Automated feature tests cover Manager pages only — customer booking/payment flows have no automated suite or GitHub Actions CI yet.',
      'Shop hours and slot capacity are still config-driven (config/booking.php) rather than database-backed manager settings.',
    ],
    flow: [
      { label: '4-step booking', detail: 'A Laravel 12 and Blade flow takes the customer from service to schedule to review to confirmation.' },
      { label: 'Maya checkout', detail: 'Payment runs through Maya Checkout, with a Laravel webhook handler for the result.' },
      { label: 'Calendar sync', detail: 'Google Calendar OAuth keeps encrypted refresh tokens in Supabase PostgreSQL and pushes Asia/Manila events.' },
      { label: 'Shop ops & tracking', detail: 'The Manager portal updates schedules, repairs, and activity while the Customer dashboard tracks live repair progress.' },
    ],
    ownership: {
      owned: [
        'The customer-facing frontend (26 commits): shared layout, responsive nav, and the 4-step booking flow',
        'Customer dashboard, bookings list and detail, repair tracking, payment preview and result pages, and profile',
        'A k6 load test ramping to 10 virtual users with pass/fail thresholds',
      ],
      team: ['Teammates built the Manager portal, the Laravel controllers, the Maya and Google Calendar integrations, and the automated tests.'],
    },
  },
  {
    slug: 'smartfeather',
    title: 'SmartFeather',
    summary: 'An IoT-driven poultry-farm platform for monitoring house conditions, assigning work, and keeping records.',
    teamLabel: 'Capstone · team of 4 · manager & admin frontend',
    problem: 'Poultry farms need one place to monitor houses, flocks, sensors, inventory, and biosecurity, and to coordinate the people doing the work.',
    role: 'Built the manager and admin frontend and UI: dashboards, house, inventory, sensor, and report pages, shared layout, responsive sidebar, login, and pagination.',
    collaboration:
      'Capstone project built by a team of four for a client farm. Built the manager and admin frontend together with one groupmate.',
    status: 'completed',
    featured: false,
    stack: [
      { name: 'Laravel', evidence: 'confirmed' },
      { name: 'Blade', evidence: 'confirmed' },
      { name: 'JavaScript', evidence: 'confirmed' },
      { name: 'CSS', evidence: 'confirmed' },
      { name: 'Firebase', evidence: 'qualified' },
    ],
    features: [
      'Manager and admin dashboards',
      'House, flock, inventory, sensor, and report management pages',
      'Sensor data presented in readable dashboards',
      'Responsive sidebar and navigation',
    ],
    validation: [
      '18 modules across Manager/Admin web and Flockman mobile passed 100% of functional testing by round 3 (capstone paper)',
      '50-respondent evaluation: FURPS quality 4.24 web / 4.22 mobile (Excellent); TAM acceptance 4.49 web / 4.50 mobile (Excellent)',
      'Rule-based engine validates live ESP32 readings (temperature, ammonia, feed, water) against thresholds before gpt-4o-mini summarizes guidance',
    ],
    links: {
      repository: 'https://github.com/Alcoreza/SmartFeather',
      live: 'https://smartfeather.org/',
    },
    screenshots: [
      {
        src: '/projects/smartfeather.webp',
        alt: 'SmartFeather landing page: the headline “SmartFeather for MJBJ Corporation” over a photo of chickens in tall grass.',
        width: 1600,
        height: 768,
      },
    ],
    limitations: [
      'Staff-only deployment for MJBJ Corporation (public visitors see only the landing page); evaluated on a single client farm.',
      'Monitoring & advisory only — no automated hardware actuators, medical decisions, camera/CV checks, or humidity/airflow/light sensors.',
      'Requires internet connectivity (no offline auto-sync or SMS alerts yet), and the Laravel repository ships without automated feature tests.',
    ],
    flow: [
      { label: 'ESP32 & mobile APIs', detail: 'ESP32 nodes stream temperature, ammonia, feed, and water readings alongside Kotlin mobile logs for tasks and biosecurity.' },
      { label: 'Alert webhooks', detail: 'Threshold and overdue-task services evaluate incoming readings and dispatch push notifications through Firebase Cloud Messaging.' },
      { label: 'Rule + AI engine', detail: 'A rule-based engine classifies pen conditions first, then gpt-4o-mini turns those findings into plain-language farm guidance.' },
      { label: 'Manager & admin portals', detail: 'Laravel web portals display live houses, flock batches, inventory, PDF/CSV reports, and Supabase Storage photo logs.' },
    ],
    ownership: {
      owned: [
        'Co-built the manager and admin web frontend (153 commits)',
        'Dashboards, house, inventory, sensor-maintenance, and report views',
        'Responsive collapsible sidebar, floating flock-batch panel, pagination, login and logout modals, and accessibility',
        'Decision-support UI refinements',
      ],
      team: ['Teammates built the mobile worker APIs, the IoT webhooks, Firebase push alerts, and Supabase Storage photo uploads.'],
    },
  },
]
