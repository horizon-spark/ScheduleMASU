const { before, it } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
process.env.DEMO_MODE = "1";
process.env.DEMO_USERNAME = "demo";
process.env.DEMO_PASSWORD = "demo";
process.env.JWT_SECRET = "demo-secret-for-tests-at-least-32-chars";
process.env.REDIS_URL = "";
// LDAP_* и SCHEDULE_API_* намеренно не заданы: в демо-режиме они не нужны.

let app;

before(async () => {
  const { createApp } = require("../src/app");
  app = await createApp();
});

async function login() {
  const res = await request(app)
    .post("/api/login")
    .send({ username: "demo", password: "demo" });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.user.username, "demo");
  assert.ok(res.body.accessToken);
  assert.ok(res.body.refreshToken);
  return res.body;
}

it("reports demo mode in health and readiness", async () => {
  const health = await request(app).get("/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
  assert.equal(health.body.demo, true);

  const ready = await request(app).get("/ready");
  assert.equal(ready.status, 200);
  assert.equal(ready.body.ok, true);
  assert.equal(ready.body.checks.ldap, "demo");
  assert.equal(ready.body.checks.redis, "disabled");
});

it("logs in only with the configured demo credentials", async () => {
  const bad = await request(app)
    .post("/api/login")
    .send({ username: "demo", password: "wrong" });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.code, "INVALID_CREDENTIALS");

  const session = await login();

  const me = await request(app)
    .get("/api/me")
    .set("Authorization", `Bearer ${session.accessToken}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.username, "demo");

  const refreshed = await request(app)
    .post("/api/refresh")
    .send({ refreshToken: session.refreshToken });
  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.body.success, true);
  assert.ok(refreshed.body.accessToken);
});

it("serves demo directories, teachers and rooms", async () => {
  const { accessToken } = await login();
  const auth = (req) => req.set("Authorization", `Bearer ${accessToken}`);

  const faculties = await auth(request(app).get("/api/faculties"));
  assert.equal(faculties.status, 200);
  assert.ok(faculties.body.courses.length >= 3);

  const courses = await auth(request(app).get("/api/courses"));
  assert.equal(courses.status, 200);
  assert.ok(courses.body.courses.length >= 3);

  const groups = await auth(
    request(app).get("/api/faculties/1/courses/1/groups/main")
  );
  assert.equal(groups.status, 200);
  assert.ok(groups.body.groups.some((g) => g.UID === "demo-pi-25-1"));

  const buildings = await auth(request(app).get("/api/buildings"));
  assert.equal(buildings.status, 200);
  assert.ok(buildings.body.buildings.length > 0);

  const rooms = await auth(request(app).get("/api/buildings/1/rooms"));
  assert.equal(rooms.status, 200);
  assert.ok(rooms.body.rooms.length > 0);

  const teachers = await auth(
    request(app).get("/api/teachers/search").query({ name: "Иван" })
  );
  assert.equal(teachers.status, 200);
  assert.equal(teachers.body.teachers[0].UID, "demo-teacher-ivanov");

  const shortQuery = await auth(
    request(app).get("/api/teachers/search").query({ name: "И" })
  );
  assert.equal(shortQuery.status, 400);
});

it("returns mock schedules for groups, teachers and rooms", async () => {
  const { accessToken } = await login();
  const auth = (req) => req.set("Authorization", `Bearer ${accessToken}`);

  const group = await auth(
    request(app).get("/api/groups/demo-pi-25-1/schedule/2026-12-14/2026-12-20")
  );
  assert.equal(group.status, 200);
  assert.ok(group.body.timetable.length > 0);
  assert.equal(group.body.timetable[0].day_of_week, "Понедельник");
  assert.ok(group.body.timetable.some((lesson) => lesson.subGroups.length > 0));

  const teacher = await auth(
    request(app).get(
      "/api/teachers/demo-teacher-ivanov/schedule/2026-12-14/2026-12-20"
    )
  );
  assert.equal(teacher.status, 200);
  assert.ok(teacher.body.timetable.length > 0);
  assert.ok(Array.isArray(teacher.body.timetable[0].subGroups));
  assert.ok(teacher.body.timetable[0].index > 0);

  const room = await auth(
    request(app).get("/api/rooms/1/schedule/2026-12-14/2026-12-20")
  );
  assert.equal(room.status, 200);
  assert.ok(room.body.timetable.length > 0);

  const badRange = await auth(
    request(app).get("/api/groups/demo-pi-25-1/schedule/2026-12-20/2026-12-14")
  );
  assert.equal(badRange.status, 400);

  const unknownGroup = await auth(
    request(app).get("/api/groups/no-such-group/schedule/2026-12-14/2026-12-20")
  );
  assert.equal(unknownGroup.status, 404);
});

it("still requires authentication for demo schedule routes", async () => {
  const res = await request(app).get("/api/faculties");
  assert.equal(res.status, 401);
});
