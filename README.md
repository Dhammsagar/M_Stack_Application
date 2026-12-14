# JobTrack: Job Application Tracker (MERN)

Job seekers often apply to dozens of companies and lose track of where they applied, which stage each application is at, and how many companies have replied. JobTrack keeps every application in one dashboard. You can see each application's status, search and filter them, and check your response rate.

> Built for the Frigga Cloud Software Developer Intern assessment.

---

## Features

| Area | What it does |
|---|---|
| **Authentication** | Register and log in with JWT. Passwords are hashed with bcrypt. The session is restored when the page reloads, and an expired token logs you out automatically. |
| **Applications CRUD** | Add, view, edit and delete applications (company, role, status, location, job URL, applied date, notes). |
| **Quick status update** | Change an application's status straight from the table row. |
| **Dashboard stats** | A count for each status (Wishlist, Applied, Interview, Offer, Rejected) and a **response rate**: replies ÷ applications sent. The counts come from a MongoDB aggregation pipeline. |
| **Search / filter / sort / paginate** | Search runs on the server with debouncing and covers company, role and location. Click a stat card to filter by status. Sort by newest, oldest or company A–Z. Results show 10 per page. |
| **Data isolation** | Each user can only read and change their own records. Requests for another user's records return 404. |
| **Validation** | Forms are checked in the browser for quick feedback. The server checks everything again with `express-validator` and the Mongoose schema. Field-level errors are shown next to the matching inputs. |
| **Error handling** | One error middleware handles every error and maps validation, cast, duplicate-key and malformed-JSON errors, plus 404s, to clear JSON responses. If the API can't be reached, the UI shows a "Retry" option. |

## Tech stack

- **Frontend:** React 19, Vite, React Router, Axios
- **Backend:** Node.js, Express 5, Mongoose
- **Database:** MongoDB
- **Security:** JWT, bcryptjs, helmet, CORS, request body size limit, regex-escaped search
- **Testing:** Jest, Supertest, mongodb-memory-server (in-memory MongoDB for API integration tests), Puppeteer (browser end-to-end tests)

## Architecture

```
React (Vite, :5173)  ──/api (proxy)──►  Express API (:5000)  ──Mongoose──►  MongoDB
  pages / components                     routes → validators → controllers
  AuthContext (JWT in localStorage)      auth middleware, central error handler
```

```
jobtrack/
├── client/                    # React frontend
│   └── src/
│       ├── api/client.js      # Axios instance, auth header + 401 interceptor, API helpers
│       ├── context/           # AuthContext (login/register/logout, session restore)
│       ├── pages/             # AuthPage (login/register), Dashboard
│       └── components/        # Navbar, StatsBar, ApplicationTable, ApplicationForm
├── e2e/ui-flows.js            # Browser end-to-end test of the main UI workflows
├── docker-compose.yml         # Local MongoDB 7
├── server/                    # Express backend
│   ├── src/
│   │   ├── app.js             # Express app (middleware + routes), exported for tests
│   │   ├── server.js          # Entry point: env check, DB connect, listen
│   │   ├── config/db.js
│   │   ├── models/            # User, Application (Mongoose schemas)
│   │   ├── controllers/       # authController, applicationController
│   │   ├── routes/            # auth, applications (+ validation rules)
│   │   ├── middleware/        # auth (JWT), validate, errorHandler
│   │   └── utils/AppError.js
│   └── tests/                 # Jest + Supertest integration tests
└── package.json               # Root scripts: install:all, dev, test, build
```

### REST API

All `/api/applications` routes need the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` → `{ user, token }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ user, token }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/applications` | Query: `status`, `search`, `sort` (`newest`/`oldest`/`company`), `page`, `limit` (≤50) → `{ items, total, page, pages }` |
| GET | `/api/applications/stats` | `{ total, byStatus, responseRate }` |
| GET | `/api/applications/:id` | Single application |
| POST | `/api/applications` | Create (`company`, `role` required) |
| PATCH | `/api/applications/:id` | Partial update |
| DELETE | `/api/applications/:id` | Delete (204) |
| GET | `/api/health` | Health check |

Error responses look like this: `{ "message": "Validation failed", "details": [{ "field": "company", "message": "Company is required" }] }`

## Setup & installation

**Prerequisites:** Node.js 18 or newer, and MongoDB (a local install, Docker or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/Dhammsagar/M_Stack_Application.git
cd M_Stack_Application
npm run install:all          # installs root, server and client dependencies

cp server/.env.example server/.env
# then edit server/.env → set MONGO_URI and a long random JWT_SECRET
```

Start MongoDB locally with Docker, if you don't have it installed:
```bash
docker compose up -d          # MongoDB 7 on localhost:27017, data kept in a named volume
```
Or use a MongoDB Atlas connection string as `MONGO_URI`.

## Running the application

```bash
npm run dev        # starts API on :5000 and React on :5173 together
```
Open http://localhost:5173, create an account and add applications.

Run each part on its own: `npm run dev --prefix server` and `npm run dev --prefix client`.

## Testing

### API integration tests (Jest + Supertest)

```bash
npm test
```
The integration tests start an **in-memory MongoDB**, so they don't need a database. The binary is pinned to MongoDB 7.0.14 in `server/package.json`, the same major version as the Docker database. On the first run, `mongodb-memory-server` downloads it (about 600 MB, so this can take several minutes). Later runs reuse the cached copy.

