// StudyFlow task planner
// This project uses Vanilla JavaScript: no frameworks or external libraries.

const STORAGE_KEY = "studyflow-tasks";

// DOM references keep the code below readable and avoid repeated selections.
const taskDialog = document.querySelector("#task-dialog");
const taskForm = document.querySelector("#task-form");
const taskList = document.querySelector("#task-list");
const deadlineList = document.querySelector("#deadline-list");
const taskSearch = document.querySelector("#task-search");
const taskFilter = document.querySelector("#task-filter");
const taskFormTitle = document.querySelector("#task-form-title");
const editingTaskId = document.querySelector("#editing-task-id");
const themeToggle = document.querySelector(".theme-toggle");
const timerDisplay = document.querySelector("#timer-display");
const timerMode = document.querySelector("#timer-mode");
const timerStart = document.querySelector("#timer-start");
const timerSwitch = document.querySelector("#timer-switch");

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

// JSON.parse restores saved data. The fallback [] is used on a first visit.
let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let isFocusMode = true;
let secondsLeft = FOCUS_SECONDS;
let timerId = null;

/** Save the task array and refresh every task-related part of the page. */
function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  renderTasks();
  renderDeadlines();
  updateProgress();
  updateSubjectCounts();
}

/** Create a small element with text safely, without inserting HTML strings. */
function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

/** Return a readable date such as "Aug 04" from a YYYY-MM-DD form value. */
function formatDate(dateValue) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(`${dateValue}T00:00:00`));
}

/** Get the current search and filter choices, then display matching tasks. */
function renderTasks() {
  const searchTerm = taskSearch.value.trim().toLowerCase();
  const filter = taskFilter.value;

  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = `${task.title} ${task.subject}`.toLowerCase().includes(searchTerm);
    const matchesFilter = filter === "all" ||
      (filter === "completed" && task.completed) ||
      (filter === "pending" && !task.completed);
    return matchesSearch && matchesFilter;
  });

  taskList.replaceChildren();

  if (visibleTasks.length === 0) {
    const message = tasks.length === 0
      ? "Your study plan is clear. Add a task to get started."
      : "No tasks match your search or filter.";
    taskList.append(createElement("p", "empty-state", message));
    return;
  }

  // Spread (...) makes a copy before sorting, so the original task order remains intact.
  [...visibleTasks]
    .sort((first, second) => first.completed - second.completed || first.date.localeCompare(second.date))
    .forEach((task) => taskList.append(createTaskItem(task)));
}

