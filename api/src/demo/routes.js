const demo = require("./data");

const RE_UID = /^[A-Za-z0-9_-]{1,64}$/;
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/;

function readNumber(value) {
  return /^\d+$/.test(value) ? Number(value) : null;
}

function badRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

function notFound(res, message = "Resource not found") {
  return res.status(404).json({ success: false, message });
}

function ok(res, payload) {
  return res.json({
    success: true,
    update: demo.updateTimestamp(),
    ...payload,
  });
}

// Подключает маршруты расписания в демо-режиме к уже созданному роутеру
// (requireAuth и fresh-limiter уже навешены в schedule.js).
function attachDemoRoutes(router) {
  router.get("/faculties", (_req, res) =>
    ok(res, { courses: demo.getFaculties() })
  );

  router.get("/courses", (_req, res) =>
    ok(res, { courses: demo.getCourses() })
  );

  router.get("/faculties/:facId/groups", (req, res) => {
    const facId = readNumber(req.params.facId);
    if (facId === null) return badRequest(res, "Invalid faculty id");
    return ok(res, { groups: demo.getGroups({ facId, includeSubgroups: true }) });
  });

  router.get("/faculties/:facId/groups/main", (req, res) => {
    const facId = readNumber(req.params.facId);
    if (facId === null) return badRequest(res, "Invalid faculty id");
    return ok(res, { groups: demo.getGroups({ facId }) });
  });

  router.get("/faculties/:facId/courses/:courseId/groups", (req, res) => {
    const facId = readNumber(req.params.facId);
    const courseId = readNumber(req.params.courseId);
    if (facId === null || courseId === null) {
      return badRequest(res, "Invalid faculty/course id");
    }
    return ok(res, {
      groups: demo.getGroups({ facId, courseId, includeSubgroups: true }),
    });
  });

  router.get("/faculties/:facId/courses/:courseId/groups/main", (req, res) => {
    const facId = readNumber(req.params.facId);
    const courseId = readNumber(req.params.courseId);
    if (facId === null || courseId === null) {
      return badRequest(res, "Invalid faculty/course id");
    }
    return ok(res, { groups: demo.getGroups({ facId, courseId }) });
  });

  router.get("/groups/:uid/subgroups", (req, res) => {
    const { uid } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid group uid");
    if (!demo.findGroupByUid(uid)) return notFound(res);
    return ok(res, { groups: demo.getSubgroups(uid) });
  });

  router.get("/buildings", (_req, res) =>
    ok(res, { buildings: demo.getBuildings() })
  );

  router.get("/buildings/:buiId/rooms", (req, res) => {
    const buiId = readNumber(req.params.buiId);
    if (buiId === null) return badRequest(res, "Invalid building id");
    return ok(res, { rooms: demo.getRooms(buiId) });
  });

  router.get("/teachers", (_req, res) =>
    ok(res, { teachers: demo.getTeachers() })
  );

  router.get("/teachers/search", (req, res) => {
    const raw = req.query.name;
    const name = typeof raw === "string" ? raw.trim() : "";
    if (name.length < 2) {
      return badRequest(res, "name must be at least 2 characters");
    }
    if (name.length > 100) {
      return badRequest(res, "name must be at most 100 characters");
    }
    return ok(res, { teachers: demo.searchTeachers(name) });
  });

  function handleSchedule(res, start, end, loader) {
    if (!RE_DATE.test(start) || !RE_DATE.test(end)) {
      return badRequest(res, "Invalid date range");
    }
    const rangeError = demo.validateRange(start, end);
    if (rangeError) return badRequest(res, rangeError);
    const timetable = loader();
    if (timetable === null) return notFound(res);
    return ok(res, { timetable });
  }

  router.get("/groups/:uid/dates", (req, res) => {
    const { uid } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid group uid");
    if (!demo.findGroupByUid(uid)) return notFound(res);
    return ok(res, { dates: demo.getDates() });
  });

  router.get("/groups/:uid/schedule/today", (req, res) => {
    const { uid } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid group uid");
    const today = demo.todayString();
    return handleSchedule(res, today, today, () =>
      demo.getGroupSchedule(uid, today, today)
    );
  });

  router.get("/groups/:uid/schedule/:start/:end", (req, res) => {
    const { uid, start, end } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid group uid");
    return handleSchedule(res, start, end, () =>
      demo.getGroupSchedule(uid, start, end)
    );
  });

  router.get("/teachers/:uid/dates", (req, res) => {
    const { uid } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid teacher uid");
    if (!demo.getTeachers().some((teacher) => teacher.UID === uid)) {
      return notFound(res);
    }
    return ok(res, { dates: demo.getDates() });
  });

  router.get("/teachers/:uid/schedule/today", (req, res) => {
    const { uid } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid teacher uid");
    const today = demo.todayString();
    return handleSchedule(res, today, today, () =>
      demo.getTeacherSchedule(uid, today, today)
    );
  });

  router.get("/teachers/:uid/schedule/:start/:end", (req, res) => {
    const { uid, start, end } = req.params;
    if (!RE_UID.test(uid)) return badRequest(res, "Invalid teacher uid");
    return handleSchedule(res, start, end, () =>
      demo.getTeacherSchedule(uid, start, end)
    );
  });

  router.get("/rooms/:roomId/schedule/:start/:end", (req, res) => {
    const { roomId, start, end } = req.params;
    if (!RE_ID.test(roomId)) return badRequest(res, "Invalid room id");
    return handleSchedule(res, start, end, () =>
      demo.getRoomSchedule(roomId, start, end)
    );
  });

  router.get("/update", (_req, res) =>
    res.json({ success: true, update: demo.updateTimestamp() })
  );
}

module.exports = { attachDemoRoutes };
