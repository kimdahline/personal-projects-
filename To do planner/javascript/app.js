/* ========================================
   STORAGE KEY
======================================== */

const STORAGE_KEY = "lavender_planner_data_v2";

/* ========================================
   TIME SLOTS
======================================== */

const TIME_SLOTS = {
  daily: [
    "7:00 AM",
    "8:00 AM",
    "9:00 AM",
    "10:00 AM",
    "11:00 AM",
    "12:00 PM",
    "1:00 PM",
    "2:00 PM",
    "3:00 PM",
    "4:00 PM",
    "5:00 PM",
    "6:00 PM",
    "7:00 PM",
    "8:00 PM",
    "9:00 PM"
  ],

  weekly: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
  ],

  monthly: [
    "Week 1",
    "Week 2",
    "Week 3",
    "Week 4",
    "End-of-Month Review"
  ],

  yearly: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ]
};

/* ========================================
   VIEW TITLES
======================================== */

const VIEW_TITLES = {
  daily: "Daily To-Do List",
  weekly: "Weekly Planner",
  monthly: "Monthly Planner",
  yearly: "Yearly Goals",
  notes: "Notes & Vault"
};

const HEADINGS = {
  daily: "Schedule",
  weekly: "Weekly Days",
  monthly: "Monthly Breakdown",
  yearly: "Yearly Months"
};

/* ========================================
   APP VARIABLES
======================================== */

const byId = (id) => document.getElementById(id);

let currentView = "daily";

let hideCompleted = false;
let hideNotes = false;
let hideVault = false;

const selectedTasks = new Set();

/* ========================================
   UNIQUE ID GENERATOR
======================================== */

function newId() {
  return Date.now() + "-" +
    Math.random().toString(36).slice(2);
}

/* ========================================
   DEFAULT PLANNER DATA
======================================== */

function createPlanner() {
  return {
    schedule: {},
    scheduleDone: {},

    priorities: ["", "", ""],

    priorityDone: [
      false,
      false,
      false
    ],

    todos: [],
    quickNotes: []
  };
}

function createDefaultState() {
  return {
    daily: createPlanner(),
    weekly: createPlanner(),
    monthly: createPlanner(),
    yearly: createPlanner(),

    vaultNotes: [],
    todoPlanning: null,

    planHistory: []
  };
}

/* ========================================
   LOAD SAVED DATA

   Keeps compatibility with previous
   versions of the planner.
======================================== */

function loadState() {
  const defaults = createDefaultState();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return defaults;
    }

    const saved = JSON.parse(raw);

    if (!saved || typeof saved !== "object") {
      return defaults;
    }

    for (const view of Object.keys(TIME_SLOTS)) {
      const old = saved[view];

      if (!old || typeof old !== "object") {
        continue;
      }

      const base = defaults[view];

      /* Load schedules */

      base.schedule =
        old.schedule && typeof old.schedule === "object"
          ? old.schedule
          : {};

      base.scheduleDone =
        old.scheduleDone &&
        typeof old.scheduleDone === "object"
          ? old.scheduleDone
          : {};

      /* Load priorities */

      base.priorities = [0, 1, 2].map((index) => {
        const value = old.priorities?.[index];

        return typeof value === "string"
          ? value
          : "";
      });

      base.priorityDone = [0, 1, 2].map((index) => {
        return Boolean(old.priorityDone?.[index]) &&
          Boolean(base.priorities[index].trim());
      });

      /* Load tasks */

      base.todos = Array.isArray(old.todos)
        ? old.todos
            .filter((task) => task && typeof task === "object")
            .map((task) => ({
              ...task,

              id: task.id ?? newId(),

              text: String(task.text || ""),

              completed: Boolean(task.completed),

              completedAt: task.completedAt || null
            }))
        : [];

      /* Load quick notes */

      base.quickNotes = Array.isArray(old.quickNotes)
        ? old.quickNotes
            .filter((note) => note !== null)
            .map((note) => {

              /* Convert older text-only notes */

              if (typeof note === "string") {
                return {
                  id: newId(),

                  text: note,

                  completed: false,

                  completedAt: null
                };
              }

              return {
                ...note,

                id: note.id ?? newId(),

                text: String(note.text || ""),

                completed: Boolean(note.completed)
              };

            })
        : [];
    }

    /* Load Notes Vault */

    defaults.vaultNotes = Array.isArray(saved.vaultNotes)
      ? saved.vaultNotes
          .filter((note) => note && typeof note === "object")
          .map((note) => ({
            ...note,

            id: note.id ?? newId(),

            title: String(note.title || "Untitled Note"),

            content: String(note.content || ""),

            completed: Boolean(note.completed)
          }))
      : [];

    /* Load task history */

    defaults.planHistory = Array.isArray(saved.planHistory)
      ? saved.planHistory
      : [];

    defaults.todoPlanning = saved.todoPlanning && typeof saved.todoPlanning === "object"
      ? saved.todoPlanning : null;

    return defaults;

  } catch {
    return defaults;
  }
}

