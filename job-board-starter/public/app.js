const list = document.getElementById("jobs");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const search = document.getElementById("search");
const message = document.getElementById("message");

let savedIds = new Set();

function describe(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function showError(text) {
  message.textContent = text;
}

async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Something went wrong");
  return body;
}

function button(label, onClick, { disabled = false } = {}) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.disabled = disabled;
  b.addEventListener("click", onClick);
  return b;
}

async function act(fn) {
  showError("");
  try {
    await fn();
  } catch (err) {
    showError(err.message);
  }
  await refresh();
}

const save = (job) => act(() => api("/api/saved", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ jobId: job.id }),
}));
const remove = (job) => act(() => api(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" }));

async function showSaved() {
  const jobs = await api("/api/saved");
  savedIds = new Set(jobs.map((j) => j.id));
  savedList.innerHTML = "";
  for (const job of jobs) {
    const li = document.createElement("li");
    li.append(describe(job) + " ", button("Remove", () => remove(job)));
    savedList.append(li);
  }
  savedEmpty.hidden = jobs.length > 0;
}

async function showJobs(query) {
  const jobs = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
  list.innerHTML = "";
  for (const job of jobs) {
    const li = document.createElement("li");
    const isSaved = savedIds.has(job.id);
    li.append(describe(job) + " ", button(isSaved ? "Saved" : "Save", () => save(job), { disabled: isSaved }));
    list.append(li);
  }
}

async function refresh() {
  try {
    await showSaved(); // first, so the Save buttons know what is already saved
    await showJobs(search.value);
  } catch (err) {
    showError(err.message);
  }
}

search.addEventListener("input", refresh);
refresh();
