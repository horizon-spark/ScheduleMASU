// Демо-данные для публичной витрины проекта.
// Формат ответов повторяет внешний API расписания, чтобы мобильный и
// веб-клиенты работали без изменений.

const DAYS_RU = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];

const FACULTIES = [
  { fac_id: 1, facultee: "Институт информационных технологий" },
  { fac_id: 2, facultee: "Институт естественных наук и технологий" },
  { fac_id: 3, facultee: "Институт экономики и права" },
];

const COURSES = [
  { course_id: 1, course: "1 курс" },
  { course_id: 2, course: "2 курс" },
  { course_id: 3, course: "3 курс" },
  { course_id: 4, course: "4 курс" },
];

const BUILDINGS = [
  { bui_id: 1, building: "Корпус А, пр. Ленина, 92" },
  { bui_id: 2, building: "Корпус Б, ул. Спортивная, 13" },
];

const ROOMS = [
  { room_id: 1, room: "201", room_type: "Лекционная", bui_id: 1 },
  { room_id: 2, room: "305", room_type: "Компьютерный класс", bui_id: 1 },
  { room_id: 3, room: "402", room_type: "Лаборатория", bui_id: 1 },
  { room_id: 4, room: "101", room_type: "Лекционная", bui_id: 2 },
  { room_id: 5, room: "210", room_type: "Семинарская", bui_id: 2 },
];

const TEACHERS = [
  { teacher_id: 1, teacher: "Иванов Иван Иванович", UID: "demo-teacher-ivanov" },
  { teacher_id: 2, teacher: "Петров Пётр Петрович", UID: "demo-teacher-petrov" },
  {
    teacher_id: 3,
    teacher: "Сидорова Анна Викторовна",
    UID: "demo-teacher-sidorova",
  },
  {
    teacher_id: 4,
    teacher: "Смирнова Елена Сергеевна",
    UID: "demo-teacher-smirnova",
  },
  {
    teacher_id: 5,
    teacher: "Кузнецов Дмитрий Андреевич",
    UID: "demo-teacher-kuznetsov",
  },
];

const GROUPS = [
  {
    group_id: 101,
    group: "1ПИ-25-1",
    speciality: "Программная инженерия",
    course_id: 1,
    fac_id: 1,
    maingroup_id: 0,
    UID: "demo-pi-25-1",
    UID_mg: "",
    profile: "it",
  },
  {
    group_id: 102,
    group: "1ИБ-25-1",
    speciality: "Информационная безопасность",
    course_id: 1,
    fac_id: 1,
    maingroup_id: 0,
    UID: "demo-ib-25-1",
    UID_mg: "",
    profile: "it",
  },
  {
    group_id: 201,
    group: "2ПИ-24-1",
    speciality: "Программная инженерия",
    course_id: 2,
    fac_id: 1,
    maingroup_id: 0,
    UID: "demo-pi-24-1",
    UID_mg: "",
    profile: "it",
  },
  {
    group_id: 301,
    group: "3ПИ-23-1",
    speciality: "Программная инженерия",
    course_id: 3,
    fac_id: 1,
    maingroup_id: 0,
    UID: "demo-pi-23-1",
    UID_mg: "",
    profile: "it",
  },
  {
    group_id: 111,
    group: "1ПИ-25-1 (подгруппа 1)",
    speciality: "Программная инженерия",
    course_id: 1,
    fac_id: 1,
    maingroup_id: 101,
    UID: "demo-pi-25-1-sub1",
    UID_mg: "demo-pi-25-1",
    profile: "it",
  },
  {
    group_id: 112,
    group: "1ПИ-25-1 (подгруппа 2)",
    speciality: "Программная инженерия",
    course_id: 1,
    fac_id: 1,
    maingroup_id: 101,
    UID: "demo-pi-25-1-sub2",
    UID_mg: "demo-pi-25-1",
    profile: "it",
  },
  {
    group_id: 401,
    group: "1ЭК-25-1",
    speciality: "Экология и природопользование",
    course_id: 1,
    fac_id: 2,
    maingroup_id: 0,
    UID: "demo-eco-25-1",
    UID_mg: "",
    profile: "science",
  },
  {
    group_id: 501,
    group: "2ХБ-24-1",
    speciality: "Химия и биология",
    course_id: 2,
    fac_id: 2,
    maingroup_id: 0,
    UID: "demo-chem-24-1",
    UID_mg: "",
    profile: "science",
  },
  {
    group_id: 601,
    group: "1ЮР-25-1",
    speciality: "Юриспруденция",
    course_id: 1,
    fac_id: 3,
    maingroup_id: 0,
    UID: "demo-law-25-1",
    UID_mg: "",
    profile: "economics",
  },
  {
    group_id: 701,
    group: "2ЭК-24-1",
    speciality: "Экономика",
    course_id: 2,
    fac_id: 3,
    maingroup_id: 0,
    UID: "demo-econ-24-1",
    UID_mg: "",
    profile: "economics",
  },
  {
    group_id: 801,
    group: "3МН-23-1",
    speciality: "Менеджмент",
    course_id: 3,
    fac_id: 3,
    maingroup_id: 0,
    UID: "demo-mgmt-23-1",
    UID_mg: "",
    profile: "economics",
  },
];

