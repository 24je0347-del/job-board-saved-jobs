// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new HttpError(413, "Request body is too large");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
}

// Options let tests point at their own files; the defaults are the real ones.
export function createApp({ saved = createSavedStore(process.env.SAVED_FILE || undefined), jobsPath } = {}) {
  const load = () => (jobsPath ? loadJobs(jobsPath) : loadJobs());
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.pathname === "/api/saved" && req.method === "GET") {
        const jobs = await load();
        const ids = await saved.list();
        // Jobs that have since left jobs.json are skipped rather than shown broken.
        return sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
      }
      if (url.pathname === "/api/saved" && req.method === "POST") {
        const body = await readJsonBody(req);
        const jobId = body?.jobId;
        if (typeof jobId !== "string" || !jobId) throw new HttpError(400, 'Send JSON like { "jobId": "j1" }');
        const job = findJob(await load(), jobId);
        if (!job) throw new HttpError(404, `No job with id "${jobId}"`);
        const { added } = await saved.add(jobId);
        return sendJson(res, added ? 201 : 200, job);
      }
      const del = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (del && req.method === "DELETE") {
        let jobId;
        try {
          jobId = decodeURIComponent(del[1]);
        } catch {
          throw new HttpError(400, "Job id is not valid");
        }
        const { removed } = await saved.remove(jobId);
        if (!removed) throw new HttpError(404, `Job "${jobId}" is not in your saved list`);
        return sendJson(res, 200, { removed: jobId });
      }
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await load();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
