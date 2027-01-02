/* Home, setup and settings for the 2027 planner */
(() => {
  "use strict";
  const KEY = "personal_planner_2027_home_v1";
  const LEGACY = "lavender_planner_data_v2";
  const $ = (id) => document.getElementById(id);
  const themes = [
    {
      id: "watercolour",
      name: "Japanese watercolour",
      image: "planner-assets/spring-art.png",
    },
    {
      id: "spring",
      name: "Cherry blossom",
      image: "planner-assets/koi-art.png",
    },
    {
      id: "koi",
      name: "Koi pond",
      image: "planner-assets/watercolour-art.png",
    },
    {
      id: "autumn",
      name: "Autumn maple",
      image: "planner-assets/autumn-art.png",
    },
  ];
  const paths = {
    Home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    Calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    "To-do": '<path d="m3 6 2 2 3-4m3 3h10M3 14l2 2 3-4m3 3h10"/>',
    Goals: '<path d="M5 21V3m0 1h13l-3 5 3 5H5"/>',
    Habits:
      '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
    Health: '<path d="M12 21 4 13C-2 6 7 1 12 8c5-7 14-2 8 5z"/>',
    Fitness:
      '<path d="m3 9 3-3 12 12 3-3M6 3l3 3m6 12 3 3M2 12l4-4m12 8 4-4"/>',
    Finances:
      '<circle cx="12" cy="12" r="9"/><path d="M12 6v12m4-9c-1-3-8-2-8 1s8 1 8 4-7 4-8 1"/>',
    Notes: '<path d="M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5"/>',
    Journal:
      '<path d="M6 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm0 0v18m4-14h7"/>',
    Settings:
      '<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  };
  const fresh = () => ({
    name: "",
    theme: "watercolour",
    complete: false,
    days: {},
    events: [],
    calendarDate: "",
    collapsed: false,
    motionWanted: false,
    stepGoal: 8000,
  });
  function displayName(value) {
    return String(value || "").replace(
      /(^|[\s\p{Pd}'’])(\p{L})([^\s\p{Pd}'’]*)/gu,
      (_, separator, first, rest) =>
        separator + first.toLocaleUpperCase() + rest.toLocaleLowerCase(),
    );
  }
  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!v || typeof v !== "object") return fresh();
      return {
        ...fresh(),
        name: typeof v.name === "string" ? v.name.slice(0, 60) : "",
        theme: themes.some((t) => t.id === v.theme) ? v.theme : "watercolour",
        complete: v.complete === true,
        days: v.days && typeof v.days === "object" ? v.days : {},
        events: Array.isArray(v.events) ? v.events : [],
        calendarDate:
          typeof v.calendarDate === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(v.calendarDate)
            ? v.calendarDate
            : "",
        collapsed: !!v.collapsed,
        motionWanted: !!v.motionWanted,
        stepGoal: PlannerSteps.goal(v.stepGoal),
      };
    } catch {
      return fresh();
    }
  }
  let data = read(),
    step = 1,
    page = "Home",
    toastTimer,
    settingsRaw = "",
    editEventId = null,
    eventFromHome = false;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      $("pSaveStatus").textContent =
        "Saved in this browser at " +
        new Date().toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        }) +
        ".";
      document.dispatchEvent(new Event("planner:saved"));
      return true;
    } catch {
      $("pSaveStatus").textContent = "Unable to save in this browser";
      toast("Unable to save in this browser.");
      return false;
    }
  }
  function toast(message) {
    $("pToast").textContent = message;
    $("pToast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("pToast").classList.remove("show"), 2400);
  }
  function theme(id) {
    if (!themes.some((t) => t.id === id)) return;
    data.theme = id;
    document.body.dataset.theme = id;
    setHeroPhoto(id);
    save();
    document
      .querySelectorAll("[data-theme-choice]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.themeChoice === id)),
      );
  }
  function setHeroPhoto(id) {
    const photo = $("pHeroPhoto"),
      theme = themes.find((t) => t.id === id);
    if (photo && theme && photo.getAttribute("src") !== theme.image)
      photo.src = theme.image;
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function themeChoices(target, mini = false) {
    target.replaceChildren();
    themes.forEach((t) => {
      const b = el("button", mini ? "" : "p-theme-choice");
      b.type = "button";
      b.dataset.themeChoice = t.id;
      b.title = t.name;
      b.setAttribute("aria-label", t.name);
      b.setAttribute("aria-pressed", String(data.theme === t.id));
      const img = el("img");
      img.src = t.image;
      img.alt = "";
      b.append(img);
      b.append(
        el(
          "span",
          "",
          mini
            ? {
                watercolour: "Winter",
                spring: "Spring",
                koi: "Koi",
                autumn: "Autumn",
              }[t.id]
            : t.name,
        ),
      );
      b.addEventListener("click", () => theme(t.id));
      target.append(b);
    });
  }
  function action(text, cls, fn) {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function setupStep(n) {
    step = n;
    $("pProgress").replaceChildren(el("span", "", `Step ${n} of 3`));
    const dots = el("span", "p-progress-dots");
    dots.setAttribute("aria-hidden", "true");
    for (let i = 1; i <= 3; i++) dots.append(el("i", i <= n ? "on" : ""));
    $("pProgress").append(dots);
    const box = $("pStepContent");
    box.replaceChildren();
    const title = el("h2", "p-step-title"),
      help = el("p", "p-help"),
      actions = el("div", "p-actions");
    if (n === 1) {
      title.textContent = "What's your name?";
      help.textContent =
        "This is only for your greeting. It stays in your browser.";
      const input = el("input", "p-field");
      input.placeholder = "e.g. Alex";
      input.maxLength = 60;
      input.value = displayName(data.name);
      let nameEdited = false;
      input.addEventListener("input", () => {
        nameEdited = true;
      });
      input.setAttribute("aria-label", "What's your name?");
      const next = () => {
        if (nameEdited) data.name = input.value.trim();
        save();
        setupStep(2);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          next();
        }
      });
      actions.append(
        action("Skip for now", "p-button", () => {
          data.name = "";
          save();
          setupStep(2);
        }),
        action("Continue", "p-primary", next),
      );
      box.append(title, help, input, actions);
    } else if (n === 2) {
      title.textContent = "Choose your theme";
      help.textContent = "You can change this anytime from the sidebar.";
      const grid = el("div", "p-theme-grid");
      themeChoices(grid);
      actions.append(
        action("Back", "p-button", () => setupStep(1)),
        action("Continue", "p-primary", () => {
          save();
          setupStep(3);
        }),
      );
      box.append(title, help, grid, actions);
    } else {
      title.textContent = data.name
        ? `You're all set, ${displayName(data.name)}`
        : "You're all set";
      help.textContent =
        "Your planner is saved automatically in this browser. No account needed.";
      const summary = el("div", "p-summary");
      summary.append(
        el("div", "", `Name: ${displayName(data.name) || "Not set"}`),
        el("div", "", `Theme: ${themes.find((t) => t.id === data.theme).name}`),
      );
      actions.append(
        action("Start planning", "p-primary", () => {
          data.complete = true;
          save();
          showApp("Home");
        }),
      );
      box.append(title, help, summary, actions);
    }
  }
  function showSetup() {
    $("pApp").hidden = true;
    $("pSetup").hidden = false;
    setupStep(1);
  }
  const navItems = [
    "Home",
    "Calendar",
    "To-do",
    "Goals",
    "Habits",
    "Health",
    "Fitness",
    "Finances",
    "Notes",
    "Journal",
    "Settings",
  ];
  function nav() {
    const container = $("pNav");
    container.replaceChildren();
    navItems.forEach((label) => {
      const b = el("button");
      b.type = "button";
      b.title = label;
      b.setAttribute(
        "aria-label",
        label === "Settings" ? "Settings and backup" : label,
      );
      b.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        paths[label] +
        "</svg>";
      b.append(
        el(
          "span",
          "p-nav-label",
          label === "Settings" ? "Settings and backup" : label,
        ),
      );
      if (!["Home", "Calendar", "To-do", "Settings"].includes(label)) {
        b.disabled = true;
        b.title = label + " · planned for a later page";
      } else b.addEventListener("click", () => showPage(label));
      if (label === page) b.setAttribute("aria-current", "page");
      container.append(b);
    });
    PlannerMotion.badge(PlannerTodo.unread());
  }
  function showPage(next) {
    page = next;
    const host = $(
      {
        Home: "pHome",
        Calendar: "pCalendar",
        "To-do": "pTodo",
        Settings: "pSettings",
      }[next],
    );
    PlannerMotion.loading(host);
    $("pApp").classList.remove("p-menu-open");
    $("pMobileMenu").setAttribute("aria-expanded", "false");
    $("pMobileMenu").setAttribute("aria-label", "Open menu");
    for (const [label, id] of [
      ["Home", "pHome"],
      ["Calendar", "pCalendar"],
      ["To-do", "pTodo"],
      ["Settings", "pSettings"],
    ]) {
      const p = $(id);
      p.hidden = label !== next;
      p.classList.remove("p-enter");
      if (label === next) {
        void p.offsetWidth;
        p.classList.add("p-enter");
      }
    }
    nav();
    window.scrollTo(0, 0);
    if (next === "Home") renderHome();
    if (next === "To-do") PlannerTodo.show();
    if (next === "Calendar") renderCalendar();
    if (next === "Settings") {
      settingsRaw = data.name;
      stepUI.settings();
      $("pSettingsName").value = displayName(data.name);
    }
    PlannerMotion.ready(host);
  }
  function showApp(next) {
    $("pSetup").hidden = true;
    $("pApp").hidden = false;
    $("pApp").classList.toggle("is-collapsed", data.collapsed);
    $("pCollapse").setAttribute("aria-expanded", String(!data.collapsed));
    $("pCollapse").setAttribute(
      "aria-label",
      data.collapsed ? "Expand sidebar" : "Collapse sidebar",
    );
    $("pCollapse").textContent = data.collapsed ? "›" : "‹";
    themeChoices($("pThemes"), true);
    themeChoices($("pSettingsThemes"));
    document.body.dataset.theme = data.theme;
    setHeroPhoto(data.theme);
    save();
    showPage(next);
  }
  function dateKey(d = new Date()) {
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function today() {
    const key = dateKey();
    if (!data.days[key]) data.days[key] = { steps: 0, water: 0, schedule: [] };
    const d = data.days[key];
    d.steps = Math.max(0, Number(d.steps) || 0);
    d.water = Math.max(0, Number(d.water) || 0);
    if (!Array.isArray(d.schedule)) d.schedule = [];
    return d;
  }
  function parseDate(key) {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  }
  function formatTime(value) {
    if (!/^\d\d:\d\d$/.test(String(value))) return "";
    const [h, m] = value.split(":").map(Number);
    return new Date(2027, 0, 1, h, m).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  // Older Home plans become calendar events without losing their dates.
  for (const [date, day] of Object.entries(data.days)) {
    if (!day || !Array.isArray(day.schedule)) continue;
    day.schedule.forEach((old, index) => {
      if (old && typeof old.text === "string")
        data.events.push({
          id: "migrated-" + date + "-" + index,
          title: old.text,
          date,
          start: old.time || "",
          end: "",
        });
    });
    day.schedule = [];
  }
  const now = new Date();
  let calendarMonth = new Date(
    2027,
    now.getFullYear() === 2027 ? now.getMonth() : 0,
    1,
    12,
  );
  let selectedDate =
    now.getFullYear() === 2027 ? dateKey(now) : dateKey(calendarMonth);
  if (
    data.calendarDate &&
    !Number.isNaN(parseDate(data.calendarDate).getTime())
  ) {
    selectedDate = data.calendarDate;
    const d = parseDate(selectedDate);
    calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1, 12);
  }
  function rememberDate() {
    data.calendarDate = selectedDate;
    save();
  }
  function tasksDue(key) {
    return ["daily", "weekly", "monthly", "yearly"].flatMap((view) =>
      state[view].todos
        .filter((task) => !task.missedAt && task.dueDate === key)
        .map((task) => ({ task, view })),
    );
  }
  function eventsOn(key) {
    return data.events
      .filter((e) => !e.missedAt && e.date === key)
      .sort((a, b) => String(a.start).localeCompare(String(b.start)));
  }
  let rescheduling = null,
    missedBanner = null,
    missedTimer,
    scanTimer,
    scanning = false,
    lastScanDay = "";
  const encouragement = [
    "You missed {name}, but one missed day doesn't erase your progress. Keep going! 💪",
    "It's okay to miss a day. Reschedule {name} and take the next step. 🌱",
    "A fresh start is waiting. You can still make {name} happen! ✨",
    "Progress includes restarts. Give {name} another date and keep moving. 🌟",
    "One setback cannot undo your effort. You've got this with {name}! 💛",
    "Even champions miss a day sometimes. Try {name} again when you're ready! 🏆",
    "Your effort still matters. Reschedule {name} and keep building momentum. 🚶",
    "Today is another chance to move toward {name}. Keep believing! 🌈",
    "Missing {name} is a moment to reset. You can do this! 🎯",
    "A new date for {name} can help you get back on track. 💪",
    "Be kind to yourself. {name} can wait for a better day. 🌷",
    "Your journey is still moving forward. Try scheduling {name} again! ✨",
    "A pause is part of progress. Make a new plan for {name}. 🌱",
    "You've got another opportunity with {name}. Take it one step at a time! 👣",
    "Keep your eyes on the next step. {name} is still within reach! 🔥",
  ];
  function repeats(item) {
    return !!(
      item.recurring ||
      item.repeat === true ||
      (typeof item.repeat === "string" &&
        !["", "none", "never"].includes(item.repeat.toLowerCase())) ||
      (typeof item.recurrence === "string" &&
        !["", "none", "never"].includes(item.recurrence.toLowerCase())) ||
      item.recurrenceRule
    );
  }
  function oneTimeTasks() {
    return state.daily.todos.filter((t) => {
      const origin = state.planHistory.find((h) => h.id === t.id)?.timeframe;
      return (!origin || origin === "daily") && !repeats(t);
    });
  }
  function missedItems() {
    return [
      ...data.events
        .filter((e) => e.missedAt)
        .map((record) => ({
          kind: "event",
          record,
          date: record.date,
          name: record.title,
          start: record.start,
          end: record.end,
          special: record.special,
        })),
      ...oneTimeTasks()
        .filter((t) => t.missedAt)
        .map((record) => ({
          kind: "task",
          record,
          date: record.dueDate,
          name: record.text,
          start: record.startTime,
          end: record.endTime,
          special: record.special,
        })),
    ].sort(
      (a, b) =>
        String(b.date).localeCompare(String(a.date)) ||
        String(b.record.missedAt).localeCompare(String(a.record.missedAt)),
    );
  }
  function persistMissed() {
    save();
    saveState();
  }
  function refreshMissed() {
    renderMissed();
    if (page === "Calendar") renderCalendar();
    else if (page === "Home") renderHome();
    else if (page === "To-do") PlannerTodo.show();
  }
  function openMissed() {
    showPage("Calendar");
    $("pMissedHistory").scrollIntoView({ block: "start", behavior: "auto" });
    $("pMissedTitle").focus({ preventScroll: true });
  }
  function reschedule(item) {
    rescheduling = item;
    const input = $("pRescheduleDate");
    input.min = dateKey();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    input.value = dateKey(tomorrow);
    $("pRescheduleDialog").showModal();
  }
  $("pRescheduleCancel").addEventListener("click", () => {
    $("pRescheduleDialog").close();
    rescheduling = null;
  });
  $("pRescheduleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!rescheduling) return;
    const date = $("pRescheduleDate").value;
    if (!date || date < dateKey()) return;
    const { kind, record } = rescheduling;
    if (kind === "event") record.date = date;
    else {
      record.dueDate = date;
      updateHistory(record);
    }
    delete record.missedAt;
    rescheduling = null;
    $("pRescheduleDialog").close();
    persistMissed();
    refreshMissed();
  });
  function deleteMissed(item) {
    if (item.kind === "event")
      data.events = data.events.filter((e) => e.id !== item.record.id);
    else PlannerTodo.removeTask(item.record);
  }
  function renderMissed() {
    const list = $("pMissedList"),
      items = missedItems();
    list.replaceChildren();
    $("pMissedCount").textContent = String(items.length);
    $("pClearMissed").disabled = !items.length;
    if (!items.length) {
      list.append(el("p", "p-empty", "Nothing missed. You're on track! 🎯"));
      return;
    }
    for (const item of items) {
      const row = el("div", "p-missed-row"),
        info = el("div", "p-missed-info"),
        buttons = el("div", "p-inline");
      info.append(
        el("strong", "", (item.special ? "⭐ " : "") + item.name),
        el(
          "small",
          "",
          parseDate(item.date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }) +
            (item.start
              ? " · " + PlannerTodo.timeRange(item.start, item.end)
              : ""),
        ),
      );
      buttons.append(
        action("Reschedule", "p-button", () => reschedule(item)),
        action("Mark done", "p-button", () => {
          delete item.record.missedAt;
          if (item.kind === "task")
            PlannerTodo.setDailyTaskDone(item.record, true);
          else item.record.completed = true;
          persistMissed();
          refreshMissed();
        }),
        action("Delete", "p-button p-danger", () => {
          if (!confirm("Delete this missed item permanently?")) return;
          deleteMissed(item);
          persistMissed();
          refreshMissed();
        }),
      );
      row.append(info, buttons);
      list.append(row);
    }
  }
  $("pClearMissed").addEventListener("click", () => {
    if (
      !missedItems().length ||
      !confirm("Permanently delete all missed items?")
    )
      return;
    for (const item of missedItems()) deleteMissed(item);
    persistMissed();
    refreshMissed();
  });
  function missedNotice(items) {
    missedBanner?.remove();
    clearTimeout(missedTimer);
    const special = items.filter((i) => i.special),
      banner = el("aside", "p-missed-banner");
    banner.setAttribute("role", "status");
    if (special.length) {
      if (special.length === 1)
        banner.append(
          el(
            "p",
            "",
            "⚠️ You missed a special event: " +
              special[0].name +
              " on " +
              parseDate(special[0].date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }) +
              ". Don't worry, you can reschedule it and stay on track!",
          ),
        );
      else {
        banner.append(
          el(
            "p",
            "",
            "⚠️ You missed special events. You can reschedule them and stay on track!",
          ),
        );
        const list = el("ul");
        special.forEach((i) =>
          list.append(el("li", "", i.name + " · " + i.date)),
        );
        banner.append(list);
      }
    }
    const normal = items.filter((i) => !i.special);
    if (normal.length)
      banner.append(
        el(
          "p",
          "",
          encouragement[
            Math.floor(Math.random() * encouragement.length)
          ].replace("{name}", () => normal[0].name),
        ),
      );
    const actions = el("div", "p-inline");
    actions.append(action("Got it", "p-button", () => banner.remove()));
    if (special.length === 1)
      actions.append(
        action("Reschedule", "p-primary", () => {
          banner.remove();
          reschedule(special[0]);
        }),
      );
    else
      actions.append(
        action("Missed history", "p-primary", () => {
          banner.remove();
          openMissed();
        }),
      );
    banner.append(actions);
    document.body.append(banner);
    missedBanner = banner;
    if (!special.length) missedTimer = setTimeout(() => banner.remove(), 10000);
  }
  function scanMissed() {
    if (scanning || !data.complete) return;
    scanning = true;
    const today = dateKey(),
      fresh = [];
    const eligible = (date, done, item) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date || "") &&
      date < today &&
      !done &&
      !item.missedAt &&
      !repeats(item);
    for (const record of data.events)
      if (eligible(record.date, record.completed, record)) {
        record.missedAt = new Date().toISOString();
        fresh.push({
          kind: "event",
          record,
          name: record.title,
          date: record.date,
          special: record.special,
        });
      }
    for (const record of oneTimeTasks())
      if (eligible(record.dueDate, record.completed, record)) {
        record.missedAt = new Date().toISOString();
        fresh.push({
          kind: "task",
          record,
          name: record.text,
          date: record.dueDate,
          special: record.special,
        });
      }
    if (fresh.length) {
      persistMissed();
      missedNotice(fresh);
      refreshMissed();
    }
    lastScanDay = today;
    scanning = false;
  }
  function renderCalendar() {
    const year = calendarMonth.getFullYear(),
      month = calendarMonth.getMonth();
    $("pMonthTitle").textContent = calendarMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const grid = $("pCalendarGrid");
    grid.replaceChildren();
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const slots = Math.ceil((offset + count) / 7) * 7;
    for (let i = 0; i < slots; i++) {
      const day = i - offset + 1;
      if (day < 1 || day > count) {
        grid.append(el("div", "p-calendar-blank"));
        continue;
      }
      const key = dateKey(new Date(year, month, day, 12)),
        events = eventsOn(key),
        tasks = tasksDue(key),
        weekly = PlannerTodo.weeklyDue(key);
      const special =
        events.some((e) => e.special) || weekly.some((t) => t.special);
      const cell = action("", "p-calendar-day", () => {
        selectedDate = key;
        rememberDate();
        renderCalendar();
        if (matchMedia("(max-width:820px)").matches) {
          $("pSelectedDate").focus({ preventScroll: true });
          $("pSelectedDate")
            .closest(".p-day-card")
            .scrollIntoView({
              behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
                ? "auto"
                : "smooth",
              block: "start",
            });
        } else {
          grid
            .querySelector("[aria-pressed=true]")
            ?.focus({ preventScroll: true });
        }
      });
      cell.setAttribute(
        "aria-label",
        parseDate(key).toLocaleDateString("en-US", { dateStyle: "full" }) +
          `, ${events.length} events, ${tasks.length + weekly.length} to-dos${special ? ", special event" : ""}`,
      );
      cell.setAttribute("aria-pressed", String(key === selectedDate));
      if (key === dateKey()) cell.setAttribute("aria-current", "date");
      cell.append(el("span", "p-day-number", String(day)));
      if (special) cell.append(el("span", "p-day-star", "⭐"));
      for (const event of events.slice(0, 2))
        cell.append(
          el(
            "span",
            "p-calendar-event",
            (event.special ? "⭐ " : "") + event.title,
          ),
        );
      for (const task of weekly.filter((t) => t.special).slice(0, 2))
        cell.append(el("span", "p-calendar-event", "⭐ " + task.text));
      const normalCount =
        tasks.length + weekly.filter((t) => !t.special).length;
      if (normalCount)
        cell.append(
          el(
            "span",
            "p-calendar-task",
            normalCount + " to-do" + (normalCount === 1 ? "" : "s"),
          ),
        );
      if (events.length > 2)
        cell.append(
          el("span", "p-calendar-more", "+" + (events.length - 2) + " more"),
        );
      grid.append(cell);
    }
    renderDayDetails();
    renderSpecialDays();
    renderMissed();
  }
  function renderDayDetails() {
    $("pSelectedDate").textContent = parseDate(selectedDate).toLocaleDateString(
      "en-US",
      { weekday: "long", month: "long", day: "numeric", year: "numeric" },
    );
    const events = $("pDayEvents"),
      tasks = $("pDayTasks");
    events.replaceChildren();
    tasks.replaceChildren();
    const entries = eventsOn(selectedDate),
      due = tasksDue(selectedDate),
      weekly = PlannerTodo.weeklyDue(selectedDate);
    const specialWeekly = weekly.filter((t) => t.special),
      normalWeekly = weekly.filter((t) => !t.special);
    if (!entries.length && !specialWeekly.length)
      events.append(
        el(
          "p",
          "p-empty",
          "⭐ Add a special event for this day, like a birthday, trip, appointment, or celebration.",
        ),
      );
    for (const entry of entries) {
      const row = el(
        "div",
        "p-list-row" + (entry.special ? " p-special-row" : ""),
      );
      const timing = PlannerTodo.timeRange(entry.start, entry.end);
      row.append(
        el("span", "p-chip", timing || "No time"),
        el("span", "p-row-text", (entry.special ? "⭐ " : "") + entry.title),
        action("Edit", "p-button", () => openEvent(entry.date, entry)),
        action("Delete", "p-remove", () => {
          data.events = data.events.filter((e) => e.id !== entry.id);
          save();
          renderCalendar();
          toast("Event deleted.");
        }),
      );
      events.append(row);
    }
    for (const task of specialWeekly) events.append(weeklyRow(task, true));
    if (!due.length && !normalWeekly.length)
      tasks.append(el("p", "p-empty", "No to-dos due on this day."));
    for (const { task } of due) {
      const row = el("label", "p-list-row"),
        check = el("input");
      check.type = "checkbox";
      check.checked = task.completed;
      check.addEventListener("change", () => {
        PlannerTodo.setDailyTaskDone(task, check.checked);
        renderDayDetails();
      });
      row.append(check, el("span", "p-row-text", task.text));
      if (task.startTime && task.endTime)
        row.append(
          el(
            "span",
            "p-chip",
            PlannerTodo.timeRange(task.startTime, task.endTime),
          ),
        );
      tasks.append(row);
    }
    for (const task of normalWeekly) tasks.append(weeklyRow(task, false));
  }
  function weeklyRow(task, special) {
    const row = el("div", "p-list-row" + (special ? " p-special-row" : ""));
    const check = el("input");
    check.type = "checkbox";
    check.checked = task.done;
    check.setAttribute("aria-label", "Complete " + task.text);
    check.addEventListener("change", () => {
      PlannerTodo.setWeeklyDone(task.id, check.checked);
      renderCalendar();
    });
    row.append(
      check,
      el("span", "p-row-text", (special ? "⭐ " : "") + task.text),
      action("Edit", "p-button", () => {
        showPage("To-do");
        PlannerTodo.openWeekly(task.id);
      }),
    );
    if (task.time)
      row.append(el("span", "p-chip", PlannerTodo.timeLabel(task.time)));
    return row;
  }
  function renderSpecialDays() {
    const box = $("pSpecialDays"),
      m = dateKey(calendarMonth).slice(0, 7);
    box.replaceChildren();
    const items = [
      ...data.events
        .filter((e) => !e.missedAt && e.special && e.date.startsWith(m))
        .map((e) => ({
          date: e.date,
          text: e.title,
          timing: PlannerTodo.timeRange(e.start, e.end),
        })),
      ...PlannerTodo.weeklySpecials(m).map((t) => ({
        date: t.date,
        text: t.text,
        timing: t.time ? PlannerTodo.timeLabel(t.time) : "",
      })),
    ].sort((a, b) => a.date.localeCompare(b.date));
    for (const item of items) {
      const row = el("div", "p-list-row p-special-row");
      row.append(
        el(
          "span",
          "p-row-text",
          "⭐ " +
            parseDate(item.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }) +
            " · " +
            item.text,
        ),
        action("View day", "p-button", () => {
          selectedDate = item.date;
          rememberDate();
          renderCalendar();
          $("pSelectedDate").focus();
        }),
      );
      if (item.timing) row.append(el("span", "p-chip", item.timing));
      box.append(row);
    }
    for (const item of PlannerTodo.monthlySpecials(m)) {
      const row = el("div", "p-list-row p-special-row");
      row.append(
        el(
          "span",
          "p-row-text",
          "⭐ " +
            parseDate(item.month + "-01").toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            }) +
            " - " +
            item.text,
        ),
        action("Open month plan", "p-button", () => {
          showPage("To-do");
          PlannerTodo.openMonth(item.month);
        }),
      );
      if (item.time)
        row.append(el("span", "p-chip", PlannerTodo.timeLabel(item.time)));
      box.append(row);
    }
    if (!box.childElementCount)
      box.append(el("p", "p-empty", "No special events for this month."));
  }
  function openEvent(date, entry = null, fromHome = false) {
    eventFromHome = fromHome;
    editEventId = entry ? entry.id : null;
    $("pEventTitle").textContent = entry
      ? "Edit event"
      : fromHome
        ? "Add to today's schedule"
        : "Add event";
    $("pEventSave").textContent = entry
      ? "Save event"
      : fromHome
        ? "Add plan"
        : "Add event";
    $("pScheduleText").value = entry ? entry.title : "";
    $("pEventDate").value = date;
    for (const id of [
      "pEventDateLabel",
      "pEventDate",
      "pEventEndLabel",
      "pEventEnd",
    ])
      $(id).hidden = fromHome;
    $("pEventSpecialLabel").hidden = fromHome;
    $("pEventSpecial").checked = entry ? !!entry.special : !fromHome;
    $("pEventDate").required = !fromHome;
    $("pEventEnd").required = !fromHome;
    $("pScheduleTime").value = entry ? entry.start : "";
    $("pEventEnd").value = entry ? entry.end || suggestEnd(entry.start) : "";
    $("pEventError").textContent = "";
    $("pScheduleDialog").showModal();
  }
  function suggestEnd(start) {
    const [h, m] = String(start || "")
      .split(":")
      .map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return "";
    const minutes = Math.min(1439, h * 60 + m + 60);
    return (
      String(Math.floor(minutes / 60)).padStart(2, "0") +
      ":" +
      String(minutes % 60).padStart(2, "0")
    );
  }
  $("pPrevMonth").addEventListener("click", () => changeMonth(-1));
  $("pNextMonth").addEventListener("click", () => changeMonth(1));
  function changeMonth(delta) {
    calendarMonth = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth() + delta,
      1,
      12,
    );
    selectedDate = dateKey(calendarMonth);
    rememberDate();
    renderCalendar();
    PlannerMotion.changeView($("pCalendarGrid"));
  }
  $("pCalendarToday").addEventListener("click", () => {
    const d = new Date();
    calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1, 12);
    selectedDate = dateKey(d);
    rememberDate();
    renderCalendar();
  });
  $("pAddEvent").addEventListener("click", () => openEvent(selectedDate));
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  $("pMonths").replaceChildren(...months.map((m) => el("span", "", m)));
  let lastDay = dateKey();
  function clock() {
    const now = new Date(),
      hour = now.getHours();
    const greeting =
      hour < 12
        ? "Good morning"
        : hour < 18
          ? "Good afternoon"
          : "Good evening";
    $("pGreeting").textContent =
      greeting + (data.name ? ", " + displayName(data.name) : "");
    $("pClock").textContent = now.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    $("pClock").dateTime = now.toISOString();
    $("pDate").textContent = now.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const year = now.getFullYear(),
      start = Date.UTC(year, 0, 1);
    const day =
      Math.floor(
        (Date.UTC(year, now.getMonth(), now.getDate()) - start) / 86400000,
      ) + 1;
    const total = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
    $("pDayLabel").textContent = `Day ${day} of ${total} · ${year}`;
    $("pTrackDot").style.left = (100 * (day - 1)) / (total - 1) + "%";
    if (dateKey() !== lastDay) {
      lastDay = dateKey();
      if (page === "Home") renderHome();
    }
  }
  function renderMetrics() {
    const d = today();
    stepUI.draw();
    const waterHeight6 = Math.min(108, (d.water / 6) * 108);
    $("pWaterFill").setAttribute("y", 123 - waterHeight6);
    $("pWaterFill").setAttribute("height", waterHeight6);
    $("pWaterBubbles").setAttribute("opacity", d.water >= 2 ? ".8" : "0");
    $("pWaterLabel").textContent = d.water + " of 6 cups";
    $("pWaterProgress").value = Math.min(6, d.water);
    $("pWaterProgress").setAttribute("aria-valuetext", d.water + " of 6 cups");
    $("pWaterPercent").textContent =
      Math.round((d.water / 6) * 100) + "% of goal";
    const level =
      d.water >= 16 ? "danger" : d.water >= 10 ? "warning" : "normal";
    const waterMessage =
      d.waterMessage || PlannerMetrics.waterMessage(d.water, "", () => 0);
    $("pWaterMessage").textContent =
      (level === "warning"
        ? "⚠️ This is a lot for you" + "\n"
        : level === "danger"
          ? "🚨 High water intake" + "\n"
          : "") + waterMessage;
    $("pWaterMessage").dataset.level = level;
    $("pWaterProgress").dataset.level = level;
    for (const [id, value] of [
      ["pStepsInput", d.steps],
      ["pWaterInput", d.water],
    ]) {
      if (document.activeElement !== $(id)) $(id).value = value;
    }
  }
  function activityWhen(date, start, end) {
    const validDate =
      typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
    const day = validDate
      ? parseDate(date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Date not set";
    const time = PlannerTodo.timeRange(start, end) || "Time not set";
    return day + " · " + time;
  }
  function renderSchedule() {
    const list = $("pScheduleList"),
      date = dateKey();
    const entries = [
      ...data.events
        .filter((e) => !e.missedAt && e.date === date)
        .map((e) => ({
          title: e.title,
          date: e.date,
          start: e.start,
          end: e.end,
          id: e.id,
          event: e,
        })),
      ...state.daily.todos
        .filter((t) => t.dueDate === date && t.startTime && t.endTime)
        .map((t) => ({
          title: t.text,
          date: t.dueDate,
          start: t.startTime,
          end: t.endTime,
          task: t,
          id: t.id,
        })),
    ].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    list.replaceChildren();
    if (!entries.length) {
      const empty = el("div", "p-schedule-empty");
      empty.append(
        el("span", "p-empty-icon", "▦"),
        el("p", "", "Nothing scheduled today yet."),
      );
      const add = el("button", "p-button", "Add a plan");
      add.onclick = () => $("pAddSchedule").click();
      empty.append(add);
      list.append(empty);
      const tomorrow = PlannerSteps.daysBack(date, -1);
      const upcoming = [
        ...data.events
          .filter((e) => e.date === tomorrow && !e.missedAt)
          .map((e) => ({ title: e.title, start: e.start })),
        ...state.daily.todos
          .filter((t) => t.dueDate === tomorrow && !t.completed)
          .map((t) => ({ title: t.text, start: t.startTime || "" })),
      ]
        .sort((a, b) => String(a.start).localeCompare(String(b.start)))
        .slice(0, 3);
      if (upcoming.length) {
        const preview = el("div", "p-tomorrow-preview");
        preview.append(el("strong", "", "Tomorrow preview"));
        for (const item of upcoming)
          preview.append(
            el("p", "", (item.start ? item.start + " · " : "") + item.title),
          );
        list.append(preview);
      }
    }
    entries.forEach((entry) => {
      const row = el("div", "p-list-row p-home-activity p-home-schedule-row");
      const check = el("input", "p-home-check");
      check.type = "checkbox";
      check.checked = !!(entry.task
        ? entry.task.completed
        : entry.event?.completed);
      check.setAttribute("aria-label", "Complete " + entry.title);
      row.classList.toggle("p-home-done", check.checked);
      check.addEventListener("change", () => {
        if (entry.task) {
          PlannerTodo.setDailyTaskDone(entry.task, check.checked);
        } else if (entry.event) {
          entry.event.completed = check.checked;
          save();
        }
        row.classList.toggle("p-home-done", check.checked);
        renderTopTodos();
      });
      const text = el("span", "p-row-text", entry.title);
      const remove = action("×", "p-remove", () => {
        if (entry.task) PlannerTodo.removeTask(entry.task);
        else {
          data.events = data.events.filter((x) => x.id !== entry.id);
          save();
        }
        renderSchedule();
        renderTopTodos();
      });
      remove.title = "Remove";
      remove.setAttribute("aria-label", "Remove " + entry.title);
      row.append(
        check,
        text,
        el(
          "span",
          "p-activity-when",
          activityWhen(entry.date, entry.start, entry.end),
        ),
        remove,
      );
      list.append(row);
    });
  }
  function renderTopTodos() {
    const list = $("pTodoList");
    list.replaceChildren();
    const daily = state.daily.todos
      .filter((t) => !t.completed && !t.missedAt)
      .map((t) => ({
        source: "Daily",
        task: t,
        text: t.text,
        date: t.dueDate || "",
        start: t.startTime,
        end: t.endTime,
      }));
    const planned = PlannerTodo.homePlanned();
    const tasks = [...daily, ...planned].sort((a, b) => {
      const x = a.date || (a.month || "9999-12") + "-01",
        y = b.date || (b.month || "9999-12") + "-01";
      return (
        x.localeCompare(y) ||
        String(a.start || a.time || "").localeCompare(
          String(b.start || b.time || ""),
        )
      );
    });
    if (!tasks.length)
      list.append(
        el("p", "p-empty", "No open to-dos. Open your planner to add one."),
      );
    tasks.forEach((item) => {
      const row = el("label", "p-list-row p-home-activity p-home-todo-row"),
        check = el("input", "p-home-check");
      check.type = "checkbox";
      check.addEventListener("change", () => {
        if (item.source === "Daily")
          PlannerTodo.setDailyTaskDone(item.task, check.checked);
        else PlannerTodo.setPlannedDone(item, check.checked);
        renderTopTodos();
        renderSchedule();
      });
      let when;
      if (item.source === "Daily")
        when = activityWhen(item.date, item.start, item.end);
      else {
        when = item.date
          ? parseDate(item.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : parseDate(item.month + "-01").toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            });
        if (item.time) when += " · " + PlannerTodo.timeLabel(item.time);
      }
      row.append(
        check,
        el("span", "p-row-text", item.text),
        el("span", "p-activity-when", when),
      );
      list.append(row);
    });
  }
  function renderHome() {
    clock();
    renderMetrics();
    renderSchedule();
    renderTopTodos();
  }
  $("pOpenTodo").addEventListener("click", () => showPage("To-do"));
  document.addEventListener("planner:open-achievements", () => {
    showPage("To-do");
    PlannerTodo.openAchievements();
  });
  $("pMobileMenu").addEventListener("click", () => {
    const open = $("pApp").classList.toggle("p-menu-open");
    $("pMobileMenu").setAttribute("aria-expanded", String(open));
    $("pMobileMenu").setAttribute(
      "aria-label",
      open ? "Close menu" : "Open menu",
    );
  });
  $("pCollapse").addEventListener("click", () => {
    data.collapsed = !data.collapsed;
    $("pApp").classList.toggle("is-collapsed", data.collapsed);
    $("pCollapse").textContent = data.collapsed ? "›" : "‹";
    $("pCollapse").setAttribute("aria-expanded", String(!data.collapsed));
    $("pCollapse").setAttribute(
      "aria-label",
      data.collapsed ? "Expand sidebar" : "Collapse sidebar",
    );
    save();
  });
  let fireFrame = 0,
    fireTimer = 0;
  function fireworks(message, small = false) {
    const overlay = $("pFireworks"),
      canvas = overlay.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    cancelAnimationFrame(fireFrame);
    clearTimeout(fireTimer);
    overlay.dataset.small = String(small);
    overlay.querySelector(".p-fireworks-label").textContent = message;
    overlay.hidden = false;
    const close = () => {
      overlay.hidden = true;
      cancelAnimationFrame(fireFrame);
    };
    fireTimer = setTimeout(close, small ? 1400 : 3600);
    if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const w = innerWidth,
      h = innerHeight,
      scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    if (small) {
      const pieces = Array.from({ length: 55 }, () => ({
        x: w * (0.38 + Math.random() * 0.24),
        y: h * 0.18,
        vx: (Math.random() - 0.5) * 5,
        vy: -2 - Math.random() * 4,
        color: ["#ffcc66", "#f477a4", "#6dd7e7", "#ad91ff", "#8de6a2"][
          Math.floor(Math.random() * 5)
        ],
      }));
      const started = performance.now();
      let last = started;
      const draw = (now) => {
        const dt = Math.min(2, (now - last) / 16.67 || 1);
        last = now;
        ctx.clearRect(0, 0, w, h);
        ctx.globalAlpha = Math.max(0, 1 - (now - started) / 1400);
        for (const p of pieces) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 0.11 * dt;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, 5, 8);
        }
        ctx.globalAlpha = 1;
        fireFrame = requestAnimationFrame(draw);
      };
      fireFrame = requestAnimationFrame(draw);
      return;
    }

    const colors = ["#ffcc66", "#f477a4", "#6dd7e7", "#ad91ff", "#8de6a2"];
    const particles = [];
    for (let burst = 0; burst < (small ? 2 : 7); burst++) {
      const x = w * (0.15 + Math.random() * 0.7),
        y = h * (0.14 + Math.random() * 0.45);
      for (let i = 0; i < (small ? 24 : 48); i++) {
        const a = (i * Math.PI * 2) / (small ? 24 : 48),
          speed = 1.5 + Math.random() * 3.5;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: colors[burst % colors.length],
          delay: burst * 220,
        });
      }
    }
    const start = performance.now();
    let last = start;
    function draw(now) {
      const dt = Math.min(2, (now - last) / 16.67 || 1);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        const age = now - start - p.delay;
        if (age < 0 || age > 1900) continue;
        const x = p.x,
          y = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.035 * dt;
        p.vx *= Math.pow(0.992, dt);
        ctx.globalAlpha = Math.max(0, 1 - age / 1900);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      fireFrame = requestAnimationFrame(draw);
    }
    fireFrame = requestAnimationFrame(draw);
  }
  const stepUI = PlannerStepsUI.create({
    getData: () => data,
    today,
    dateKey,
    parseDate,
    save,
    el,
    toast,
    render: () => renderMetrics(),
    celebrate: fireworks,
  });
  let waterMemeAudio = null;
  function stopWaterMeme() {
    if (!waterMemeAudio) return;
    waterMemeAudio.pause();
    try {
      waterMemeAudio.currentTime = 0;
    } catch {}
    waterMemeAudio = null;
  }
  function playWaterMeme(n) {
    if (n < 16) return;
    stopWaterMeme();
    try {
      if (
        localStorage.getItem("planner_priority_sound_v1") === "off" ||
        localStorage.getItem("personal_planner_2027_chime_v1") === "off"
      )
        return;
      const names = [
        "dexter-meme.mp3",
        "the-undertaker.mp3",
        "faaah.mp3",
        "jehovah.mp3",
      ];
      const index = (n - 16) % 4;
      const audio = new Audio("planner-assets/" + names[index]);
      waterMemeAudio = audio;
      audio.volume = 0.8;
      audio.play().catch(() => {
        if (waterMemeAudio === audio) toast("Water sound could not be played.");
      });
    } catch {
      toast("Water sound could not be played.");
    }
  }
  function updateMetric(field, value, source = "manual") {
    if (field === "steps") {
      stepUI.set(value, source);
      return;
    }
    const d = today(),
      before = d.water;
    if (value === before) return;
    d.water = value;
    const previous = d.waterMessage || d.lastWaterAdvice;
    d.waterMessage = PlannerMetrics.waterMessage(value, previous);
    if (value >= 10 && value <= 15) d.lastWaterAdvice = d.waterMessage;
    if (value > before && source === "manual") playWaterMeme(value);
    save();
    renderMetrics();
  }
  $("pWaterMinus").onclick = () =>
    updateMetric("water", Math.max(0, today().water - 1));
  $("pWaterPlus").onclick = () => updateMetric("water", today().water + 1);
  $("pWaterReset").onclick = () => updateMetric("water", 0);
  $("pWaterInput").addEventListener("change", () => {
    const n = $("pWaterInput").valueAsNumber;
    if (Number.isSafeInteger(n) && n >= 0) updateMetric("water", n);
    else $("pWaterInput").value = today().water;
  });
  let motionListening = false,
    motionReady = false,
    motionTimeout = 0,
    baseline = null,
    armed = false,
    lastMotionStep = 0;
  function motionStatus(text) {
    $("pMotionStatus").textContent = text;
  }
  function resetDetector() {
    baseline = null;
    armed = false;
    lastMotionStep = 0;
  }
  function stopMotion(
    message = "Motion counting is off. You can enter steps manually.",
    remember = true,
  ) {
    window.removeEventListener("devicemotion", onMotion);
    clearTimeout(motionTimeout);
    motionListening = false;
    motionReady = false;
    resetDetector();
    if (remember) {
      data.motionWanted = false;
      save();
    }
    $("pMotionButton").textContent = "Enable motion counting";
    motionStatus(message);
  }
  function onMotion(event) {
    if (document.hidden) return;
    const valid = (a) => a && [a.x, a.y, a.z].every(Number.isFinite);
    const a = valid(event.accelerationIncludingGravity)
      ? event.accelerationIncludingGravity
      : event.acceleration;
    if (!valid(a)) return;
    if (!motionReady) {
      motionReady = true;
      clearTimeout(motionTimeout);
      data.motionWanted = true;
      save();
      $("pMotionButton").textContent = "Stop motion counting";
      motionStatus(
        "Counting estimated steps while this page is visible. Manual entry remains available.",
      );
    }
    const magnitude = Math.hypot(a.x, a.y, a.z),
      time = performance.now();
    if (baseline === null) {
      baseline = magnitude;
      armed = true;
      return;
    }
    baseline = baseline * 0.9 + magnitude * 0.1;
    const peak = magnitude - baseline;
    if (peak < 0.35) armed = true;
    if (armed && peak > 1.15 && time - lastMotionStep >= 300) {
      armed = false;
      lastMotionStep = time;
      if (document.activeElement === $("pStepsInput")) return;
      updateMetric("steps", today().steps + 1, "motion");
    }
  }
  async function startMotion(userGesture) {
    if (typeof window.DeviceMotionEvent === "undefined") {
      stopMotion(
        "Motion counting is unavailable in this browser. Enter steps manually.",
        false,
      );
      return;
    }
    const request = window.DeviceMotionEvent.requestPermission;
    if (typeof request === "function") {
      if (!userGesture) {
        motionStatus(
          "Tap Enable motion counting to grant sensor access again. Manual entry is available.",
        );
        return;
      }
      try {
        if ((await request.call(window.DeviceMotionEvent)) !== "granted") {
          stopMotion("Motion permission was denied. Enter steps manually.");
          return;
        }
      } catch {
        stopMotion("Motion permission is unavailable. Enter steps manually.");
        return;
      }
    }
    motionListening = true;
    motionReady = false;
    resetDetector();
    $("pMotionButton").textContent = "Stop motion counting";
    motionStatus("Checking for a motion sensor…");
    window.addEventListener("devicemotion", onMotion);
    motionTimeout = setTimeout(() => {
      if (!motionReady)
        stopMotion("No motion sensor is available here. Enter steps manually.");
    }, 3500);
  }
  $("pMotionButton").addEventListener("click", () => {
    if (motionListening) stopMotion();
    else startMotion(true);
  });
  document.addEventListener("visibilitychange", resetDetector);
  $("pAddSchedule").addEventListener("click", () =>
    openEvent(dateKey(), null, true),
  );
  $("pScheduleCancel").addEventListener("click", () =>
    $("pScheduleDialog").close(),
  );
  $("pScheduleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = $("pScheduleText").value.trim(),
      date = $("pEventDate").value,
      start = $("pScheduleTime").value,
      end = $("pEventEnd").value;
    if (!title || !date || !start || (!eventFromHome && !end)) return;
    if (!eventFromHome && !PlannerTodo.validTimeRange(start, end)) {
      $("pEventError").textContent =
        "Enter valid, different start and end times.";
      return;
    }
    const special = !eventFromHome && $("pEventSpecial").checked;
    if (editEventId !== null) {
      const entry = data.events.find((x) => x.id === editEventId);
      if (entry) Object.assign(entry, { title, date, start, end, special });
    } else
      data.events.push({
        id: newId(),
        title,
        date,
        start,
        end: eventFromHome ? "" : end,
        special,
      });
    save();
    $("pScheduleDialog").close();
    if (page === "Calendar") {
      selectedDate = date;
      const d = parseDate(date);
      calendarMonth = new Date(d.getFullYear(), d.getMonth(), 1, 12);
      rememberDate();
      renderCalendar();
    } else renderSchedule();
  });
  $("pSettingsName").addEventListener("input", () => {
    settingsRaw = $("pSettingsName").value;
  });
  $("pNameForm").addEventListener("submit", (e) => {
    e.preventDefault();
    data.name = settingsRaw.trim();
    $("pSettingsName").value = displayName(data.name);
    save();
    toast("Name saved.");
  });
  $("pRestart").addEventListener("click", () => {
    data.complete = false;
    save();
    showSetup();
  });
  $("pReset").addEventListener("click", () => {
    if (
      !confirm(
        "Reset the planner? This deletes your saved planner entries in this browser.",
      )
    )
      return;
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY);
    location.reload();
  });
  $("pDownload").addEventListener("click", () => {
    const backup = {
      format: "personal-planner-2027",
      home: data,
      planner: state,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
    );
    const a = el("a");
    a.href = url;
    a.download = "planner-backup-" + dateKey() + ".json";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  $("pRestore").addEventListener("click", () => $("pRestoreFile").click());
  $("pRestoreFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const b = JSON.parse(await file.text());
      if (
        b.format !== "personal-planner-2027" ||
        !b.home ||
        typeof b.home !== "object" ||
        !b.planner ||
        !["daily", "weekly", "monthly", "yearly"].every(
          (k) => b.planner[k] && Array.isArray(b.planner[k].todos),
        )
      )
        throw Error();
      if (
        !confirm(
          "Restore this backup? It replaces the current planner entries.",
        )
      )
        return;
      localStorage.setItem(LEGACY, JSON.stringify(b.planner));
      localStorage.setItem(KEY, JSON.stringify(b.home));
      location.reload();
    } catch {
      toast("This backup could not be restored.");
    } finally {
      e.target.value = "";
    }
  });
  document.body.classList.add("p-body");
  document.body.dataset.theme = data.theme;
  if (data.complete) showApp("Home");
  else showSetup();
  scanMissed();
  document.addEventListener("planner:saved", () => {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanMissed, 150);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) scanMissed();
  });
  setInterval(() => {
    if (lastScanDay !== dateKey()) scanMissed();
  }, 1000);
  motionStatus(
    "Automatic counting needs a supported motion sensor. Manual entry always works.",
  );
  if (data.motionWanted) startMotion(false);
  clock();
  setInterval(clock, 1000);
})();