// Ключи — номер дня недели (0 = воскресенье, 1 = понедельник, ..., 6 = суббота).
const TEMPLATES = {
  it: {
    1: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Математический анализ",
        room: "201",
        teacher: "Иванов Иван Иванович",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Основы программирования",
        room: "305",
        teacher: "Петров Пётр Петрович",
      },
      {
        slot: "13:00 - 14:30",
        type: "Лабораторная",
        disciplines: "Базы данных",
        room: "402",
        teacher: "Сидорова Анна Викторовна",
        subGroups: ["Подгруппа 1", "Подгруппа 2"],
      },
    ],
    2: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Операционные системы",
        room: "201",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Компьютерные сети",
        room: "305",
        teacher: "Петров Пётр Петрович",
      },
      {
        slot: "13:00 - 14:30",
        type: "Практика",
        disciplines: "Иностранный язык",
        room: "210",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
    3: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Теория алгоритмов",
        room: "101",
        teacher: "Иванов Иван Иванович",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лабораторная",
        disciplines: "Основы программирования",
        room: "305",
        teacher: "Петров Пётр Петрович",
        subGroups: ["Подгруппа 1", "Подгруппа 2"],
      },
      {
        slot: "13:00 - 14:30",
        type: "Лекция",
        disciplines: "Базы данных",
        room: "201",
        teacher: "Сидорова Анна Викторовна",
      },
    ],
    4: [
      {
        slot: "09:00 - 10:30",
        type: "Практика",
        disciplines: "Математический анализ",
        room: "210",
        teacher: "Иванов Иван Иванович",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лекция",
        disciplines: "Компьютерные сети",
        room: "201",
        teacher: "Петров Пётр Петрович",
      },
      {
        slot: "13:00 - 14:30",
        type: "Лабораторная",
        disciplines: "Операционные системы",
        room: "402",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
    ],
    5: [
      {
        slot: "09:00 - 10:30",
        type: "Практика",
        disciplines: "Базы данных",
        room: "305",
        teacher: "Сидорова Анна Викторовна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Теория алгоритмов",
        room: "210",
        teacher: "Иванов Иван Иванович",
      },
      {
        slot: "13:00 - 14:30",
        type: "Лабораторная",
        disciplines: "Компьютерные сети",
        room: "402",
        teacher: "Петров Пётр Петрович",
      },
    ],
    6: [
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Иностранный язык",
        room: "210",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
  },
  science: {
    1: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Общая химия",
        room: "101",
        teacher: "Смирнова Елена Сергеевна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Высшая математика",
        room: "201",
        teacher: "Иванов Иван Иванович",
      },
    ],
    2: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Экология и природопользование",
        room: "210",
        teacher: "Смирнова Елена Сергеевна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лабораторная",
        disciplines: "Общая химия",
        room: "402",
        teacher: "Сидорова Анна Викторовна",
        subGroups: ["Подгруппа 1", "Подгруппа 2"],
      },
      {
        slot: "13:00 - 14:30",
        type: "Практика",
        disciplines: "Физика",
        room: "201",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
    ],
    3: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Биология",
        room: "101",
        teacher: "Смирнова Елена Сергеевна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Высшая математика",
        room: "210",
        teacher: "Иванов Иван Иванович",
      },
    ],
    4: [
      {
        slot: "09:00 - 10:30",
        type: "Лабораторная",
        disciplines: "Экология и природопользование",
        room: "402",
        teacher: "Смирнова Елена Сергеевна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лекция",
        disciplines: "Физика",
        room: "201",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
      {
        slot: "13:00 - 14:30",
        type: "Практика",
        disciplines: "Иностранный язык",
        room: "210",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
    5: [
      {
        slot: "09:00 - 10:30",
        type: "Практика",
        disciplines: "Биология",
        room: "402",
        teacher: "Сидорова Анна Викторовна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лекция",
        disciplines: "Высшая математика",
        room: "201",
        teacher: "Иванов Иван Иванович",
      },
    ],
    6: [
      {
        slot: "10:45 - 12:15",
        type: "Лабораторная",
        disciplines: "Общая химия",
        room: "402",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
  },
  economics: {
    1: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Экономическая теория",
        room: "101",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Правоведение",
        room: "210",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
    2: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "История России",
        room: "201",
        teacher: "Иванов Иван Иванович",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Статистика",
        room: "305",
        teacher: "Сидорова Анна Викторовна",
      },
    ],
    3: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Менеджмент",
        room: "210",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Иностранный язык",
        room: "305",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
    4: [
      {
        slot: "09:00 - 10:30",
        type: "Практика",
        disciplines: "Экономическая теория",
        room: "210",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
      {
        slot: "10:45 - 12:15",
        type: "Лекция",
        disciplines: "Правоведение",
        room: "101",
        teacher: "Смирнова Елена Сергеевна",
      },
    ],
    5: [
      {
        slot: "09:00 - 10:30",
        type: "Лекция",
        disciplines: "Статистика",
        room: "201",
        teacher: "Сидорова Анна Викторовна",
      },
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "Менеджмент",
        room: "305",
        teacher: "Кузнецов Дмитрий Андреевич",
      },
    ],
    6: [
      {
        slot: "10:45 - 12:15",
        type: "Практика",
        disciplines: "История России",
        room: "210",
        teacher: "Иванов Иван Иванович",
      },
    ],
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 370;

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function toPublicGroup(group) {
  return {
    group_id: group.group_id,
    group: group.group,
    speciality: group.speciality,
    course_id: group.course_id,
    fac_id: group.fac_id,
    maingroup_id: group.maingroup_id,
    UID: group.UID,
    UID_mg: group.UID_mg,
  };
}

function updateTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

function getFaculties() {
  return FACULTIES;
}

function getCourses() {
  return COURSES;
}

function getBuildings() {
  return BUILDINGS;
}

function getTeachers() {
  return TEACHERS;
}

function findGroupByUid(uid) {
  return GROUPS.find((group) => group.UID === uid) || null;
}

function getGroups(filter = {}) {
  return GROUPS.filter((group) => {
    if (!filter.includeSubgroups && group.UID_mg) return false;
    if (filter.facId !== undefined && group.fac_id !== filter.facId) {
      return false;
    }
    if (filter.courseId !== undefined && group.course_id !== filter.courseId) {
      return false;
    }
    return true;
  }).map(toPublicGroup);
}

function getSubgroups(uid) {
  return GROUPS.filter((group) => group.UID_mg === uid).map(toPublicGroup);
}

function getRooms(buildingId) {
  return ROOMS.filter((room) => room.bui_id === buildingId);
}

function findRoom(roomId) {
  return ROOMS.find((room) => room.room_id === roomId) || null;
}

function searchTeachers(query) {
  const normalized = query.toLowerCase();
  return TEACHERS.filter((teacher) =>
    teacher.teacher.toLowerCase().includes(normalized)
  );
}

function validateRange(start, end) {
  if (start > end) return "start must be <= end";
  const days = Math.round(
    (parseDate(end).getTime() - parseDate(start).getTime()) / DAY_MS
  );
  if (days > MAX_RANGE_DAYS) return "Date range too large";
  return null;
}

function lessonsForGroup(group, start, end) {
  const template = TEMPLATES[group.profile] || {};
  const result = [];
  const startDate = parseDate(start);
  const endDate = parseDate(end);
  let index = 0;

  for (
    let current = startDate;
    current.getTime() <= endDate.getTime();
    current = addDays(current, 1)
  ) {
    const dayOfWeek = current.getUTCDay();
    const dayLessons = template[dayOfWeek] || [];

    for (const item of dayLessons) {
      index += 1;
      result.push({
        date: formatDate(current),
        slot: item.slot,
        day_of_week: DAYS_RU[dayOfWeek],
        type: item.type,
        disciplines: item.disciplines,
        room: item.room,
        teacher: item.teacher,
        subGroups: Array.isArray(item.subGroups) ? [...item.subGroups] : [],
        id: group.group_id * 100 + index,
      });
    }
  }

  return result;
}

function getGroupSchedule(uid, start, end) {
  const group = findGroupByUid(uid);
  if (!group) return null;
  return lessonsForGroup(group, start, end);
}

function collectSchedule(start, end) {
  const all = [];
  for (const group of GROUPS) {
    if (group.UID_mg) continue;
    for (const lesson of lessonsForGroup(group, start, end)) {
      all.push({ group, lesson });
    }
  }
  return all;
}

function getTeacherSchedule(uid, start, end) {
  const teacher = TEACHERS.find((item) => item.UID === uid);
  if (!teacher) return null;

  return collectSchedule(start, end)
    .filter(({ lesson }) => lesson.teacher === teacher.teacher)
    .map(({ group, lesson }, index) => ({
      date: lesson.date,
      slot: lesson.slot,
      day_of_week: lesson.day_of_week,
      type: lesson.type,
      disciplines: lesson.disciplines,
      room: lesson.room,
      teacher: lesson.teacher,
      subGroups: [group.group],
      index: index + 1,
    }));
}

function getRoomSchedule(roomId, start, end) {
  const room = findRoom(Number(roomId));
  if (!room) return null;

  return collectSchedule(start, end)
    .filter(({ lesson }) => lesson.room === room.room)
    .map(({ group, lesson }, index) => ({
      date: lesson.date,
      slot: lesson.slot,
      day_of_week: lesson.day_of_week,
      type: lesson.type,
      disciplines: lesson.disciplines,
      room: lesson.room,
      teacher: lesson.teacher,
      subGroups: [group.group],
      index: index + 1,
    }));
}

function getDates() {
  const today = parseDate(todayString());
  const start = addDays(today, -90);
  const end = addDays(today, 90);
  const dates = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    dates.push(formatDate(d));
  }
  return dates;
}

function todayString() {
  return formatDate(new Date());
}

module.exports = {
  getFaculties,
  getCourses,
  getGroups,
  getSubgroups,
  getBuildings,
  getRooms,
  getTeachers,
  searchTeachers,
  findGroupByUid,
  findRoom,
  validateRange,
  getGroupSchedule,
  getTeacherSchedule,
  getRoomSchedule,
  getDates,
  todayString,
  updateTimestamp,
  parseDate,
  formatDate,
};