const state = loadState();

/* ========================================
   SAVE DATA
======================================== */

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );

    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });

    byId("storageStatus").textContent =
      "Saved locally • " + time;
    document.dispatchEvent(new Event('planner:saved'));

  } catch {
    byId("storageStatus").textContent =
      "Unable to save. Check browser storage settings.";
  }
}

/* ========================================
   DATE AND WEEK DISPLAY
======================================== */

function getWeekOfMonth(date) {
  const firstDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    1
  );

  /* Monday is the first day of the week */

  const offset = (firstDay.getDay() + 6) % 7;

  return Math.floor(
    (date.getDate() - 1 + offset) / 7
  ) + 1;
}

function updateDateLabel() {
  const now = new Date();

  const fullDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  });

  const month = now.toLocaleDateString("en-US", {
    month: "long"
  });

  let label = fullDate;

  if (currentView === "weekly") {
    label =
      "Week " + getWeekOfMonth(now) +
      " of " + month +
      " " + now.getFullYear();
  }

  if (currentView === "monthly") {
    label = month + " " + now.getFullYear();
  }

  byId("currentDateLabel").textContent = label;
}

function completionTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function noteDate() {
  return new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

/* ========================================
   PROFESSIONAL LIVE LOCAL CLOCK

   Uses the user's device time zone.

   Updates automatically every second.

   Supports local time preferences and
   daylight saving time.
======================================== */

function initializeLiveClock() {
  const timeElement = byId("liveClockTime");

  const dateElement = byId("liveClockDate");

  const zoneElement = byId("liveClockZone");

  if (!timeElement || !dateElement || !zoneElement) {
    return;
  }

  let currentZone = "";

  let timeFormatter;
  let dateFormatter;
  let zoneFormatter;

  /* ======================================
     PREPARE LOCAL TIME FORMATTERS
  ====================================== */

  function updateFormatters() {
    const detectedZone =
      Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (
      detectedZone === currentZone &&
      timeFormatter
    ) {
      return;
    }

    currentZone = detectedZone;

    const locale = navigator.language || "en-US";

    timeFormatter = new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    dateFormatter = new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

    zoneFormatter = new Intl.DateTimeFormat("en-US", {
      timeZoneName: "short"
    });
  }

  /* ======================================
     UPDATE LIVE CLOCK
  ====================================== */

  function updateLiveClock() {
    const now = new Date();

    updateFormatters();

    /* Display local time */

    timeElement.textContent =
      timeFormatter.format(now);

    timeElement.dateTime =
      now.toISOString();

    /* Display local date */

    dateElement.textContent =
      dateFormatter.format(now);

    /* Get current time zone abbreviation */

    const zonePart = zoneFormatter
      .formatToParts(now)
      .find((part) => part.type === "timeZoneName");

    /* Format time zone name */

    const readableZone = (currentZone || "Local time")
      .replace(/_/g, " ")
      .replace(/\//g, " / ");

    const zoneSuffix = zonePart
      ? " • " + zonePart.value
      : "";

    zoneElement.textContent =
      "🌍 " + readableZone + zoneSuffix;
  }

  /* Show clock immediately */

  updateLiveClock();

  /* Update every second */

  setInterval(updateLiveClock, 1000);

  /* Refresh when user returns to tab */

  document.addEventListener(
    "visibilitychange",
    () => {

      if (!document.hidden) {
        updateLiveClock();
        updateDateLabel();
      }

    }
  );
}

/* ========================================
   UI HELPERS
======================================== */

function makeCheck(label, checked) {
  const check = document.createElement("input");

  check.type = "checkbox";

  check.className = "completion-check";

  check.checked = Boolean(checked);

  check.setAttribute("aria-label", label);

  return check;
}

function makeButton(text, className, action) {
  const button = document.createElement("button");

  button.type = "button";

  button.textContent = text;

  button.className = className;

  button.addEventListener("click", action);

  return button;
}

function emptyMessage(text) {
  const item = document.createElement("li");

  item.className = "empty-hint";

  item.textContent = text;

  return item;
}

/* ========================================
   PRIORITY COUNTER
======================================== */

function updatePriorityCounter() {
  const data = state[currentView];

  const total = data.priorities.filter(
    (text) => text.trim()
  ).length;

  const completed = data.priorities.filter(
    (text, index) =>
      text.trim() && data.priorityDone[index]
  ).length;

  byId("priorityCounter").textContent =
    completed + "/" + total + " done";
}

/* ========================================
   INLINE EDITOR

   Used for priorities and notes.
======================================== */

function openEditor(
  container,
  fields,
  onSave,
  onCancel
) {
  container.replaceChildren();

  const form = document.createElement("form");

  form.className = "edit-form";

  const inputs = [];

  for (const field of fields) {
    const input = document.createElement(
      field.multiline ? "textarea" : "input"
    );

    if (field.multiline) {
      input.rows = 4;
    } else {
      input.type = "text";
    }

    input.value = field.value || "";

    input.required = true;

    input.placeholder = field.label;

    input.setAttribute(
      "aria-label",
      field.label
    );

    inputs.push(input);

    form.append(input);
  }

  const actions = document.createElement("div");

  actions.className = "edit-actions";

  const save = document.createElement("button");

  save.type = "submit";

  save.className = "btn-primary";

  save.textContent = "Save Changes";

  const cancel = makeButton(
    "Cancel",
    "btn-small",
    onCancel
  );

  actions.append(save, cancel);

  form.append(actions);

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const values = inputs.map(
      (input) => input.value.trim()
    );

    if (values.some((value) => !value)) {
      return;
    }

    onSave(values);
  });

  container.append(form);

  inputs[0].focus();
}

