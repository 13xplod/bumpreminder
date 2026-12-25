import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const statePath = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "state.json");
let mutationQueue = Promise.resolve();

function validateDueAt(dueAt) {
  if (!Number.isSafeInteger(dueAt) || dueAt <= 0) {
    throw new Error("The reminder dueAt timestamp must be a positive safe integer.");
  }
}

function queueMutation(operation) {
  const result = mutationQueue.then(operation, operation);
  mutationQueue = result.catch(() => {});
  return result;
}

export async function readDueAt() {
  let contents;
  try {
    contents = await readFile(statePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }

  let state;
  try {
    state = JSON.parse(contents);
  } catch (error) {
    throw new Error("The saved reminder state contains invalid JSON.", { cause: error });
  }

  if (
    state === null ||
    typeof state !== "object" ||
    !Number.isSafeInteger(state.dueAt) ||
    state.dueAt <= 0
  ) {
    throw new Error("The saved reminder state has an invalid dueAt timestamp.");
  }

  return state.dueAt;
}

export async function writeDueAt(dueAt) {
  validateDueAt(dueAt);
  return queueMutation(async () => {
    await mkdir(dirname(statePath), { recursive: true });
    const temporaryPath = `${statePath}.tmp-${randomUUID()}`;

    try {
      await writeFile(temporaryPath, JSON.stringify({ dueAt }), "utf8");
      try {
        await rename(temporaryPath, statePath);
      } catch (error) {
        if (error.code !== "EEXIST" && error.code !== "EPERM") {
          throw error;
        }

        try {
          await unlink(statePath);
        } catch (unlinkError) {
          if (unlinkError.code !== "ENOENT") {
            throw unlinkError;
          }
        }
        await rename(temporaryPath, statePath);
      }
    } catch (error) {
      await unlink(temporaryPath).catch((unlinkError) => {
        if (unlinkError.code !== "ENOENT") {
          throw unlinkError;
        }
      });
      throw error;
    }
  });
}

export async function clearDueAt(expectedDueAt) {
  if (expectedDueAt !== undefined) {
    validateDueAt(expectedDueAt);
  }

  return queueMutation(async () => {
    if (expectedDueAt !== undefined) {
      try {
        const savedDueAt = await readDueAt();
        if (savedDueAt !== expectedDueAt) {
          return;
        }
      } catch (error) {
        if (error.code === "ENOENT") {
          return;
        }
        throw error;
      }
    }

    try {
      await unlink(statePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  });
}
