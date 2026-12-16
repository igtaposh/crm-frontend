# Atlas Travel CRM

Next.js App Router frontend for the Express and PostgreSQL project in `/home/taposh/crm2.0`. The app uses TypeScript, Tailwind, Axios, Lucide, Recharts and Redux Toolkit. Inter and the [mountain photograph](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1800&q=85) are served locally.

## Start locally

1. Use Node.js and npm. The project was built with Node 26. Install packages with `npm ci` on a fresh checkout.
2. Start or restart the updated Express service using its normal environment. The backend runs its own migrations and email worker on startup. Use a development database and a mail sink when experimenting.
3. Copy `.env.example` to `.env.local` if needed. Set **NEXT_PUBLIC_API_BASE_URL** to the server-side API root, including `/api` and no trailing slash. The local default is `http://127.0.0.1:3000/api`. Use HTTPS for remote services. The frontend never needs database credentials or the signing secret.
4. Run `npm run dev` and open [localhost:3001](http://localhost:3001). Use HTTPS outside localhost. Sign in as an active, verified user in your organization. Use Verify your email address for new accounts.

Run `npm run typecheck`, `npm run lint`, and `npm run build`. Serve the production build with `npm start`. Both development and production use webpack with the Tailwind v4 PostCSS plugin.

## Files

Every screen directory below contains `index.tsx` and `page.tsx`. The routing file re-exports the screen. Parentheses only group routes. Record drawers use shareable URLs such as `/queries?id=<UUID>`.

```text
crm-frontend/
  app/
    layout.tsx  index.tsx  page.tsx  error.tsx  globals.css
    (auth)/
      layout.tsx  login/  reset/
    (app)/
      layout.tsx  dashboard/  queries/  itineraries/  clients/
      destinations/  accommodations/  vendors/  transports/  operators/
      policies/  terms/  payments/  invoices/
      branches/  users/  settings/
    api/[...path]/route.ts
  api/
    base_url.ts  session.ts
  components/
    Workspace.tsx  Sidenav.tsx  Navbar.tsx  Popup.tsx  ChartTooltip.tsx
    Input.tsx  Button.tsx  RecordForm.tsx  OrderedList.tsx  PaymentForm.tsx
    Filters.tsx  Table.tsx  Pagination.tsx  Details.tsx
    StatusBadge.tsx  Skeleton.tsx  Error.tsx
  constraints/
    colors.ts  navigation.ts  permissions.ts  records.ts
  redux/
    provider.tsx  store.ts  hooks.ts
    slices/
      authSlice.ts  themeSlice.ts  navigationSlice.ts
  public/
    summit.jpg
  tests/
    run.sh  seed.cjs  session.cjs  transactions.cjs  forms.cjs
  .env.example  .env.local  .gitignore  README.md
  package.json  package-lock.json  biome.json  tsconfig.json
  next-env.d.ts  postcss.config.mjs
```

## Authentication and access

The browser calls the single Axios client in `api/base_url.ts`. Its base URL is `/api`. The Next.js route handler forwards JSON to the fixed server-side origin. It requires a custom request header and rejects cross-site browser requests. It translates Express's user_token into a Secure, HttpOnly, SameSite=Strict Authorization cookie. The proxy forwards the credential as a bearer token. No JWT is sent to Redux or localStorage. The proxy blocks the separate platform administration API. Express validates identity, account state and session version.

The root navigator and both layouts use `api/session.ts`. A user session loads the profile, organization and assigned branch. Invalid sessions return to login. A server outage shows a retry screen. A 401 during use redirects to login. Permission denials show an error. Logout calls the user logout route and revokes sessions.

Two organization-user API contract additions are included in the backend and documented in its api-endpoint.md. Deploy them with the frontend.

| Route                     | Purpose                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| GET /api/user/me          | Includes the user's assigned permission IDs, modules and actions.                                    |
| GET /api/user/permissions | Lists existing permissions in the current organization for employee creation. Requires users.create. |

No database migration or change to the permission middleware was needed. In `constraints/permissions.ts`, `can(auth, "clients", "create")` checks a specific grant. Role names are for display. A create-only account can submit a form without fetching the module list. Where a related list cannot be read, the form accepts known IDs. The backend always makes the final access and validation decision. Refresh the workspace after an administrator changes grants.

The Redux auth slice holds the profile, role, branch, organization and permissions. Theme and navigation slices hold appearance preferences and mobile drawer state. The provider persists theme and sidebar width in preference cookies. The server sets the theme before paint. Edit the two palettes in `constraints/colors.ts` and semantic utilities in `app/globals.css`.

## Tailwind styling

Use Tailwind utilities directly in JSX. For example, `className="rounded-2xl border border-line bg-panel p-5 text-ink shadow-xs"` creates a card that follows the saved theme. Tailwind reads the palettes in `constraints/colors.ts` at build time. The `@theme inline` section in `app/globals.css` exposes the semantic color utilities. Use `dark:` for overrides that depend on the root dark class. No page stylesheets are needed.

## API and screens

Page-specific requests and state live in each screen's index.tsx. The shared payment form is used by both Queries and Payments. Popup uses a native modal dialog and also renders right-side drawers.

| Screen                                 | Express routes under /api                                                                                            |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Sign-in, verification, reset, settings | /user authentication, OTP, password, profile and email routes                                                        |
| Dashboard                              | Authorized module lists, including /quary/all and /payment/all                                                       |
| Clients                                | /client, /quary/all/:client_id, /payment/all and /invoice/client/:client_id                                          |
| Queries                                | /quary list, details, creation, edits, assignments, status and pricing, plus payment and invoice reads               |
| Itineraries                            | /itinerary and /day, with authorized catalog lookups                                                                 |
| Inventory                              | /destination, /hotel, /hotel-vendor, /transport, /transport-operator, /policy and /term                              |
| Finance                                | /payment/create/:id, /payment/all, /payment/all/:id, /invoice/all, /invoice/me/:id and query or client invoice lists |
| Administration                         | /branch, /user and /organization                                                                                     |

Queries and itineraries share **quaries** permissions. Payment recording requires both **payments.create** and **quaries.update**. Hotel vendors use hotels grants and operators use transports grants. Authorized users can submit and cancel organization changes in Settings. Approval happens in a separate app.

The itinerary editor sends distinct destination_ids and hotel_ids in order. Express persists visit_order and checkin_order. On edit, the server adjusts the submitted price for the hotel difference. Use the existing price before that adjustment. Catalog price changes are separate requests. No browser-side hotel surcharge is added.

The payment form hashes the account, query and payment fields to identify retries in the current tab. It keeps the same UUID in sessionStorage until success. A new completed submission receives a fresh key. Check history before retrying in another tab or after changing payment details. Credits and refunds are displayed separately by currency. Query balances come from the backend. Invoices use the recorded due_amount.

## Scope and limitations

- Search finds permitted pages, clients and destinations. Queries and itineraries have local filters. Lists use client-side filtering and 12-row pagination because the API has no pagination parameters.
- Dashboard charts and recent records come from authorized list responses. The confirmation series uses current status grouped by creation month. There is no audit feed or historical status series. Outstanding balances are available per query. No organization-wide outstanding total is estimated.
- There is no public PDF retrieval endpoint. The email worker generates documents separately. The UI shows invoice data and never edits historical invoices or payments.
- The API has no notification feed, avatar or logo field, branch code, standalone permission provisioning, existing employee role editing, or deletion routes. The app uses a brand mark and initials. Employee creation assigns a role and existing permission IDs. Employee management supports status changes. Organization users request changes through Settings.
- The backend rate limiter counts requests by IP. When running behind this proxy, monitor shared rate limits. List-based reports can become expensive as data grows. Configure trusted proxy handling and rate limits for the deployment topology before high-volume use.
- The supplied brief had no accessible reference image. The UI follows the specified colors, navigation, typography and travel theme.

## Add a screen

1. Create `app/(app)/your-page/index.tsx` and a sibling page.tsx containing `export { default } from "./index";`.
2. Add the route and Lucide icon to constraints/navigation.ts. Map the page to its actual backend module in constraints/permissions.ts and restrict each operation independently.
3. Follow the clients page. Use the shared Axios instance and local state. Match the controller's request types and response fields. Fetch list data only with read permission. Render forms only with the corresponding grants.
4. Add tests using isolated data. Rerun typecheck, lint and build.

## Isolated tests

After building, run `npm test` on Linux with PostgreSQL tools, OpenSSL, Chromium at /usr/bin/chromium and the backend's npm dependencies installed. Set `CRM_BACKEND_DIR` if the backend lives elsewhere. The runner uses ports 3415 and 3416, starts a private PostgreSQL cluster on a temporary Unix socket and copies backend sources without the real .env. It stubs mail delivery, disables the email worker, uses example.test accounts and stops the test services on exit. The printed temporary directory contains disposable data and logs. No live account or payment gateway is involved.

The suite exercises session redirects, password reset with captured OTP, mobile layout, account permissions, client creation, inventory and ordering, day edits, price changes, queries, settlements, refunds, retry behavior and historical invoices. It is integration coverage of the main workflows. It does not exhaust every validation branch, browser or permission combination.