/* ========================================
   SCHEDULE
======================================== */

function renderSchedule(data) {
  const list = byId("scheduleList");

  list.replaceChildren();

  byId("scheduleHeading").textContent =
    HEADINGS[currentView];

  for (const slot of TIME_SLOTS[currentView]) {

    const row = document.createElement("div");

    row.className = "schedule-row";

    /* Time, day, week or month label */

    const time = document.createElement("div");

    time.className = "schedule-time";

    time.textContent = slot;

    /* Editable schedule input */

    const input = document.createElement("input");

    input.type = "text";

    input.className = "schedule-input";

    input.placeholder = "Add plan...";

    input.value = data.schedule[slot] || "";

    input.setAttribute(
      "aria-label",
      "Plan for " + slot
    );

    /* Completion checkbox */

    const check = makeCheck(
      "Complete plan for " + slot,

      data.scheduleDone[slot] &&
      input.value.trim()
    );

    check.disabled = !input.value.trim();

    row.classList.toggle(
      "is-done",
      check.checked
    );

    /* Save schedule text */

    input.addEventListener("input", () => {

      data.schedule[slot] = input.value;

      check.disabled = !input.value.trim();

      if (check.disabled) {
        check.checked = false;

        data.scheduleDone[slot] = false;

        row.classList.remove("is-done");
      }

      saveState();
    });

    /* Complete schedule task */

    check.addEventListener("change", () => {

      data.scheduleDone[slot] = check.checked;

      row.classList.toggle(
        "is-done",
        check.checked
      );

      saveState();
    });

    row.append(time, input, check);

    list.append(row);
  }
}

