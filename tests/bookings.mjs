import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const origin = "http://127.0.0.1:34571";
const api = "http://127.0.0.1:34572/api";
const permissions = ["read", "update", "delete"].map((action) => ({
  module: "quaries",
  action,
}));
permissions.push(
  { module: "roles", action: "create" },
  { module: "roles", action: "update" },
  { module: "users", action: "create" },
  { module: "bookings", action: "create" },
  { module: "roles", action: "read" },
  { module: "roles", action: "delete" },
);
const deleted = [];
const client = {
  id: "agent",
  name: "Agent",
  email: "test@example.com",
  permissions,
};
const query = {
  id: "query",
  quary_no: "Q-01",
  status: "pending",
  client_name: "Guest",
  date_from: "2099-01-02",
  date_to: "2099-01-05",
  itinerary_id: "trip",
};
const content = "*Booking*\nGuest details 🛏️\nTwo adults";
const data = {
  ...query,
  client: "Guest",
  adults: 2,
  childs: 1,
  destinations: [
    { id: "goa", title: "Goa" },
    { id: "pune", title: "Pune" },
  ],
  hotels: [
    { id: "a", name: "Goa Hotel", destination_id: "goa" },
    { id: "b", name: "Pune Hotel", destination_id: "pune" },
  ],
  vehicles: [
    {
      id: "c",
      name: "SUV",
      vehicle_number: "GA12AB1234",
      operator: "Agency",
      attached: true,
    },
  ],
  bookings: [],
  messages: [
    {
      id: "msg",
      recipient_name: "Hotel",
      recipient_phone: "9876543210",
      created_at: new Date(),
      content,
      notification_type: "hotel_request",
      status: "failed",
      failure_reason: "Test",
    },
  ],
};
let submitted,
  retries = 0;
