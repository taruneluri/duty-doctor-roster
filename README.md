# Duty Doctor Roster

Duty Doctor Roster is a JavaScript full-stack web application for generating, validating, storing, and editing monthly emergency department doctor duty rosters.

The original brief requested TypeScript. This implementation intentionally uses JavaScript (`.js` and `.jsx`) per the follow-up instruction: "use js instead of ts".

## Screenshots

Add screenshots after the first deployed or local browser QA pass:

- Dashboard
- Monthly roster editor
- Doctor workload
- Leave management

## Technology Stack

- Frontend: React, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Sonner, Lucide React
- Backend: Node.js, Express.js, Zod, Helmet, CORS, rate limiting
- Database: Supabase PostgreSQL through raw parameterized SQL via `pg`
- Tests: Vitest
- Deployment target: Vercel for web and API, Supabase for PostgreSQL

No ORM is used. No runtime AI API is used.

## Project Structure

```text
duty-doctor-roster/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── db/
│   │   │   ├── middleware/
│   │   │   ├── repositories/
│   │   │   ├── routes/
│   │   │   ├── scheduler/
│   │   │   ├── services/
│   │   │   └── validation/
│   │   └── test/
│   └── web/
│       └── src/
│           ├── api/
│           ├── components/
│           ├── hooks/
│           ├── pages/
│           └── utils/
├── supabase/
│   ├── duty-doctor-roster-schema.sql
│   └── seed.sql
├── .env.example
├── package.json
├── vercel.json
└── README.md
```

## Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```

The web app runs on `http://localhost:5173`.
The API runs on `http://localhost:5000`.

## Supabase Setup

1. Create a Supabase project.
2. Open the SQL editor.
3. Run `supabase/duty-doctor-roster-schema.sql`.
4. Run `supabase/seed.sql`.
5. Copy the PostgreSQL connection string into `DATABASE_URL`.

Never expose the Supabase service-role key to the frontend. Keep it only in server-side environment variables.

## Environment Variables

Root `.env`:

```env
DATABASE_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
CORS_ORIGIN=http://localhost:5173
PORT=5000
VITE_API_BASE_URL=http://localhost:5000/api
```

## Development Commands

```bash
npm run dev
npm run dev:api
npm run dev:web
npm run build
npm run test
```

## API

All responses use:

```json
{ "success": true, "data": {}, "message": "OK" }
```

Errors use:

```json
{
  "success": false,
  "error": {
    "code": "WEEKLY_LIMIT_EXCEEDED",
    "message": "Dr. Meera Kapoor already has six shifts in this week",
    "details": {}
  }
}
```

Implemented endpoints:

- `GET /api/doctors`
- `GET /api/doctors/:id`
- `GET /api/doctors/:id/availability?date=YYYY-MM-DD`
- `GET /api/shifts`
- `GET /api/leaves?month=YYYY-MM`
- `POST /api/leaves`
- `PATCH /api/leaves/:id`
- `DELETE /api/leaves/:id`
- `GET /api/rosters/:year/:month`
- `POST /api/rosters/:year/:month/generate`
- `POST /api/rosters/:year/:month/validate`
- `DELETE /api/rosters/:year/:month/generated`
- `POST /api/rosters/:year/:month/reset`
- `POST /api/rosters/:rosterId/assignments`
- `PATCH /api/assignments/:assignmentId`
- `DELETE /api/assignments/:assignmentId`
- `POST /api/assignments/validate`
- `PATCH /api/roster-day-shifts/:id`
- `POST /api/rosters/:rosterId/days/:date/reset`

## Scheduler Algorithm

The scheduler is deterministic and split into focused modules:

- Date utilities and Monday-to-Sunday week calculation
- Availability and hard-rule validation
- Reduced staffing shift activation
- Dr. Rohan Khanna fixed weekly allocation
- Night Shift balancing
- OBGYN balancing
- Morning/Afternoon allocation
- Day Shift fill
- Final validation and summary creation

Generation order follows the requested priority: gender restrictions, weekly offs, approved leave, one shift per day, weekly maximum, Rohan fixed nights, Imran restrictions, post-night recovery, no consecutive nights, balancing, and Day Shift fill.

## Reduced Staffing Logic