/* ========================================
   TOP 3 PRIORITIES

   Add, edit, delete and complete.
======================================== */

function renderPriorities() {
  const list = byId("priorityList");

  const data = state[currentView];

  list.replaceChildren();

  updatePriorityCounter();

  for (let index = 0; index < 3; index++) {

    const row = document.createElement("div");

    row.className = "priority-item";

    /* Priority number */

    const number = document.createElement("span");

    number.className = "priority-num";

    number.textContent = index + 1;

    const value = data.priorities[index];

    /* ====================================
       EMPTY PRIORITY SLOT
    ==================================== */

    if (!value.trim()) {

      const input = document.createElement("input");

      input.type = "text";

      input.className = "priority-input";

      input.placeholder =
        "Enter your #" + (index + 1) + " priority...";

      input.setAttribute(
        "aria-label",
        "Priority " + (index + 1)
      );

      const check = makeCheck(
        "Complete priority " + (index + 1),
        false
      );

      check.disabled = true;

      /* Save text while typing */

      input.addEventListener("input", () => {

        data.priorities[index] = input.value;

        check.disabled = !input.value.trim();

        saveState();

        updatePriorityCounter();
      });

      /* Show edit and delete controls */

      input.addEventListener("change", () => {

        data.priorities[index] = input.value.trim();

        saveState();

        renderPriorities();
      });

      /* Complete newly added priority */

      check.addEventListener("change", () => {

        data.priorityDone[index] = check.checked;

        saveState();

        renderPriorities();
      });

      row.append(number, input, check);

      list.append(row);

      continue;
    }

    /* ====================================
       EXISTING PRIORITY
    ==================================== */

    row.classList.toggle(
      "is-done",
      Boolean(data.priorityDone[index])
    );

    const text = document.createElement("span");

    text.className = "priority-text";

    text.textContent = value;

    const check = makeCheck(
      "Complete priority " + (index + 1),
      data.priorityDone[index]
    );

    /* Complete priority */

    check.addEventListener("change", () => {

      data.priorityDone[index] = check.checked;

      row.classList.toggle(
        "is-done",
        check.checked
      );

      saveState();

      updatePriorityCounter();
    });

    const actions = document.createElement("div");

    actions.className = "priority-actions";

    /* ====================================
       EDIT PRIORITY
    ==================================== */

    const edit = makeButton(
      "Edit",
      "btn-small",

      () => {

        row.classList.remove("is-done");

        openEditor(
          row,

          [
            {
              label: "Edit priority",

              value: data.priorities[index]
            }
          ],

          ([newText]) => {

            data.priorities[index] = newText;

            /* Keep completion status */

            saveState();

            renderPriorities();
          },

          renderPriorities
        );

      }
    );

    /* ====================================
       DELETE PRIORITY
    ==================================== */

    const remove = makeButton(
      "Delete",
      "btn-small btn-delete",

      () => {

        const confirmed = confirm(
          "Delete this priority?\n\n" +
          data.priorities[index]
        );

        if (!confirmed) {
          return;
        }

        data.priorities[index] = "";

        data.priorityDone[index] = false;

        saveState();

        renderPriorities();
      }
    );

    actions.append(edit, remove);

    row.append(
      number,
      check,
      text,
      actions
    );

    list.append(row);
  }
}

