# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved.js`: the saved-jobs store (a JSON file of job ids).
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## Saved jobs

Each job has a **Save** button (it turns into a disabled "Saved" once saved),
and a **Saved jobs** list under the jobs shows what you have kept, each with a
**Remove** button. The saved list is still there after a reload.

API:

| Request | Result |
| --- | --- |
| `POST /api/saved` with `{ "jobId": "j1" }` | `201` and the job. `200` and the job if it was already saved (still one copy). `404` if the job id does not exist, `400` if the body is not valid. |
| `GET /api/saved` | `200` and the saved jobs, oldest first. |
| `DELETE /api/saved/:jobId` | `200` `{ "removed": "j1" }`. `404` if that job is not saved. |

Errors are always `{ "error": "message" }`.

How it works:

- Saved jobs are stored as a list of ids in `data/saved.json` (created on first
  save, ignored by git). Set `SAVED_FILE` to keep it somewhere else.
- Only ids are stored, so job details always come from `jobs.json`. A saved id
  that is no longer in `jobs.json` is left out of the list.
- Saves and removals run one at a time and write via a temp file then rename,
  so simultaneous requests do not lose a save and a crash cannot leave a
  half-written file.
- `createApp({ saved, jobsPath })` accepts a store and jobs file, which is how
  the tests use a temporary file instead of the real one.

Tests are in `test/saved.test.js`: save, list, remove, duplicates, unknown ids,
bad requests, simultaneous saves, and surviving a server restart.