const server = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CRM");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  if (req.method === "OPTIONS") return res.end();
  if (req.method === "DELETE") {
    deleted.push(req.url);
    if (deleted.length === 1) {
      res.writeHead(409, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          success: false,
          message: "Temporary deletion failure.",
        }),
      );
    }
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ success: true, message: "Deleted" }));
  }
  if (req.method === "POST" && req.url === "/api/user/roles") {
    let body = "";
    for await (const chunk of req) body += chunk;
    submitted = JSON.parse(body);
    res.setHeader("Content-Type", "application/json");
    return res.end(
      JSON.stringify({ data: { id: "new-role", name: submitted.name } }),
    );
  }
  if (req.method === "POST") {
    if (req.url.includes("/retry/")) retries++;
    else {
      let body = "";
      for await (const chunk of req) body += chunk;
      submitted = JSON.parse(body);
    }
  }
  res.setHeader("Content-Type", "application/json");
  const result = {
    "/api/user/me": client,
    "/api/user/role-options": [{ id: "sales", name: "Sales" }],
    "/api/user/roles": [
      { id: "role1", name: "Custom", shared: false, permissions: ["perm1"] },
    ],
    "/api/user/permissions": [
      { id: "perm1", module: "clients", action: "create" },
    ],
    "/api/organization/me": { name: "Test" },
    "/api/quary/all": {
      quaries: deleted.length >= 2 ? [] : [query],
      destinations: [],
    },
    "/api/quary/all?archived=true": {
      quaries: [
        {
          ...query,
          deleted_at: "2026-12-19",
          creator_id: null,
          creator_name: "Former Agent",
          client_name_deleted_at: "2026-12-19",
        },
      ],
      destinations: [],
    },
    "/api/quary/me/query": { client: { name: "Guest" } },
  };
  res.end(
    JSON.stringify(
      req.url === "/api/bookings/query"
        ? data
        : { data: result[req.url] || [] },
    ),
  );
});
await new Promise((resolve) => server.listen(34572, "127.0.0.1", resolve));
// Isolate the Next development lock and cache from the developer's server.
import { mkdtemp, cp, symlink, rm } from "node:fs/promises";
const cwd = await mkdtemp("/tmp/crm-ui-");
for (const file of [
  "api",
  "app",
  "components",
  "constraints",
  "redux",
  "public",
  "package.json",
  "tsconfig.json",
  "postcss.config.mjs",
]) {
  await cp(file, cwd + "/" + file, { recursive: true });
}
await symlink(process.cwd() + "/node_modules", cwd + "/node_modules", "dir");
const next = spawn(
  "node",
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "-H",
    "127.0.0.1",
    "-p",
    "34571",
  ],
  {
    env: {
      ...process.env,
      NEXT_PUBLIC_API_BASE_URL: api,
      NEXT_TELEMETRY_DISABLED: "1",
    },
    cwd,
    stdio: "inherit",
  },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(origin + "/favicon.ico");
      break;
    } catch {
      await wait(500);
    }
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
  });
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.addCookies([
    { name: "user_token", value: "test", url: origin },
  ]);
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.setDefaultTimeout(10000);
  data.booking_error = "Assign an itinerary to this query before booking.";
  data.itinerary_id = null;
  await page.goto(origin + "/queries?id=query", { timeout: 60000 });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(origin + "/users");
  await click("Create user");
  await page.locator('input[name="name"]').fill("Sample");
  await page.locator('select[name="role_id"]').selectOption("sales");
  await click("Create custom role");
  const editor = page.getByRole("dialog", { name: "Create role", exact: true });
  await editor.locator('input[name="name"]').fill("Reservations");
  await editor.getByRole("checkbox").check();
  await editor.getByRole("button", { name: "Save changes" }).click();
  await editor.waitFor({ state: "hidden" });
  assert.deepEqual(submitted, { name: "Reservations", permissions: ["perm1"] });
  assert.equal(
    await page.locator('select[name="role_id"]').inputValue(),
    "new-role",
  );
  assert.equal(await page.locator('input[name="name"]').inputValue(), "Sample");
  submitted = undefined;
  await page.goto(origin + "/roles");
  await click("Edit");
  assert.ok(await page.getByRole("checkbox").isChecked());
  await click("Cancel");
  console.log("Role selection, creation and edit form passed.");
  await page.goto(origin + "/queries?id=query");
  for (const [button, action] of [
    ["Book Hotel", "book a hotel"],
    ["Book Transport", "book transport"],
  ]) {
    await click(button);
    await page
      .getByRole("alert")
      .filter({ hasText: `Cannot ${action}. ${data.booking_error}` })
      .waitFor();
    assert.equal(submitted, undefined);
  }
  delete data.booking_error;
  data.itinerary_id = query.itinerary_id;
  await page.reload();
  await click("Book Hotel");
  assert.equal(
    await page.getByLabel("Check-in date").getAttribute("min"),
    query.date_from,
  );
  assert.equal(await page.getByLabel("Total pax").inputValue(), "3");
  assert.equal(await page.getByLabel("Client name").isDisabled(), true);
  await page
    .getByLabel("Destination", { exact: false })
    .first()
    .selectOption("pune");
  assert.equal(await page.getByLabel("Hotel name").inputValue(), "b");
  await page.getByLabel("Room type").fill("Deluxe");
  await page.getByLabel("Room requirements").fill("Double");
  await click("Create booking and request confirmation");
  await click("Book Transport");
  assert.equal(submitted.resource_id, "b");
  await page.getByLabel("Seat type").fill("Standard");
  await page.getByLabel("Seat requirements").fill("3");
  await click("Create booking and request confirmation");
  await page
    .locator("summary")
    .filter({ hasText: "WhatsApp messages" })
    .click();
  assert.equal(submitted.resource_id, "c");
  await click("Copy Message");
  await wait(200);
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    content,
  );
  assert.equal(
    new URL(
      await page.getByText("Open WhatsApp").getAttribute("href"),
    ).searchParams.get("text"),
    content,
  );
  await click("Resend Message");
  await wait(200);
  assert.equal(retries, 1);
  await click("Delete query Q-01");
  await click("Cancel");
  assert.equal(deleted.length, 0);
  await click("Delete query Q-01");
  await click("Delete query");
  await page.getByText("Temporary deletion failure.").waitFor();
  await click("Delete query");
  await page.waitForURL(origin + "/queries");
  assert.deepEqual(deleted, [
    "/api/quary/delete/query",
    "/api/quary/delete/query",
  ]);
  await click("Deleted queries");
  await click("View details");
  await page
    .getByRole("dialog")
    .getByText("Former Agent", { exact: false })
    .first()
    .waitFor();
  assert.ok(
    (await page
      .getByRole("dialog")
      .getByText("No longer available", { exact: true })
      .count()) >= 2,
  );
  assert.equal(
    await page.getByRole("button", { name: "Book Hotel" }).count(),
    0,
  );
  assert.equal(
    await page.getByRole("button", { name: "Delete query Q-01" }).count(),
    0,
  );
  await page.goto(origin + "/roles");
  await click("Delete role Custom");
  await click("Delete role");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(deleted.at(-1), "/api/user/roles/role1");
  console.log(
    "Booking forms, filtering, preview, clipboard, manual link and resend passed.",
  );
} finally {
  await browser?.close();
  next.kill();
  server.closeAllConnections();
  server.close();
  if (next.exitCode === null)
    await new Promise((resolve) => next.once("exit", resolve));
  await rm(cwd, { recursive: true, force: true });
}
