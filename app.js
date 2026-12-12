(() => {
  "use strict";

  const STORE_KEY = "daymark-tracker-v1";
  const VIEW_KEY = "daymark-selected-category-v1";
  const $ = (selector) => document.querySelector(selector);

  const makeId = () =>
    window.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  function dateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY));

      if (saved && Array.isArray(saved.tasks) && saved.logs) {
        if (!Array.isArray(saved.categories)) saved.categories = [];

        saved.tasks.forEach(task => {
          if (typeof task.categoryId !== "string") {
            task.categoryId = "";
          }
        });

        return saved;
      }
    } catch (error) {
      console.warn("Could not read saved Daymark data.", error);
    }

    return { tasks: [], categories: [], logs: {} };
  }

  let state = loadState();
  let selectedCategory = "all";
  try { selectedCategory = localStorage.getItem(VIEW_KEY) || "all"; } catch (_) {}
  let toastTimer;

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error(error);
      toast("Could not save. Check your browser storage.");
    }
  }

  function toast(message) {
    const el = $("#toast");
    if (!el) return;

    el.textContent = message;
    el.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function formatHours(value) {
    const number = Math.round(Number(value || 0) * 2) / 2;
    return Number.isInteger(number)
      ? String(number)
      : number.toFixed(1);
  }

  function todayLog() {
    const key = dateKey();
    if (!state.logs[key]) state.logs[key] = {};
    return state.logs[key];
  }

  function hoursFor(taskId) {
    return Number(state.logs[dateKey()]?.[taskId] || 0);
  }

  function categoryFor(categoryId) {
    return state.categories.find(category => category.id === categoryId);
  }

  function categoryName(categoryId) {
    return categoryFor(categoryId)?.name || "Uncategorized";
  }

  function tasksInView() {
    if (selectedCategory === "all") return state.tasks;

    if (selectedCategory === "uncategorized") {
      return state.tasks.filter(task => !categoryFor(task.categoryId));
    }

    return state.tasks.filter(task => task.categoryId === selectedCategory);
  }

  function changeHours(taskId, amount) {
    const next = Math.max(
      0,
      Math.round((hoursFor(taskId) + amount) * 2) / 2
    );

    const label = document.activeElement?.getAttribute("aria-label");
    todayLog()[taskId] = next;
    saveState();
    renderDashboard();
    if (label) [...document.querySelectorAll(".step-btn")].find(b => b.getAttribute("aria-label") === label && !b.disabled)?.focus({preventScroll:true});
  }

  function categoryIcon(category) {
    const valid = typeof category.icon === "string" && category.icon.startsWith("data:image/png;base64,");
    const el = document.createElement(valid ? "img" : "span");
    el.className = "category-icon";
    if (valid) { el.src = category.icon; el.alt = ""; }
    else { el.textContent = category.id === "uncategorized" ? "·" : "◇"; el.setAttribute("aria-hidden", "true"); }
    return el;
  }
  async function pngIcon(file) {
    if (file.type !== "image/png" || file.size > 5 * 1024 * 1024) throw Error("Choose a PNG under 5 MB.");
    const image = await createImageBitmap(file);
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d");
    const scale = Math.min(96/image.width,96/image.height);
    const w = image.width*scale, h = image.height*scale;
    ctx.drawImage(image,(96-w)/2,(96-h)/2,w,h); image.close();
    return canvas.toDataURL("image/png");
  }
  // Dashboard sidebar

  function renderSidebar() {
    const links = $("#category-links");
    if (!links) return;

    links.innerHTML = "";
    $("#all-category-count").textContent = state.tasks.length;

    const entries = state.categories.map(category => ({
      id: category.id,
      icon: category.icon,
      name: category.name,
      count: state.tasks.filter(task => task.categoryId === category.id).length
    }));

    const uncategorizedCount = state.tasks.filter(
      task => !categoryFor(task.categoryId)
    ).length;

    if (uncategorizedCount > 0) {
      entries.push({
        id: "uncategorized",
        name: "Uncategorized",
        count: uncategorizedCount
      });
    }

    entries.forEach(category => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "category-link";
      button.dataset.category = category.id;

      const dot = categoryIcon(category);
      const label = document.createElement("span");
      label.className = "category-label";
      label.textContent = category.name;

      const count = document.createElement("span");
      count.className = "category-count";
      count.textContent = category.count;

      button.append(dot, label, count);
      button.addEventListener("click", () => selectCategory(category.id));

      links.append(button);
    });

    document.querySelectorAll(".category-link").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.category === selectedCategory
      );
    });
  }

  function selectCategory(id) {
    selectedCategory = id;

    try {
      localStorage.setItem(VIEW_KEY, id);
    } catch (_) {}

    renderDashboard();
    pinned = false; drawer(false); toggle?.focus();
  }
  const sidebar = $(".category-sidebar");
  const toggle = $(".drawer-toggle");
  const panel = $("#drawer-panel");
  let pinned = false;
  function drawer(open) {
    if (!sidebar) return;
    sidebar.classList.toggle("open", open);
    panel.inert = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close categories" : "Open categories");
  }
  if (sidebar) {
    const hover = matchMedia("(hover: hover) and (pointer: fine)");
    sidebar.addEventListener("pointerenter", () => { if (hover.matches) drawer(true); });
    sidebar.addEventListener("pointerleave", () => { if (hover.matches && !pinned && !panel.contains(document.activeElement)) drawer(false); });
    toggle.addEventListener("click", () => { pinned = !pinned; drawer(pinned); });
    document.addEventListener("pointerdown", e => {
      if (!sidebar.contains(e.target)) { pinned = false; drawer(false); }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && sidebar.classList.contains("open")) { pinned = false; drawer(false); toggle.focus(); }
    });
  }
  const allButton = document.querySelector('[data-category="all"]');

  if (allButton) {
    allButton.addEventListener("click", () => selectCategory("all"));
  }

  // Dashboard

  function renderDashboard() {
    const list = $("#task-list");
    if (!list) return;

    if (
      selectedCategory !== "all" &&
      selectedCategory !== "uncategorized" &&
      !categoryFor(selectedCategory)
    ) {
      selectedCategory = "all";
    }

    if (selectedCategory === "uncategorized" && !state.tasks.some(t => !categoryFor(t.categoryId))) selectedCategory = "all";
    const now = new Date();
    const dateText = $("#date-text");

    if (dateText) {
      dateText.textContent = now.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric"
      });
    }

    const dayLabel = $("#today-label");

    if (dayLabel) {
      dayLabel.textContent =
        now.toLocaleDateString(undefined, { weekday: "long" }).toUpperCase() +
        " / YOUR DAY, YOUR PACE";
    }

    const tasks = tasksInView();

    const totalTarget = tasks.reduce(
      (sum, task) => sum + Number(task.target || 0), 0
    );

    const totalDone = tasks.reduce(
      (sum, task) => sum + hoursFor(task.id), 0
    );

    const targetsMet = tasks.filter(
      task => hoursFor(task.id) >= Number(task.target || 0)
    ).length;

    $("#total-done").textContent = formatHours(totalDone);
    $("#total-target").textContent = formatHours(totalTarget);
    $("#task-count").textContent = tasks.length;
    $("#targets-met").textContent = targetsMet;
    $("#targets-total").textContent = tasks.length;

    const credited = tasks.reduce((sum, t) => sum + Math.min(hoursFor(t.id), t.target), 0);
    const percent = totalTarget
      ? Math.round(credited / totalTarget * 100)
      : 0;

    $("#progress-percent").textContent = `${targetsMet < tasks.length ? Math.min(99, percent) : percent}%`;
    $("#overall-progress").style.width = `${Math.min(100, percent)}%`;

    $("#progress-caption").textContent = !totalTarget
      ? "A fresh start."
      : targetsMet === tasks.length
        ? "Daily target reached. Anything extra is a bonus."
        : `${formatHours(totalTarget - credited)} hours to target`;

    $("#task-count-note").textContent = tasks.length
      ? "Your list, without a fixed timetable."
      : "No tasks in this category yet.";

    $("#task-heading").textContent =
      selectedCategory === "all"
        ? "Today's tasks"
        : selectedCategory === "uncategorized"
          ? "Uncategorized tasks"
          : categoryName(selectedCategory);

    $("#empty-state").hidden = tasks.length > 0;
    list.hidden = tasks.length === 0;

    $("#empty-title").textContent =
      selectedCategory === "all"
        ? "Make room for what matters."
        : "Nothing in this category yet.";

    $("#empty-copy").textContent =
      selectedCategory === "all"
        ? "Add the tasks you want to make time for, then track hours as you go."
        : "Assign tasks to this category in Settings, or create a new task there.";

    list.innerHTML = "";

    tasks.forEach(task => {
      const done = hoursFor(task.id);
      const target = Number(task.target || 0);
      const complete = done >= target;
      const percentDone = target
        ? Math.min(100, done / target * 100)
        : 0;

      const card = document.createElement("article");
      card.className = `task-card${complete ? " is-complete" : ""}`;

      const info = document.createElement("div");
      info.className = "task-info";

      const titleRow = document.createElement("div");
      titleRow.className = "task-title-row";

      const check = document.createElement("span");
      check.className = "complete-check";
      check.textContent = complete ? "✓" : "";

      const title = document.createElement("span");
      title.className = "task-title";
      title.textContent = task.name;

      titleRow.append(check, title);

      const subtitle = document.createElement("p");
      subtitle.className = "task-subtitle";
      subtitle.textContent = complete
        ? (done === target ? "Daily target met" : `${formatHours(done - target)} extra hours beyond target`)
        : `${formatHours(target - done)}h left to daily target`;

      const meta = document.createElement("div");
      meta.className = "task-meta";

      const chip = document.createElement("span");
      chip.className = "task-category-chip";
      chip.textContent = categoryName(task.categoryId);
      meta.append(chip);

      const track = document.createElement("div");
      track.className = "task-progress-track";

      const fill = document.createElement("div");
      fill.className = "task-progress-fill";
      fill.style.width = `${percentDone}%`;

      track.append(fill);
      info.append(titleRow, subtitle, meta, track);

      const controls = document.createElement("div");
      controls.className = "task-controls";

      const stepper = document.createElement("div");
      stepper.className = "stepper";
      stepper.setAttribute("aria-label", `Hours logged for ${task.name}`);

      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "step-btn";
      minus.textContent = "−";
      minus.disabled = done <= 0;
      minus.setAttribute("aria-label", `Remove half an hour from ${task.name}`);
      minus.addEventListener("click", () => changeHours(task.id, -0.5));

      const readout = document.createElement("div");
      readout.className = "hours-readout";

      const current = document.createElement("span");
      current.className = "current-hours";
      current.textContent = formatHours(done);

      const slash = document.createElement("span");
      slash.textContent = " / ";

      const goal = document.createElement("span");
      goal.className = "target-hours";
      goal.textContent = formatHours(target);

      readout.append(current, slash, goal);

      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "step-btn";
      plus.textContent = "+";
      plus.setAttribute("aria-label", `Add half an hour to ${task.name}`);
      plus.addEventListener("click", () => changeHours(task.id, 0.5));

      stepper.append(minus, readout, plus);
      controls.append(stepper);
      card.append(info, controls);
      list.append(card);
    });

    renderSidebar();
  }

  // Settings: category selector helper

  function makeCategorySelect(currentId, className, label) {
    const select = document.createElement("select");
    select.className = className;
    select.setAttribute("aria-label", label);

    const uncategorized = document.createElement("option");
    uncategorized.value = "";
    uncategorized.textContent = "Uncategorized";
    select.append(uncategorized);

    state.categories.forEach(category => {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.name;
      select.append(option);
    });

    select.value = categoryFor(currentId) ? currentId : "";
    return select;
  }

  // Settings: task list

  function renderSettings() {
    const list = $("#settings-task-list");
    if (!list) return;

    list.innerHTML = "";

    $("#settings-task-count").textContent =
      `${state.tasks.length} task${state.tasks.length === 1 ? "" : "s"}`;

    $("#settings-empty").hidden = state.tasks.length > 0;

    const newTaskCategory = $("#task-category");

    if (newTaskCategory) {
      const previousValue = newTaskCategory.value;
      newTaskCategory.innerHTML = "";

      const uncategorized = document.createElement("option");
      uncategorized.value = "";
      uncategorized.textContent = "Uncategorized";
      newTaskCategory.append(uncategorized);

      state.categories.forEach(category => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = category.name;
        newTaskCategory.append(option);
      });

      if ([...newTaskCategory.options].some(
        option => option.value === previousValue
      )) {
        newTaskCategory.value = previousValue;
      }
    }

    state.tasks.forEach(task => {
      const row = document.createElement("div");
      row.className = "settings-task-row";

      const name = document.createElement("div");
      name.className = "settings-task-name";
      const edit = document.createElement("input");
      edit.className = "task-name-edit"; edit.value = task.name; edit.maxLength = 80;
      edit.setAttribute("aria-label", "Task name");
      edit.addEventListener("change", () => {
        const value = edit.value.trim();
        if (!value || state.tasks.some(t => t.id !== task.id && t.name.toLowerCase() === value.toLowerCase())) { edit.value = task.name; toast("Choose a unique task name."); return; }
        task.name = value; saveState();
      });
      name.append(edit);

      const targetWrap = document.createElement("div");
      targetWrap.className = "target-edit-wrap";

      const target = document.createElement("input");
      target.className = "target-edit";
      target.type = "number";
      target.min = "0.5";
      target.max = "24";
      target.step = "0.5";
      target.value = task.target;
      target.setAttribute("aria-label", `Daily target for ${task.name}`);

      target.addEventListener("change", () => {
        const value = Number(target.value);

        if (!Number.isFinite(value) || value < 0.5 || value > 24) {
          target.value = task.target;
          toast("Set a target between 0.5 and 24 hours.");
          return;
        }

        task.target = Math.round(value * 2) / 2;
        saveState();
        renderSettings();
        renderDashboard();
        toast("Daily target updated.");
      });

      const unit = document.createElement("span");
      unit.className = "target-unit";
      unit.textContent = "h";
      targetWrap.append(target, unit);

      const categorySelect = makeCategorySelect(
        task.categoryId,
        "task-category-edit",
        `Category for ${task.name}`
      );

      categorySelect.addEventListener("change", () => {
        task.categoryId = categorySelect.value;
        saveState();
        renderSettings();
        renderDashboard();
        toast("Task category updated.");
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-btn";
      remove.textContent = "×";
      remove.title = `Remove ${task.name}`;
      remove.setAttribute("aria-label", `Remove ${task.name}`);

      remove.addEventListener("click", () => {
        if (!confirm(
          `Remove "${task.name}"? Its saved hour history will also be deleted.`
        )) return;

        state.tasks = state.tasks.filter(item => item.id !== task.id);

        Object.values(state.logs).forEach(day => {
          if (day) delete day[task.id];
        });

        saveState();
        renderSettings();
        renderDashboard();
        toast("Task removed.");
      });

      row.append(name, targetWrap, categorySelect, remove);
      list.append(row);
    });

    renderSettingsCategories();
  }

  // Settings: category management

  function renderSettingsCategories() {
    const list = $("#settings-category-list");
    if (!list) return;

    list.innerHTML = "";
    $("#settings-category-empty").hidden = state.categories.length > 0;

    state.categories.forEach(category => {
      const row = document.createElement("div");
      row.className = "settings-category-row";

      const name = document.createElement("span");
      name.className = "settings-category-name";
      name.textContent = category.name;

      const taskCount = state.tasks.filter(
        task => task.categoryId === category.id
      ).length;

      const count = document.createElement("span");
      count.className = "settings-category-count";
      count.textContent =
        `${taskCount} task${taskCount === 1 ? "" : "s"}`;

      const rename = document.createElement("button");
      rename.type = "button";
      rename.className = "button button-secondary category-action";
      rename.textContent = "Rename";

      rename.addEventListener("click", () => {
        const response = prompt("Rename category", category.name);
        if (response === null) return;

        const nextName = response.trim().slice(0,32);

        if (!nextName) {
          toast("Category name cannot be empty.");
          return;
        }

        if (
          ["all tasks","uncategorized"].includes(nextName.toLowerCase()) ||
          state.categories.some(item =>
            item.id !== category.id &&
            item.name.toLowerCase() === nextName.toLowerCase()
          )
        ) {
          toast("That category name is reserved or already exists.");
          return;
        }

        category.name = nextName.slice(0, 32);
        saveState();
        renderSettings();
        renderDashboard();
        toast("Category renamed.");
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-btn";
      remove.textContent = "×";
      remove.title = `Delete ${category.name}`;
      remove.setAttribute("aria-label", `Delete ${category.name}`);

      remove.addEventListener("click", () => {
        const warning = taskCount
          ? ` ${taskCount} task${taskCount === 1 ? "" : "s"} will become uncategorized.`
          : "";

        if (!confirm(`Delete "${category.name}"?${warning}`)) return;

        state.categories = state.categories.filter(
          item => item.id !== category.id
        );

        state.tasks.forEach(task => {
          if (task.categoryId === category.id) task.categoryId = "";
        });

        if (selectedCategory === category.id) {
          selectedCategory = "all";
          localStorage.setItem(VIEW_KEY, "all");
        }

        saveState();
        renderSettings();
        renderDashboard();
        toast("Category deleted.");
      });

      const icon = categoryIcon(category);
      const picker = document.createElement("input");
      picker.type = "file"; picker.accept = "image/png"; picker.hidden = true;
      const replace = document.createElement("button");
      replace.type = "button"; replace.className = "button button-secondary category-action"; replace.textContent = "Change icon";
      replace.addEventListener("click", () => picker.click());
      picker.addEventListener("change", async () => {
        if (!picker.files[0]) return;
        try { category.icon = await pngIcon(picker.files[0]); saveState(); renderSettings(); }
        catch(e) { toast(e.message); }
      });
      const clear = document.createElement("button");
      clear.type = "button"; clear.className = "button button-secondary category-action"; clear.textContent = "Remove icon"; clear.hidden = !category.icon;
      clear.addEventListener("click", () => { delete category.icon; saveState(); renderSettings(); });
      row.append(icon, name, count, rename, replace, picker, clear, remove);
      list.append(row);
    });
  }

  // Add a task

  const addTaskForm = $("#add-task-form");

  if (addTaskForm) {
    addTaskForm.addEventListener("submit", event => {
      event.preventDefault();

      const nameInput = $("#task-name");
      const targetInput = $("#task-target");
      const categoryInput = $("#task-category");

      const name = nameInput.value.trim();
      const target = Number(targetInput.value);

      if (!name) return;

      if (!Number.isFinite(target) || target < 0.5 || target > 24) {
        toast("Set a daily target between 0.5 and 24 hours.");
        targetInput.focus();
        return;
      }

      if (state.tasks.some(
        task => task.name.toLowerCase() === name.toLowerCase()
      )) {
        toast("A task with that name already exists.");
        nameInput.focus();
        return;
      }

      state.tasks.push({
        id: makeId(),
        name,
        target: Math.round(target * 2) / 2,
        categoryId: categoryInput.value || ""
      });

      saveState();
      addTaskForm.reset();
      targetInput.value = "3";

      renderSettings();
      renderDashboard();
      toast("Task added to your dashboard.");
    });
  }

  // Add a category

  const addCategoryForm = $("#add-category-form");

  if (addCategoryForm) {
    addCategoryForm.addEventListener("submit", async event => {
      event.preventDefault();

      const input = $("#category-name");
      const name = input.value.trim();

      if (!name) return;

      if (
        ["all tasks","uncategorized"].includes(name.toLowerCase()) ||
        state.categories.some(
          category => category.name.toLowerCase() === name.toLowerCase()
        )
      ) {
        toast("That category name is reserved or already exists.");
        input.focus();
        return;
      }

      let icon;
      try { const file = $("#category-icon-file").files[0]; if (file) icon = await pngIcon(file); }
      catch(e) { toast(e.message); return; }
      state.categories.push({ id: makeId(), name: name.slice(0,32), icon });

      saveState();
      addCategoryForm.reset();
      renderSettings();
      renderDashboard();
      toast("Category created.");
    });
  }

  // Export a backup

  const exportButton = $("#export-data");

  if (exportButton) {
    exportButton.addEventListener("click", () => {
      const backup = {
        ...state,
        exportedAt: new Date().toISOString()
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `daymark-backup-${dateKey()}.json`;

      document.body.append(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
      toast("Backup exported.");
    });
  }

  $("#restore-button")?.addEventListener("click", () => $("#import-data").click());
  $("#import-data")?.addEventListener("change", async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.tasks) || !data.logs || typeof data.logs !== "object" || Array.isArray(data.logs)) throw Error("Invalid backup.");
      const cats = data.categories || [];
      if (!Array.isArray(cats) || !cats.every(c => c && typeof c.id === "string" && typeof c.name === "string") ||
        !data.tasks.every(t => t && typeof t.id === "string" && typeof t.name === "string" && Number.isFinite(t.target) && t.target >= .5 && t.target <= 24) ||
        !Object.values(data.logs).every(day => day && typeof day === "object" && !Array.isArray(day) && Object.values(day).every(n => Number.isFinite(n) && n >= 0))) throw Error("Invalid backup.");
      if (!confirm("Replace current tasks, categories and logs with this backup?")) return;
      const next = {tasks:data.tasks,categories:cats,logs:data.logs};
      localStorage.setItem(STORE_KEY,JSON.stringify(next)); state = next; selectedCategory = "all"; renderSettings(); toast("Backup restored.");
    } catch(e) { toast("Restore failed: " + e.message); }
    finally { e.target.value = ""; }
  });
  let lastDate = dateKey();
  function refreshDate() { if (lastDate !== dateKey()) { lastDate = dateKey(); renderDashboard(); } }
  setInterval(refreshDate, 15000);
  document.addEventListener("visibilitychange", refreshDate);
  window.addEventListener("storage", e => { if (e.key === STORE_KEY) { state = loadState(); renderDashboard(); renderSettings(); } });

  // Initial render

  renderDashboard();
  renderSettings();
})();