To skip the download and use a MongoDB you already have running (Docker or CI):
```bash
MONGO_TEST_URI=mongodb://127.0.0.1:27017/jobtrack_test npm test
```
The test database is wiped, so the setup refuses any database whose name does not contain `test`.

Jest runs with `--experimental-vm-modules` (see the first bug below). Node prints an `ExperimentalWarning` for this flag, which is expected.

What the tests cover (17 tests):
- Registration: password is hashed, password never returned, duplicate email → 409, invalid fields → 400 with field details
- Emails keep their dots (`first.last@gmail.com`) and login is case-insensitive
- Login with correct and wrong passwords; `/me` with a missing, invalid or valid token
- Create, then check the record was written to MongoDB; required fields, status enum and URL validation
- List: status filter, search, sorting and pagination; regex characters in search are treated as plain text; repeated query params → 400 instead of a crash
- Update (a partial PATCH keeps the other fields) and delete
- **Ownership:** user B cannot read, edit or delete user A's records
- Malformed ObjectId → 400, unknown id → 404, malformed JSON → 400, unknown route → 404
- The stats aggregation and the response-rate calculation

### UI end-to-end test (Puppeteer)

With the app running (`npm run dev`) and Chrome or Edge installed:
```bash
npm run test:e2e                       # 20 checks in a headless browser
npm run test:e2e -- docs/screenshots   # also saves the README screenshots
```
Set `BROWSER_PATH` if your browser is not in a standard location. The script registers a new user and goes through: redirect when logged out → register (with validation errors) → add 6 applications through the form → check dates, ordering and response rate → filter by stat card → search (including regex characters) → sort → change status inline → edit → delete → reload (session restore) → invalid token (redirect to login) → wrong password → log in → log out. It also fails if the browser console shows unexpected errors.

### Bugs found and fixed during testing

| Bug | How it was found | Fix |
|---|---|---|
| All API tests failed with `Missing required sub-document 'driver' in the client metadata document`, but the running app connected fine | Running `npm test` | I first suspected the MongoDB server version, but the same error happened against MongoDB 7 in Docker. A minimal Jest test showed `client.options.metadata` was `{}`. Calling the driver's `makeClientMetadata` directly revealed the real error: MongoDB driver 7.9 loads `os` with a dynamic `import()`, which Jest's VM sandbox rejects without `--experimental-vm-modules`. The driver swallowed that error and sent an empty handshake. Fix: the test script now runs Jest with `node --experimental-vm-modules`. |
| `first.last@gmail.com` was stored as `firstlast@gmail.com` | Code review of the auth validators | `normalizeEmail()` strips Gmail dots and `+tags`. Replaced it with `toLowerCase()` and added a test. |
| `GET /api/applications?search=a&search=b` returned 500 | Edge-case testing | Repeated params arrive as arrays, so `search.trim()` threw. Added `isString()` validation, so it now returns 400. Added a test. |
| Results could flicker or show stale data when typing or paging fast | Lint warning (`set-state-in-effect`) and review | An older, slower response could overwrite a newer one. The dashboard now ignores responses from outdated requests and derives `loading` from the request key. |
| New application defaulted to yesterday's date between 00:00 and 05:30 IST | Review of date handling | `toISOString()` gives the UTC day. The default now uses the local date, and the table formats calendar dates in UTC. |
| Edit/Delete cell's border did not line up with the row | Screenshot from the e2e run | `display: flex` on a `<td>` broke the table layout. Now uses `text-align` + margin. |
| 404 in the browser console on every page | e2e console check | Missing favicon. Added `public/favicon.svg`. |

## Screenshots / demo

Screenshots were captured from the running app by `npm run test:e2e -- docs/screenshots`.

| Login | Dashboard | Add / Edit |
|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Form](docs/screenshots/form.png) |

Demo video: _add link_

## AI development experience: Code0

<!--
  Fill this section with what you ACTUALLY did in Code0. Reviewers will ask about it.
  Keep the format: Task → How Code0 helped → What I verified myself → Outcome.
-->

I used the **Code0 VS Code extension** during development for … _(summary in your own words)_

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | _e.g. Understanding / planning the project structure_ | | | |
| 2 | _e.g. Writing the validation rules for the applications API_ | | | |
| 3 | _e.g. Debugging an issue_ | | | |
| 4 | _e.g. Generating / extending integration tests_ | | | |
| 5 | _e.g. Refactoring a component_ | | | |

**My takeaway:** _what Code0 was good at, and where you had to correct it_

## Known limitations

- The JWT is kept in `localStorage`, which is simple but less safe against XSS than an httpOnly cookie with a refresh token.
- No password reset or email verification.
- There are no React component unit tests. The UI is covered by the browser end-to-end script, which needs the app running and a local Chrome/Edge, so it is not part of `npm test`.
- No rate limiting on the auth endpoints (`express-rate-limit` would be the next step).
- Deleting an application asks for confirmation with the browser's `confirm()` dialog, not a custom modal.
- Applied dates are calendar days stored as UTC midnight. An application created through the API without a date gets the current timestamp.

## Future improvements

Kanban board view with drag-and-drop between statuses, interview reminders, resume/attachment uploads, CSV export, deployment (Render + Vercel + Atlas).