/* ========================================
   TO-DO HISTORY
======================================== */

function updateHistory(task) {
  const history = state.planHistory.find(
    (item) => item.id === task.id
  );

  if (history) {

    history.completed = task.completed;

    history.completedAt = task.completedAt;

    history.text = task.text;
    history.dueDate = task.dueDate || "";
  }
}

/* ========================================
   CLEAR SELECTED BUTTON
======================================== */

function updateClearButton() {
  const count = selectedTasks.size;

  const button = byId("clearSelectedBtn");

  button.disabled = count === 0;

  button.textContent = count
    ? "Clear selected (" + count + ")"
    : "Clear selected";
}

/* ========================================
   TO-DO LIST

   Add tasks, complete tasks, hide/show
   completed tasks and select for clearing.
======================================== */

function renderTodos() {
  const list = byId("todoList");

  const tasks = state[currentView].todos;

  list.replaceChildren();

  /* Task counter */

  const completedCount = tasks.filter(
    (task) => task.completed
  ).length;

  byId("taskCounter").textContent =
    completedCount + "/" + tasks.length + " done";

  /* Hide or show button */

  byId("toggleCompletedBtn").textContent =
    hideCompleted
      ? "Show completed"
      : "Hide completed";

  updateClearButton();

  /* Empty task list */

  if (!tasks.length) {

    list.append(
      emptyMessage("No tasks yet.")
    );

    return;
  }

  /* Filter completed tasks */

  const visible = tasks.filter(
    (task) => !hideCompleted || !task.completed
  );

  if (!visible.length) {

    list.append(
      emptyMessage("Completed tasks are hidden.")
    );

    return;
  }

  /* Display tasks */

  for (const task of visible) {

    const row = document.createElement("li");

    row.className = "list-item";

    row.classList.toggle(
      "is-done",
      Boolean(task.completed)
    );

    const check = makeCheck(
      "Complete " + task.text,
      task.completed
    );

    /* Complete task */

    check.addEventListener("change", () => {

      task.completed = check.checked;

      task.completedAt = check.checked
        ? completionTime()
        : null;

      if (!task.completed) {
        selectedTasks.delete(task.id);
      }

      updateHistory(task);

      saveState();

      renderTodos();
    });

    const text = document.createElement("span");

    text.className = "item-text";

    text.textContent = task.text;

    row.append(check, text);

    const dueButton = makeButton(
      task.dueDate ? "Due " + task.dueDate : "Due date",
      "btn-small",
      () => openTaskDueDate(task)
    );
    row.append(dueButton);

    /* Completion time */

    if (task.completed) {

      if (task.completedAt) {

        const badge = document.createElement("span");

        badge.className = "todo-time-badge";

        badge.textContent =
          "Done " + task.completedAt;

        row.append(badge);
      }

      /* Select completed task for clearing */

      const label = document.createElement("label");

      label.className = "select-label";

      const select = document.createElement("input");

      select.type = "checkbox";

      select.className = "selection-check";

      select.checked = selectedTasks.has(task.id);

      select.setAttribute(
        "aria-label",
        "Select for clearing: " + task.text
      );

      select.addEventListener("change", () => {

        if (select.checked) {

          selectedTasks.add(task.id);

        } else {

          selectedTasks.delete(task.id);

        }

        updateClearButton();
      });

      label.append(
        select,

        document.createTextNode("Select")
      );

      row.append(label);
    }

    list.append(row);
  }
}

/* ========================================
   ADD TO-DO TASK
======================================== */

byId("todoForm").addEventListener(
  "submit",

  (event) => {

    event.preventDefault();

    const text = byId("todoInput").value.trim();

    if (!text || currentView === "notes") {
      return;
    }

    const task = {
      id: newId(),

      text,

      dueDate: byId("todoDueDate").value || "",

      completed: false,

      completedAt: null
    };

    state[currentView].todos.push(task);

    /* Save task history */

    state.planHistory.unshift({
      ...task,

      timeframe: currentView,

      createdAt: new Date().toLocaleString()
    });

    byId("todoInput").value = "";
    byId("todoDueDate").value = "";

    saveState();

    renderTodos();
  }
);