Each date gets its own active shift calculation. Manual inactive statuses are locked. With two unavailable doctors, OBGYN is deactivated first. With three unavailable doctors, OBGYN and Day are deactivated. If staffing is still insufficient, shifts are retained in this order: Night, Morning, Afternoon, Day, OBGYN.

## Manual Overrides

Manual assignments are stored with `source = 'manual'` and `is_manual_override = true`. Regeneration preserves them by default. Exceptional overrides require an override note and are stored with validation metadata.

Manual shift activation changes are stored in `roster_day_shifts` and are also preserved during regeneration.

## Regeneration

Normal regeneration deletes generated rows, preserves manual rows, re-runs the scheduler, persists generated assignments and inactive shift statuses, then writes validation results and a generation run summary.

Clearing manual overrides is explicit through the generation request body:

```json
{
  "preserveManualOverrides": false,
  "replaceGeneratedAssignments": true,
  "clearManualOverrides": true
}
```

## Validation Codes

Examples include:

- `DOCTOR_ON_WEEKLY_OFF`
- `DOCTOR_ON_APPROVED_LEAVE`
- `SHIFT_NOT_ALLOWED`
- `OBGYN_GENDER_RESTRICTION`
- `MULTIPLE_SHIFTS_SAME_DAY`
- `WEEKLY_LIMIT_EXCEEDED`
- `POST_NIGHT_RECOVERY_VIOLATION`
- `CONSECUTIVE_NIGHT_VIOLATION`
- `IMRAN_MONTHLY_NIGHT_LIMIT`
- `ROHAN_WEEKLY_NIGHT_TARGET_UNMET`
- `ACTIVE_SHIFT_UNFILLED`
- `MANUAL_OVERRIDE_VIOLATION`

## Testing

```bash
npm run test
```

The scheduler tests cover weekly offs, leave, one shift per day, weekly limits, OBGYN eligibility and balance, Rohan nights, consecutive night rules, post-night recovery, Imran restrictions, reduced staffing, manual override preservation, previous-month recovery, and a full June 2026 generation check.

## Build

```bash
npm run build
```

The API build performs a JavaScript syntax check. The web build produces the Vite `dist` output.

## Deployment

The included `vercel.json` routes `/api/*` to the Express serverless entry, serves Vite static assets, and rewrites non-file paths such as `/dashboard` or `/roster` to `index.html` for React Router.

### Step-by-step Vercel deployment

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/duty-doctor-roster-schema.sql`.
3. In Supabase SQL Editor, run `supabase/seed.sql`.
4. Copy the Supabase PostgreSQL connection string.
5. Push this repository to GitHub, GitLab, or Bitbucket.
6. Open Vercel and choose **Add New Project**.
7. Import the repository.
8. Keep the project root as the repository root.
9. Set the framework preset to **Other** if Vercel does not infer the setup.
10. Use the default install command, or set it explicitly to:

```bash
npm install
```

11. Let `vercel.json` control the builders. If Vercel asks for a build command, use:

```bash
npm run build
```

12. Leave the output directory empty. `vercel.json` controls the API function and Vite static output.
13. Add these Vercel environment variables for Production, Preview, and Development:

```env
DATABASE_URL=your-supabase-postgres-connection-string
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
CORS_ORIGIN=https://your-vercel-project.vercel.app
PORT=5000
VITE_API_BASE_URL=/api
```

14. Click **Deploy**.
15. After deployment finishes, open `https://your-vercel-project.vercel.app/health`.
16. Open `https://your-vercel-project.vercel.app/api/doctors`.
17. Open the app URL and generate the June 2026 roster.
18. After assigning a custom production domain, update `CORS_ORIGIN` to that domain and redeploy.

For CLI deployment:

```bash
npm install -g vercel
vercel login
vercel link
vercel env add DATABASE_URL production
vercel env add SUPABASE_URL production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add CORS_ORIGIN production
vercel env add VITE_API_BASE_URL production
vercel --prod
```

Use `/api` for `VITE_API_BASE_URL` in Vercel so the frontend calls the bundled API on the same domain.

## Known Limitations

- Authentication is not fully implemented; the API assumes an administrator user.
- The scheduler records warnings when Rohan's targets are impossible in partial weeks.
- Browser screenshots are not committed; add them after connecting a real Supabase database and running the app locally or in Vercel.
