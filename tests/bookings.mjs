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
  ...["create", "read", "update"].map((action) => ({
    module: "transports",
    action,
  })),
  ...[
    "destinations",
    "operators",
    "clients",
    "vendors",
    "branches",
    "policies",
    "terms",
  ].flatMap((module) =>
    ["read", "create", "update"].map((action) => ({ module, action })),
  ),
  { module: "hotels", action: "create" },
  { module: "hotels", action: "read" },
  { module: "hotels", action: "update" },
  { module: "itineraries", action: "read" },
  { module: "itineraries", action: "update" },
  { module: "quaries", action: "create" },
  { module: "itineraries", action: "create" },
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
  adults: 2,
  childs: 0,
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
let selections,
  itineraryBody,
  linkedTrip = null;
let submitted,
  retries = 0;
const server = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CRM");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET,POST,PATCH,DELETE,OPTIONS",
  );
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
  if (req.method === "PATCH" && req.url === "/api/quary/update/query") {
    let body = "";
    for await (const chunk of req) body += chunk;
    submitted = JSON.parse(body);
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
      if (req.url === "/api/itinerary/create") itineraryBody = submitted;
    }
  }
  if (
    req.method === "PATCH" &&
    req.url === "/api/quary/assign/itinerary/query"
  ) {
    let body = "";
    for await (const chunk of req) body += chunk;
    selections = JSON.parse(body);
    linkedTrip = selections.itinerary_id;
  }
  res.setHeader("Content-Type", "application/json");
  const result = {
    "/api/user/me": client,
    "/api/transport/all": [
      {
        id: "van",
        vehicle_name: "Coast Van",
        vehicle_number: "KA01AB1234",
        vehicle_type: "Van",
        destination_ids: ["goa"],
        destination_names: "Goa",
        currency: "usd",
        operator: "vendor",
        base_price: 800,
        status: "active",
        price_valid_from: "2099-01-01",
        price_valid_to: "2099-12-31",
      },
    ],
    "/api/branch/all": [
      { id: "branch", branch_name: "North", city: "Pune", state: "MH" },
    ],
    "/api/client/all": [
      {
        id: "guest",
        name: "Guest",
        client_type: "individual",
        branch_id: "branch",
      },
    ],
    "/api/hotel-vendor/all": [
      {
        id: "agency",
        name: "Bay agency",
        phone: "9876543210",
        destinations: [{ id: "goa", title: "Goa" }],
      },
    ],
    "/api/policy/all": [
      { id: "policy", title: "Cancellation", description: "Details" },
    ],
    "/api/term/all": [{ id: "term", title: "Payment", description: "Details" }],
    "/api/destination/all": [{ id: "goa", title: "Goa" }],
    "/api/transport-operator/all": [{ id: "vendor", name: "Local Cars" }],
    "/api/hotel/all": [
      {
        id: "sample",
        name: "Bay Hotel",
        stars: 3,
        currency: "usd",
        base_price: 150,
        status: "active",
      },
    ],
    "/api/itinerary/form-options": {
      destination_ids: [{ id: "goa", title: "Goa" }],
      policy_ids: [
        { id: "p1", title: "Cancellation" },
        { id: "p2", title: "Child policy" },
      ],
      term_ids: [
        { id: "t1", title: "Deposit" },
        { id: "t2", title: "Refunds" },
      ],
    },
    "/api/itinerary/me/sample": {
      policies: [{ id: "p1", title: "Cancellation" }],
      terms: [{ id: "t1", title: "Deposit" }],
      days: [
        { id: "day1", day_number: 1, title: "Arrival", distance_km: "12.50" },
      ],
    },
    "/api/itinerary/all": [
      {
        id: "sample",
        name: "Test coast",
        destinations: [{ id: "goa", title: "Goa", visit_order: 1 }],
        inclusions: ["Breakfast"],
        currency: "usd",
        base_price: 400,
        total_days: 1,
        status: "active",
      },
    ],
    "/api/itinerary/create": { id: "new-trip" },
    "/api/quary/create": { id: "query" },
    "/api/quary/form-options": {
      client: [{ id: "guest", name: "Guest" }],
      destination_ids: [{ id: "goa", title: "Goa" }],
    },
    "/api/quary/planner/query": {
      query: {
        ...query,
        branch_id: null,
        client_name: "Guest",
        currency: "inr",
        total_days: 4,
        adults: 2,
        childs: 0,
        payment_status: "paid",
        itinerary_id: linkedTrip,
        itinerary_name: linkedTrip ? "Goa coast" : null,
      },
      destinations: [{ id: "goa", title: "Goa" }],
      days: linkedTrip
        ? [
            {
              day_number: 1,
              title: linkedTrip === "trip" ? "Beach walk" : "Arrival",
            },
          ]
        : [],
      bookings: [{ kind: "hotel", status: "confirmed", count: 1 }],
      itineraries: [
        { id: "trip", name: "Goa coast", start_date: "2099-01-02" },
      ],
      hotels: ["Bay", "Dunes"].map((name, i) => ({
        id: name.toLowerCase(),
        name,
        destinations: "goa",
        stars: 4,
        currency: "inr",
        base_price: 3500,
        price_valid_from: "2099-01-01",
        price_valid_to: "2099-02-01",
      })),
      vehicles: [
        {
          id: "car",
          name: "Innova",
          vehicle_type: "SUV",
          location: "Goa",
          currency: "inr",
          base_price: 2500,
          price_valid_from: "2099-01-01",
          price_valid_to: "2099-02-01",
        },
      ],
    },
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
      destinations: [
        { quary_id: "query", destination_id: "goa", title: "Goa" },
      ],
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
  await click("Edit details");
  const queryEdit = page.getByRole("dialog", { name: "Edit details" });
  await queryEdit.locator('[name="date_from"]').fill("2098-12-30");
  assert.equal(await queryEdit.locator('[name="travel_month"]').count(), 0);
  await queryEdit.getByRole("button", { name: "Save changes" }).click();
  await queryEdit.waitFor({ state: "hidden" });
  assert.equal(submitted.travel_month, "December 2098");
  assert.deepEqual(submitted.destination_ids, ["goa"]);
  await page.goto(origin + "/queries");
  await click("Create query");
  const drawer = page.getByRole("dialog", { name: "Create query" });
  await drawer.locator('[name="client"]').selectOption("guest");
  assert.equal(await drawer.getByText("Import itinerary").count(), 0);
  await drawer.locator('[name="date_from"]').fill("2099-01-02");
  await drawer.locator('[name="date_to"]').fill("2099-01-05");
  await drawer.getByRole("button", { name: /Destinations: Select/i }).click();
  await drawer.getByRole("option", { name: /Goa/ }).click();
  await click("Add");
  await drawer
    .getByRole("button", { name: "Create query", exact: true })
    .click();
  await page.waitForURL(origin + "/queries/query", { timeout: 30000 });
  assert.equal(submitted.itinerary_id, undefined);
  assert.deepEqual(submitted.destination_ids, ["goa"]);
  assert.equal(submitted.branch_id, undefined);
  await page.getByText("Innova", { exact: true }).waitFor();
  await page.getByText("Dunes", { exact: true }).waitFor();
  const hotelPanel = await page
    .getByRole("region", { name: "Hotel recommendations" })
    .boundingBox();
  const transportPanel = await page
    .getByRole("region", { name: "Transport recommendations" })
    .boundingBox();
  assert.ok(hotelPanel && transportPanel && hotelPanel.y < transportPanel.y);
  assert.ok(Math.abs(hotelPanel.height - transportPanel.height) <= 1);
  await click("Import itinerary");
  await page.getByRole("button", { name: /Goa coast/ }).click();
  await page.getByText("Beach walk", { exact: true }).waitFor();
  assert.equal(linkedTrip, "trip");
  await click("Choose hotels & transport");
  await click("Add Dunes");
  await click("Save selections");
  await page.getByText("Beach walk", { exact: true }).waitFor();
  assert.deepEqual(selections.hotel_ids, ["dunes"]);
  await click("Create new itinerary");
  await page.getByLabel("Day 1 title").fill("Arrival");
  await click("Add Bay");
  await click("Add Innova");
  await click("Save itinerary");
  await page.getByText("Arrival", { exact: true }).waitFor();
  assert.equal(linkedTrip, "new-trip");
  assert.deepEqual(selections.hotel_ids, ["bay"]);
  assert.equal(itineraryBody.days[0].title, "Arrival");
  assert.equal(selections.transport, "car");
  for (const key of [
    "start_date",
    "end_date",
    "hotel_ids",
    "transport",
    "adults",
    "childs",
  ])
    assert.equal(key in itineraryBody, false);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Hotels");
  await page.getByText("Bay", { exact: true }).waitFor();
  await click("Transport");
  await page.getByText("Innova", { exact: true }).waitFor();
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log(
    "Drawer, saved query redirect, import, itinerary days, hotel and transport passed.",
  );
  await page.goto(origin + "/itineraries");
  await click("Create itinerary");
  const createForm = page.getByRole("dialog", { name: "Create itinerary" });
  await createForm.locator('[name="name"]').fill("Test package");
  assert.equal(
    await createForm.locator('[name="currency"]').inputValue(),
    "INR",
  );
  const controls = await createForm
    .locator("input[name],textarea[name],select[name]")
    .evaluateAll((items) =>
      items.map((i) => i.name || i.getAttribute("aria-label")),
    );
  assert.equal(controls[0], "name");
  for (const key of [
    "start_date",
    "end_date",
    "hotel_ids",
    "transport",
    "adults",
    "childs",
  ])
    assert.ok(!controls.includes(key));
  await createForm
    .getByRole("button", { name: /Destinations: Select/i })
    .click();
  await createForm.getByRole("option", { name: /Goa/ }).click();
  await click("Add");
  await createForm.locator('[name="base_price"]').fill("2500");
  await createForm.locator('[name="inclusions"]').fill("Breakfast\nLunch");
  for (const name of ["Cancellation", "Child policy", "Deposit", "Refunds"])
    await createForm.getByRole("checkbox", { name }).check();
  await createForm.getByRole("button", { name: "Add day" }).click();
  await createForm.getByLabel("Day 1 title").fill("Arrival");
  await createForm.getByLabel("Day 1 distance (km)").fill("12.50");
  await createForm.locator('[name="notes"]').fill("Flexible");

  await click("Save changes");
  await createForm.waitFor({ state: "hidden" });
  assert.deepEqual(itineraryBody.inclusions, ["Breakfast", "Lunch"]);
  assert.deepEqual(itineraryBody.policy_ids, ["p1", "p2"]);
  assert.deepEqual(itineraryBody.term_ids, ["t1", "t2"]);
  assert.equal(itineraryBody.days[0].distance_km, 12.5);
  assert.equal(itineraryBody.currency, "INR");
  await page.goto(origin + "/itineraries?id=sample");
  await click("Edit details");
  const editForm = page.getByRole("dialog", { name: "Edit details" });
  await editForm.locator('[name="currency"]').waitFor();
  assert.ok(
    await editForm.getByRole("checkbox", { name: "Cancellation" }).isChecked(),
  );
  assert.ok(
    await editForm.getByRole("checkbox", { name: "Deposit" }).isChecked(),
  );
  assert.equal(
    await editForm.getByLabel("Day 1 title").inputValue(),
    "Arrival",
  );
  assert.equal(await editForm.locator('[name="currency"]').inputValue(), "USD");
  assert.equal(
    await editForm.locator('[name="inclusions"]').inputValue(),
    "Breakfast",
  );
  assert.deepEqual(
    await editForm
      .locator("input[name],textarea[name],select[name]")
      .evaluateAll((items) =>
        items.map((i) => i.name || i.getAttribute("aria-label")),
      ),
    controls,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await editForm.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log("Itinerary create and edit layout, currency and content passed.");
  await page.goto(origin + "/accommodations");
  await click("Create hotel");
  const hotelForm = page.getByRole("dialog", { name: "Create hotel" });
  await hotelForm
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "4 stars" }) })
    .click();
  assert.equal(
    await hotelForm.locator('[name="currency"]').inputValue(),
    "INR",
  );
  assert.equal(
    await hotelForm.locator('[name="stars"]:checked').inputValue(),
    "4",
  );
  await hotelForm.getByRole("radio", { name: "4 stars" }).press("ArrowRight");
  assert.equal(
    await hotelForm.locator('[name="stars"]:checked').inputValue(),
    "5",
  );
  await page.goto(origin + "/accommodations?id=sample");
  await click("Edit details");
  const hotelEdit = page.getByRole("dialog", { name: "Edit details" });
  await hotelEdit
    .getByRole("radio", { name: "3 stars" })
    .waitFor({ state: "attached" });
  assert.equal(
    await hotelEdit.locator('[name="stars"]:checked').inputValue(),
    "3",
  );
  assert.equal(
    await hotelEdit.locator('[name="currency"]').inputValue(),
    "USD",
  );
  console.log("Hotel star selection, keyboard controls and currency passed.");
  await page.goto(origin + "/transports");
  await click("Create vehicle");
  const vehicle = page.getByRole("dialog", { name: "Create vehicle" });
  await vehicle.locator('[name="vehicle_name"]').waitFor();
  assert.equal(await vehicle.locator('[name="currency"]').inputValue(), "INR");
  assert.equal(
    await vehicle
      .locator(
        '[name="stars"],[name="destination_from"],[name="destination_to"]',
      )
      .count(),
    0,
  );
  await vehicle.getByRole("button", { name: /Destinations: Select/i }).click();
  await vehicle.getByRole("option", { name: /Goa/ }).click();
  await click("Add");
  await vehicle.getByRole("button", { name: /Vendor.*: Select/i }).click();
  await vehicle.getByRole("option", { name: /Local Cars/ }).click();
  await page.goto(origin + "/transports?id=van");
  await click("Edit details");
  const vehicleEdit = page.getByRole("dialog", { name: "Edit details" });
  await vehicleEdit.getByText("Goa", { exact: true }).first().waitFor();
  assert.equal(
    await vehicleEdit.locator('[name="currency"]').inputValue(),
    "USD",
  );
  console.log("Vehicle destinations, vendor and currency passed.");
  for (const [path, id, createLabel] of [
    ["clients", "guest", "Create client"],
    ["destinations", "goa", "Create destination"],
    ["vendors", "agency", "Create hotel vendor"],
    ["operators", "vendor", "Create transport operator"],
    ["policies", "policy", "Create policy"],
    ["terms", "term", "Create term"],
    ["branches", "branch", "Create branch"],
  ]) {
    await page.goto(origin + "/" + path);
    await click(createLabel);
    const createDialog = page.getByRole("dialog", { name: createLabel });
    await createDialog.locator("form").waitFor();
    const controls = (dialog) =>
      dialog
        .locator("input[name],select[name],textarea[name]")
        .evaluateAll((nodes) =>
          nodes.map((node) => [node.name, node.type, node.required]),
        );
    const expected = await controls(createDialog);
    await page.goto(origin + "/" + path + "?id=" + id);
    await click("Edit details");
    const editDialog = page.getByRole("dialog", { name: "Edit details" });
    await editDialog.locator("form").waitFor();
    assert.deepEqual(await controls(editDialog), expected, path);
    assert.equal(await editDialog.locator('[name="branch_id"]').count(), 0);
    assert.ok(
      await editDialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      path,
    );
  }
  console.log("Shared create and edit fields passed.");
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
    .getByRole("combobox", { name: /^Destination/ })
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