/* ========================================
   HIDE / SHOW COMPLETED TASKS
======================================== */

byId("toggleCompletedBtn").addEventListener(
  "click",

  () => {

    hideCompleted = !hideCompleted;

    selectedTasks.clear();

    renderTodos();
  }
);

/* ========================================
   CLEAR SELECTED COMPLETED TASKS
======================================== */

byId("clearSelectedBtn").addEventListener(
  "click",

  () => {

    if (currentView === "notes") {
      return;
    }

    const data = state[currentView];

    const selected = data.todos.filter(
      (task) =>
        task.completed &&
        selectedTasks.has(task.id)
    );

    if (!selected.length) {
      return;
    }

    const confirmed = confirm(
      "Permanently clear " +
      selected.length +
      " selected completed task(s)?"
    );

    if (!confirmed) {
      return;
    }

    const idsToRemove = new Set(
      selected.map((task) => task.id)
    );

    /* Remove selected completed tasks */

    data.todos = data.todos.filter(
      (task) =>
        !(
          task.completed &&
          idsToRemove.has(task.id)
        )
    );

    /* Remove matching history records */

    state.planHistory = state.planHistory.filter(
      (item) => !idsToRemove.has(item.id)
    );

    selectedTasks.clear();

    saveState();

    renderTodos();
  }
);

/* ========================================
   QUICK NOTES

   Add, edit, complete and delete.
======================================== */

function renderQuickNotes() {
  const list = byId("quickNotesList");

  const notes = state[currentView].quickNotes;

  list.replaceChildren();

  const completedCount = notes.filter(
    (note) => note.completed
  ).length;

  byId("toggleNotesBtn").textContent =
    hideNotes
      ? "Show completed"
      : "Hide completed";

  byId("restartNotesBtn").disabled =
    completedCount === 0;

  /* Empty notes */

  if (!notes.length) {

    list.append(
      emptyMessage("No notes yet.")
    );

    return;
  }

  /* Filter notes */

  const visible = notes.filter(
    (note) => !hideNotes || !note.completed
  );

  if (!visible.length) {

    list.append(
      emptyMessage("Completed notes are hidden.")
    );

    return;
  }

  /* Display notes */

  for (const note of visible) {

    const row = document.createElement("li");

    row.className = "list-item";

    row.classList.toggle(
      "is-done",
      Boolean(note.completed)
    );

    const check = makeCheck(
      "Complete note: " + note.text,
      note.completed
    );

    /* Complete note */

    check.addEventListener("change", () => {

      note.completed = check.checked;

      note.completedAt = check.checked
        ? completionTime()
        : null;

      saveState();

      renderQuickNotes();
    });

    const text = document.createElement("span");

    text.className = "item-text";

    text.textContent = note.text;

    const actions = document.createElement("div");

    actions.className = "item-buttons";

    /* ====================================
       EDIT QUICK NOTE
    ==================================== */

    const edit = makeButton(
      "Edit",
      "btn-small",

      () => {

        row.classList.remove("is-done");

        openEditor(
          row,

          [
            {
              label: "Edit quick note",

              value: note.text
            }
          ],

          ([value]) => {

            note.text = value;

            saveState();

            renderQuickNotes();
          },

          renderQuickNotes
        );

      }
    );

    /* ====================================
       DELETE QUICK NOTE
    ==================================== */

    const remove = makeButton(
      "Delete",
      "btn-small btn-delete",

      () => {

        if (!confirm("Delete this quick note?")) {
          return;
        }

        const data = state[currentView];

        data.quickNotes = data.quickNotes.filter(
          (item) => item.id !== note.id
        );

        saveState();

        renderQuickNotes();
      }
    );

    actions.append(edit, remove);

    row.append(
      check,
      text,
      actions
    );

    list.append(row);
  }
}