/** Build one task row from a task object. */
function createTaskItem(task) {
  const item = createElement("article", `task-item${task.completed ? " task-completed" : ""}`);

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Mark ${task.title} as completed`);
  checkbox.addEventListener("change", () => toggleTask(task.id));

  const info = createElement("div", "task-info");
  info.append(
    createElement("p", "task-title", task.title),
    createElement("p", "task-meta", `${task.subject} · Due ${formatDate(task.date)}`)
  );

  const priority = createElement("span", `priority priority-${task.priority.toLowerCase()}`, task.priority);
  const actions = createElement("div", "task-actions");
  const editButton = createElement("button", "", "Edit");
  const deleteButton = createElement("button", "", "Delete");
  editButton.type = "button";
  deleteButton.type = "button";
  editButton.setAttribute("aria-label", `Edit ${task.title}`);
  deleteButton.setAttribute("aria-label", `Delete ${task.title}`);
  editButton.addEventListener("click", () => openEditForm(task));
  deleteButton.addEventListener("click", () => deleteTask(task.id));
  actions.append(editButton, deleteButton);

  item.append(checkbox, info, priority, actions);
  return item;
}

/** Display incomplete tasks in date order in the deadline panel. */
function renderDeadlines() {
  const upcomingTasks = tasks
    .filter((task) => !task.completed)
    .sort((first, second) => first.date.localeCompare(second.date))
    .slice(0, 4);

  deadlineList.replaceChildren();
  if (upcomingTasks.length === 0) {
    deadlineList.append(createElement("p", "empty-state", "No upcoming deadlines."));
    return;
  }

  upcomingTasks.forEach((task) => {
    const item = createElement("article", "deadline-item");
    const date = new Date(`${task.date}T00:00:00`);
    const dateBox = createElement("div", "deadline-date");
    dateBox.append(
      createElement("span", "", new Intl.DateTimeFormat("en-IN", { month: "short" }).format(date)),
      createElement("strong", "", String(date.getDate()).padStart(2, "0"))
    );
    const info = createElement("div", "task-info");
    info.append(
      createElement("p", "task-title", task.title),
      createElement("p", "task-meta", task.subject)
    );
    item.append(dateBox, info);
    deadlineList.append(item);
  });
}

/** Calculate completed-task percentage and update the progress card. */
function updateProgress() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  const progressBar = document.querySelector(".progress-track");

  document.querySelector("#total-tasks").textContent = total;
  document.querySelector("#progress-text").textContent = `${percentage}%`;
  document.querySelector("#progress-fill").style.width = `${percentage}%`;
  document.querySelector("#completed-count").textContent = `${completed} of ${total} tasks completed`;
  progressBar.setAttribute("aria-valuenow", percentage);
}

/** Update the task count inside the three starter subject cards. */
function updateSubjectCounts() {
  document.querySelectorAll(".subject-card").forEach((card) => {
    const subject = card.querySelector("h3").textContent;
    const count = tasks.filter((task) => task.subject.toLowerCase() === subject.toLowerCase()).length;
    card.querySelector("p").textContent = `${count} task${count === 1 ? "" : "s"} planned`;
  });
}

function toggleTask(id) {
  const task = tasks.find((currentTask) => currentTask.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveAndRender();
}

function deleteTask(id) {
  const task = tasks.find((currentTask) => currentTask.id === id);
  if (!task || !window.confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter((currentTask) => currentTask.id !== id);
  saveAndRender();
}

function openAddForm() {
  taskForm.reset();
  editingTaskId.value = "";
  taskFormTitle.textContent = "Add study task";
  document.querySelector("#task-date").value = new Date().toISOString().split("T")[0];
  taskDialog.showModal();
  document.querySelector("#task-title").focus();
}

function openEditForm(task) {
  editingTaskId.value = task.id;
  taskFormTitle.textContent = "Edit study task";
  document.querySelector("#task-title").value = task.title;
  document.querySelector("#task-subject").value = task.subject;
  document.querySelector("#task-date").value = task.date;
  document.querySelector("#task-priority").value = task.priority;
  taskDialog.showModal();
  document.querySelector("#task-title").focus();
}

/** Show the current remaining time in the standard MM:SS format. */
function updateTimerDisplay() {
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  timerMode.textContent = isFocusMode ? "Focus time" : "Short break";
  timerSwitch.textContent = isFocusMode ? "Switch to break" : "Switch to focus";
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  timerStart.textContent = "Start";
}

function startTimer() {
  if (timerId) return; // Avoid starting a second interval accidentally.

  timerStart.textContent = "Pause";
  timerId = setInterval(() => {
    if (secondsLeft > 0) {
      secondsLeft -= 1;
      updateTimerDisplay();
      return;
    }

    // At zero, switch modes and continue with the next full session.
    isFocusMode = !isFocusMode;
    secondsLeft = isFocusMode ? FOCUS_SECONDS : BREAK_SECONDS;
    updateTimerDisplay();
  }, 1000);
}

function resetTimer() {
  stopTimer();
  secondsLeft = isFocusMode ? FOCUS_SECONDS : BREAK_SECONDS;
  updateTimerDisplay();
}

function switchTimerMode() {
  stopTimer();
  isFocusMode = !isFocusMode;
  secondsLeft = isFocusMode ? FOCUS_SECONDS : BREAK_SECONDS;
  updateTimerDisplay();
}

/** Apply a theme and save the user's choice for future visits. */
function setTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark-theme", isDark);
  themeToggle.innerHTML = `<span aria-hidden="true">${isDark ? "☀" : "☾"}</span>`;
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
  localStorage.setItem("studyflow-theme", theme);
}

function updateGreetingAndDate() {
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? "Good morning" : currentHour < 18 ? "Good afternoon" : "Good evening";
  document.querySelector("#greeting").textContent = `${greeting}, Student.`;

  const today = new Date();
  document.querySelector(".date-day").textContent = new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(today).toUpperCase();
  document.querySelector(".date-number").textContent = String(today.getDate()).padStart(2, "0");
  document.querySelector(".date-card > span:last-child").textContent = new Intl.DateTimeFormat("en-IN", { month: "long" }).format(today).toUpperCase();
}

// Event listeners connect user actions to the functions above.
document.querySelector("#open-task-form").addEventListener("click", openAddForm);
document.querySelector("#close-task-form").addEventListener("click", () => taskDialog.close());
taskSearch.addEventListener("input", renderTasks);
taskFilter.addEventListener("change", renderTasks);
themeToggle.addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark-theme") ? "light" : "dark");
});
timerStart.addEventListener("click", () => (timerId ? stopTimer() : startTimer()));
document.querySelector("#timer-reset").addEventListener("click", resetTimer);
timerSwitch.addEventListener("click", switchTimerMode);

taskForm.addEventListener("submit", (event) => {
  event.preventDefault(); // Keep the page from reloading when the form is submitted.

  const taskData = {
    title: document.querySelector("#task-title").value.trim(),
    subject: document.querySelector("#task-subject").value.trim(),
    date: document.querySelector("#task-date").value,
    priority: document.querySelector("#task-priority").value,
  };

  if (editingTaskId.value) {
    const task = tasks.find((currentTask) => currentTask.id === editingTaskId.value);
    if (task) Object.assign(task, taskData);
  } else {
    tasks.push({ ...taskData, id: crypto.randomUUID(), completed: false });
  }

  taskDialog.close();
  saveAndRender();
});

// Render saved tasks immediately when the page opens.
setTheme(localStorage.getItem("studyflow-theme") || "light");
updateGreetingAndDate();
updateTimerDisplay();
saveAndRender();
