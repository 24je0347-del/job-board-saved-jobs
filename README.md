A small job board for an insiderOne work sample. It is made up, the jobs and companies are not real.

What I built: saved jobs
What it does. Every job has a Save button, and a Saved jobs list on the same page shows what you have kept, each with a Remove button. The list is still there after a reload. Saved jobs are kept in data/saved.json on the server (created on first save, ignored by git; set SAVED_FILE to move it).

Run it and the tests. Node 20 or newer, no packages to install.

npm start      # then open http://localhost:3000
npm test       # 14 tests, in test/

A decision I made, and why. The file stores only job ids, not copies of the jobs. The details always come from jobs.json, so a saved job never shows an old title or stipend, and one that has been removed from jobs.json is left out of the list instead of showing broken. The cost is a lookup on every read, which is nothing at this size.

What I would do next.

Give each person their own saved list. Right now there are no accounts, so everyone who opens the site shares one list.
Swap the JSON file for a small database once there is more than one server or a lot of data. Everything goes through lib/saved.js, so only that file would change.
Add a browser test for the page, since the tests cover the API but not the buttons.