/* ========================================
   ADD QUICK NOTE
======================================== */

byId("quickNoteForm").addEventListener(
  "submit",

  (event) => {

    event.preventDefault();

    const text =
      byId("quickNoteInput").value.trim();

    if (!text || currentView === "notes") {
      return;
    }

    const note = {
      id: newId(),

      text,

      completed: false,

      completedAt: null
    };

    state[currentView].quickNotes.push(note);

    /* Save a separate copy to Notes Vault */

    state.vaultNotes.unshift({
      id: newId(),

      title:
        VIEW_TITLES[currentView] + " Note",

      content: text,

      source: VIEW_TITLES[currentView],

      date: noteDate(),

      completed: false
    });

    byId("quickNoteInput").value = "";

    saveState();

    renderQuickNotes();
  }
);

/* ========================================
   HIDE / SHOW NOTES
======================================== */

byId("toggleNotesBtn").addEventListener(
  "click",

  () => {

    hideNotes = !hideNotes;

    renderQuickNotes();
  }
);

/* ========================================
   RESTART COMPLETED NOTES
======================================== */

byId("restartNotesBtn").addEventListener(
  "click",

  () => {

    for (const note of state[currentView].quickNotes) {

      note.completed = false;

      note.completedAt = null;
    }

    saveState();

    renderQuickNotes();
  }
);

/* ========================================
   NOTES VAULT
======================================== */

function renderVault() {
  const grid = byId("vaultNotesGrid");

  grid.replaceChildren();

  const notes = state.vaultNotes;

  const completedCount = notes.filter(
    (note) => note.completed
  ).length;

  byId("toggleVaultBtn").textContent =
    hideVault
      ? "Show completed"
      : "Hide completed";

  byId("restartVaultBtn").disabled =
    completedCount === 0;

  /* Empty vault */

  if (!notes.length) {

    const hint = document.createElement("p");

    hint.className = "empty-hint";

    hint.textContent = "No saved notes yet.";

    grid.append(hint);

    return;
  }

  /* Filter completed notes */

  const visible = notes.filter(
    (note) => !hideVault || !note.completed
  );

  if (!visible.length) {

    const hint = document.createElement("p");

    hint.className = "empty-hint";

    hint.textContent =
      "Completed notes are hidden.";

    grid.append(hint);

    return;
  }

  /* Display saved notes */

  for (const note of visible) {

    const card = document.createElement("article");

    card.className = "vault-note-card";

    card.classList.toggle(
      "is-done",
      Boolean(note.completed)
    );

    /* Note title row */

    const titleRow = document.createElement("div");

    titleRow.className = "list-item";

    const check = makeCheck(
      "Complete " + note.title,
      note.completed
    );

    /* Complete vault note */

    check.addEventListener("change", () => {

      note.completed = check.checked;

      saveState();

      renderVault();
    });

    const title = document.createElement("h3");

    title.className = "vault-title";

    title.textContent = note.title;

    titleRow.append(check, title);

    /* Note content */

    const content = document.createElement("p");

    content.className = "vault-content";

    content.textContent = note.content;

    /* Note information */

    const meta = document.createElement("span");

    meta.className = "vault-note-meta";

    meta.textContent =
      (note.source || "Notes Page") +
      " • " +
      (note.date || "");

    const actions = document.createElement("div");

    actions.className = "item-buttons";

    /* ====================================
       EDIT VAULT NOTE
    ==================================== */

    const edit = makeButton(
      "Edit",
      "btn-small",

      () => {

        card.classList.remove("is-done");

        openEditor(
          card,

          [
            {
              label: "Note title",

              value: note.title
            },

            {
              label: "Note content",

              value: note.content,

              multiline: true
            }
          ],

          ([newTitle, newContent]) => {

            note.title = newTitle;

            note.content = newContent;

            saveState();

            renderVault();
          },

          renderVault
        );

      }
    );

    /* ====================================
       DELETE VAULT NOTE
    ==================================== */

    const remove = makeButton(
      "Delete",
      "btn-small btn-delete",

      () => {

        if (!confirm("Delete this saved note?")) {
          return;
        }

        state.vaultNotes = state.vaultNotes.filter(
          (item) => item.id !== note.id
        );

        saveState();

        renderVault();
      }
    );

    actions.append(edit, remove);

    card.append(
      titleRow,
      content,
      meta,
      actions
    );

    grid.append(card);
  }
}

