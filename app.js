// User interface: builds the screens and handles clicks.
const $ = selector => document.querySelector(selector);
const CATEGORIES = ["Media", "Photography", "Debate", "Sports", "Software"];
let search = "";
let onSave = null;

// Helper: create an element. Text is always inserted safely.
function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const matches = (...values) => values.join(" ").toLowerCase().includes(search.toLowerCase());

/* ---------- Dialog forms ---------- */
function field({ name, label, type = "text", value = "", options }) {
  const input = options
    ? h("select", { name }, ...options.map(o => h("option", { value: o }, o)))
    : h("input", { name, type });
  input.required = true;
  if (type === "number") input.min = 1;
  if (value !== "") input.value = value;
  return h("label", {}, label, input);
}

function openDialog(title, fields, handler) {
  $("#dialogTitle").textContent = title;
  $("#fields").replaceChildren(...fields.map(field));
  $("#error").textContent = "";
  onSave = handler;
  $("#dialog").showModal();
}

function eventForm(event = {}) {
  openDialog(event.id ? "Edit event" : "New event", [
    { name: "name", label: "Event name", value: event.name },
    { name: "category", label: "Society", options: CATEGORIES, value: event.category },
    { name: "date", label: "Date", type: "date", value: event.date },
    { name: "venue", label: "Venue", value: event.venue },
    { name: "capacity", label: "Seats", type: "number", value: event.capacity }
  ], data => Store.saveEvent({ ...data, capacity: Number(data.capacity) }, event.id));
}

function registerForm(event) {
  openDialog("Register: " + event.name, [
    { name: "name", label: "Student name" },
    { name: "roll", label: "Roll number" },
    { name: "email", label: "Email", type: "email" }
  ], data => Store.register(event.id, data));
}

/* ---------- Screens ---------- */
function eventCard(event) {
  const count = event.students.length;
  const full = count >= event.capacity;
  const bar = h("i");
  bar.style.width = (count / event.capacity) * 100 + "%";

  const remove = () => {
    if (!confirm("Delete this event and its registrations?")) return;
    Store.removeEvent(event.id);
    render();
  };

  return h("article", { className: "card" },
    h("span", { className: "tag" }, event.category),
    h("h3", {}, event.name),
    h("p", { className: "muted" }, `${event.date} · ${event.venue}`),
    h("div", { className: "bar" }, bar),
    h("p", { className: "muted" }, `${count} of ${event.capacity} seats filled`),
    h("div", { className: "actions" },
      h("button", { className: "primary", disabled: full, onclick: () => registerForm(event) }, full ? "Full" : "Register"),
      h("button", { onclick: () => eventForm(event) }, "Edit"),
      h("button", { className: "danger", onclick: remove }, "Delete")));
}

function cardList(events, emptyText) {
  return events.length
    ? h("div", { className: "grid" }, ...events.map(eventCard))
    : h("p", { className: "card muted" }, emptyText);
}

function searchBox(placeholder, ...extra) {
  const input = h("input", { type: "search", placeholder, value: search, ariaLabel: placeholder });
  input.oninput = () => {
    search = input.value;
    render();
    $(".toolbar input").focus();
  };
  return h("div", { className: "toolbar" }, input, ...extra);
}

const screens = {
  dashboard() {
    const events = Store.all();
    const upcoming = events.filter(e => e.date >= today());
    const total = events.reduce((sum, e) => sum + e.students.length, 0);
    const stat = (value, label) =>
      h("div", { className: "card stat" }, h("b", {}, String(value)), h("span", { className: "muted" }, label));

    return [
      h("div", { className: "grid stats" },
        stat(events.length, "Total events"), stat(upcoming.length, "Upcoming events"), stat(total, "Registrations")),
      h("h2", {}, "Next events"),
      cardList(upcoming.slice(0, 3), "No upcoming events. Click “+ New event” to add one.")
    ];
  },

  events() {
    const list = Store.all().filter(e => matches(e.name, e.category, e.venue));
    return [searchBox("Search events"), cardList(list, "No events found.")];
  },

  participants() {
    const rows = Store.all()
      .flatMap(e => e.students.map(s => ({ ...s, event: e.name, id: e.id })))
      .filter(r => matches(r.name, r.roll, r.email, r.event));

    const table = h("table", {},
      h("tr", {}, ...["Name", "Roll no", "Email", "Event", ""].map(t => h("th", {}, t))),
      ...rows.map(r => h("tr", {},
        ...[r.name, r.roll, r.email, r.event].map(v => h("td", {}, v)),
        h("td", {}, h("button", {
          className: "danger",
          onclick: () => {
            if (!confirm("Remove this student?")) return;
            Store.unregister(r.id, r.roll);
            render();
          }
        }, "Remove")))));

    return [
      searchBox("Search students", h("button", { onclick: () => exportCsv(rows) }, "Export CSV")),
      h("div", { className: "table" }, table)
    ];
  }
};

function exportCsv(rows) {
  // Quote every value and stop spreadsheet apps from running formulas
  const clean = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [["Name", "Roll no", "Email", "Event"], ...rows.map(r => [r.name, r.roll, r.email, r.event])];
  const csv = lines.map(line => line.map(clean).join(",")).join("\n");
  const link = h("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "participants.csv" });
  link.click();
  URL.revokeObjectURL(link.href);
}

/* ---------- Start ---------- */
function render() {
  const page = screens[location.hash.slice(1)] ? location.hash.slice(1) : "dashboard";
  $("#title").textContent = page[0].toUpperCase() + page.slice(1);
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("active", a.hash === "#" + page));
  $("#view").replaceChildren(...screens[page]());
}

$("#dialogForm").onsubmit = e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  for (const key in data) data[key] = data[key].trim();
  if (Object.values(data).includes("")) {
    $("#error").textContent = "Please fill in all fields.";
    return;
  }
  try {
    onSave(data);
    $("#dialog").close();
    render();
  } catch (error) {
    $("#error").textContent = error.message;
  }
};
$("#cancel").onclick = () => $("#dialog").close();
$("#newEvent").onclick = () => eventForm();
window.onhashchange = () => { search = ""; render(); };
render();
