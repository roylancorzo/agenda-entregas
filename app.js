const STORAGE_KEY = "agenda-entregas-tasks";

const form = document.querySelector("#task-form");
const titleInput = document.querySelector("#title");
const subjectInput = document.querySelector("#subject");
const dateInput = document.querySelector("#due-date");
const priorityInput = document.querySelector("#priority");
const message = document.querySelector("#form-message");
const taskList = document.querySelector("#task-list");
const template = document.querySelector("#task-template");
const clearCompletedButton = document.querySelector("#clear-completed");
const filterButtons = [...document.querySelectorAll(".filter")];
const formTitle = document.querySelector("#form-title");
const formDescription = document.querySelector("#form-description");
const submitTaskButton = document.querySelector("#submit-task");
const cancelEditButton = document.querySelector("#cancel-edit");
const pagination = document.querySelector("#pagination");
const pageStatus = document.querySelector("#page-status");
const previousPageButton = document.querySelector("#previous-page");
const nextPageButton = document.querySelector("#next-page");
const PAGE_SIZE = 5;

let tasks = loadTasks();
let activeFilter = "all";
let editingTaskId = null;
let currentPage = 1;

function loadTasks() {
  try {
    const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(savedTasks) ? savedTasks : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function formatLongDate(dateString) {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${dateString}T12:00:00`)
  );
}

function isPast(dateString) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${dateString}T00:00:00`) < today;
}

function setToday() {
  document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

function getFilteredTasks() {
  const filtered = tasks.filter((task) => {
    if (activeFilter === "pending") return !task.completed;
    if (activeFilter === "completed") return task.completed;
    return true;
  });

  return filtered.sort((first, second) => {
    if (first.completed !== second.completed) return Number(first.completed) - Number(second.completed);
    return first.dueDate.localeCompare(second.dueDate);
  });
}

function updateSummary() {
  const completed = tasks.filter((task) => task.completed).length;
  document.querySelector("#pending-count").textContent = tasks.length - completed;
  document.querySelector("#completed-count").textContent = completed;
  clearCompletedButton.disabled = completed === 0;
}

function updatePagination(totalTasks) {
  const totalPages = Math.max(1, Math.ceil(totalTasks / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  pagination.hidden = totalTasks === 0;
  pageStatus.textContent = `Página ${currentPage} de ${totalPages} · ${totalTasks} entregas`;
  previousPageButton.disabled = currentPage === 1;
  nextPageButton.disabled = currentPage === totalPages;
  return totalPages;
}

function renderTasks() {
  taskList.replaceChildren();
  const filteredTasks = getFilteredTasks();
  updatePagination(filteredTasks.length);
  const firstTask = (currentPage - 1) * PAGE_SIZE;
  const visibleTasks = filteredTasks.slice(firstTask, firstTask + PAGE_SIZE);

  if (visibleTasks.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    const hasTasks = tasks.length > 0;
    emptyState.innerHTML = hasTasks
      ? "<strong>No hay entregas en este filtro.</strong>Cambia el filtro para ver el resto de tus tareas."
      : "<strong>Tu agenda está despejada.</strong>Añade la primera entrega para empezar a organizarte.";
    taskList.append(emptyState);
  } else {
    visibleTasks.forEach((task) => {
      const card = template.content.cloneNode(true);
      const article = card.querySelector(".task-card");
      const completeButton = card.querySelector(".complete-button");
      const priority = card.querySelector(".priority");
      const dueDate = card.querySelector(".due-date");

      article.classList.toggle("completed", task.completed);
      card.querySelector(".subject").textContent = task.subject;
      card.querySelector(".task-title").textContent = task.title;
      priority.textContent = task.priority;
      priority.classList.add(task.priority);
      dueDate.textContent = task.completed ? `Completada · vencía el ${formatLongDate(task.dueDate)}` : `Entrega: ${formatLongDate(task.dueDate)}`;
      dueDate.classList.toggle("overdue", !task.completed && isPast(task.dueDate));
      completeButton.setAttribute("aria-label", task.completed ? "Marcar como pendiente" : "Marcar como completada");
      completeButton.addEventListener("click", () => toggleTask(task.id));
      card.querySelector(".edit-button").addEventListener("click", () => startEditing(task.id));
      card.querySelector(".delete-button").addEventListener("click", () => deleteTask(task.id));
      taskList.append(card);
    });
  }

  updateSummary();
}

function toggleTask(id) {
  tasks = tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (task && window.confirm(`¿Eliminar “${task.title}”?`)) {
    tasks = tasks.filter((item) => item.id !== id);
    saveTasks();
    renderTasks();
  }
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("success", !isError && Boolean(text));
}

function resetTaskForm() {
  form.reset();
  priorityInput.value = "media";
  editingTaskId = null;
  formTitle.textContent = "Añadir una entrega";
  formDescription.textContent = "Completa los datos para no perder de vista la fecha.";
  submitTaskButton.innerHTML = 'Añadir entrega <span aria-hidden="true">+</span>';
  cancelEditButton.hidden = true;
}

function startEditing(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;

  editingTaskId = id;
  titleInput.value = task.title;
  subjectInput.value = task.subject;
  dateInput.value = task.dueDate;
  priorityInput.value = task.priority;
  formTitle.textContent = "Editar entrega";
  formDescription.textContent = "Actualiza los datos y guarda los cambios.";
  submitTaskButton.innerHTML = 'Guardar cambios <span aria-hidden="true">✓</span>';
  cancelEditButton.hidden = false;
  showMessage(`Editando: ${task.title}`);
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  titleInput.focus();
}

function validateTask(title, subject, dueDate) {
  if (!title || !subject || !dueDate) return "Completa el nombre, la asignatura y la fecha de entrega.";
  if (!editingTaskId && isPast(dueDate)) return "Elige una fecha de hoy o futura para añadir una nueva entrega.";
  return "";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const subject = subjectInput.value.trim();
  const dueDate = dateInput.value;
  const validationError = validateTask(title, subject, dueDate);

  if (validationError) {
    showMessage(validationError, true);
    return;
  }

  const isEditing = Boolean(editingTaskId);
  if (isEditing) {
    tasks = tasks.map((task) => (
      task.id === editingTaskId ? { ...task, title, subject, dueDate, priority: priorityInput.value } : task
    ));
  } else {
    tasks.push({
      id: crypto.randomUUID(),
      title,
      subject,
      dueDate,
      priority: priorityInput.value,
      completed: false,
    });
  }
  saveTasks();
  resetTaskForm();
  showMessage(isEditing ? "Cambios guardados correctamente." : "Entrega añadida correctamente.");
  renderTasks();
  titleInput.focus();
});

cancelEditButton.addEventListener("click", () => {
  resetTaskForm();
  showMessage("Edición cancelada.");
  titleInput.focus();
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    currentPage = 1;
    filterButtons.forEach((filter) => {
      const selected = filter === button;
      filter.classList.toggle("active", selected);
      filter.setAttribute("aria-pressed", selected);
    });
    renderTasks();
  });
});

previousPageButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderTasks();
    taskList.scrollTop = 0;
  }
});

nextPageButton.addEventListener("click", () => {
  const totalPages = Math.ceil(getFilteredTasks().length / PAGE_SIZE);
  if (currentPage < totalPages) {
    currentPage += 1;
    renderTasks();
    taskList.scrollTop = 0;
  }
});

clearCompletedButton.addEventListener("click", () => {
  const completedCount = tasks.filter((task) => task.completed).length;
  if (completedCount && window.confirm(`¿Eliminar las ${completedCount} entregas completadas?`)) {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    renderTasks();
  }
});

setToday();
renderTasks();
