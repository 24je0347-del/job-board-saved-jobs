// Saved jobs, kept as a list of job ids in a JSON file.
// Writes are queued one after another so two requests at once cannot lose a save,
// and each write goes to a temp file first so a crash cannot leave half a file.
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_SAVED_PATH = fileURLToPath(new URL("../data/saved.json", import.meta.url));

export function createSavedStore(path = DEFAULT_SAVED_PATH) {
  let queue = Promise.resolve();

  async function read() {
    let raw;
    try {
      raw = await readFile(path, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return [];
      throw err;
    }
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids)) throw new Error(`${path} should hold a JSON array of job ids`);
    return ids;
  }

  async function write(ids) {
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    await writeFile(tmp, JSON.stringify(ids, null, 2) + "\n");
    await rename(tmp, path);
  }

  // Run a read-change-write step after every earlier one has finished.
  function change(fn) {
    const run = queue.then(async () => {
      const ids = await read();
      const next = fn(ids);
      if (next !== ids) await write(next);
      return next;
    });
    queue = run.catch(() => {});
    return run;
  }

  return {
    /** Saved job ids, oldest first. */
    list: () => queue.then(read),
    /** Saves an id. Returns { added }: false if it was already saved. */
    async add(id) {
      let added = false;
      await change((ids) => {
        if (ids.includes(id)) return ids;
        added = true;
        return [...ids, id];
      });
      return { added };
    },
    /** Removes an id. Returns { removed }: false if it was not saved. */
    async remove(id) {
      let removed = false;
      await change((ids) => {
        if (!ids.includes(id)) return ids;
        removed = true;
        return ids.filter((x) => x !== id);
      });
      return { removed };
    },
  };
}