/* ========================================
   ADD VAULT NOTE
======================================== */

byId("vaultNoteForm").addEventListener(
  "submit",

  (event) => {

    event.preventDefault();

    const title =
      byId("vaultTitle").value.trim();

    const content =
      byId("vaultContent").value.trim();

    if (!title || !content) {
      return;
    }

    state.vaultNotes.unshift({
      id: newId(),

      title,

      content,

      source: "Notes Page",

      date: noteDate(),

      completed: false
    });

    byId("vaultNoteForm").reset();

    saveState();

    renderVault();
  }
);

/* ========================================
   VAULT CONTROLS
======================================== */

byId("toggleVaultBtn").addEventListener(
  "click",

  () => {

    hideVault = !hideVault;

    renderVault();
  }
);

byId("restartVaultBtn").addEventListener(
  "click",

  () => {

    for (const note of state.vaultNotes) {

      note.completed = false;
    }

    saveState();

    renderVault();
  }
);

/* ========================================
   MAIN RENDER
======================================== */

function render() {

  /* Update page title */

  byId("viewTitle").textContent =
    VIEW_TITLES[currentView];

  /* Update current date */

  updateDateLabel();

  const isNotes = currentView === "notes";

  /* Show or hide planner */

  byId("plannerView").classList.toggle(
    "hidden",
    isNotes
  );

  byId("notesPageView").classList.toggle(
    "hidden",
    !isNotes
  );

  /* Update active navigation */

  document.querySelectorAll(".nav-tab").forEach(
    (tab) => {

      const active =
        tab.dataset.view === currentView;

      tab.classList.toggle(
        "active",
        active
      );

      tab.setAttribute(
        "aria-pressed",
        String(active)
      );
    }
  );

  /* Notes Page */

  if (isNotes) {

    renderVault();

    return;
  }

  /* Main planner views */

  const data = state[currentView];

  renderSchedule(data);

  renderPriorities();

  renderTodos();

  renderQuickNotes();
}

/* ========================================
   NAVIGATION
======================================== */

document.querySelectorAll(".nav-tab").forEach(
  (tab) => {

    tab.addEventListener("click", () => {

      currentView = tab.dataset.view;

      selectedTasks.clear();

      render();

    });

  }
);

/* ========================================
   INITIALIZE PLANNER
======================================== */

render();

/* ========================================
   INITIALIZE LIVE CLOCK
======================================== */

initializeLiveClock();

/* ========================================
   AUTOMATIC DATE REFRESH

   Updates the planner date when the
   day, week or month changes.
======================================== */

setInterval(updateDateLabel, 60000);

/* Due dates remain on the original to-do objects shared with Calendar. */
let editingDueTask = null;
function openTaskDueDate(task) {
  editingDueTask=task;
  byId("pDueInput").value=task.dueDate||"";
  byId("pDueDialog").showModal();
}
byId("pDueCancel").addEventListener("click",()=>byId("pDueDialog").close());
byId("pDueForm").addEventListener("submit",event=>{
  event.preventDefault();
  if(!editingDueTask)return;
  editingDueTask.dueDate=byId("pDueInput").value;
  updateHistory(editingDueTask);
  saveState();
  byId("pDueDialog").close();
  editingDueTask=null;
  renderTodos();
});
