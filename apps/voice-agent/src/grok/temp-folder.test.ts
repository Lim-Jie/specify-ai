import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { makeTempFolder, removeLeftFolders } from "./temp-folder.js";

let place: string;

beforeEach(() => {
  place = realpathSync(mkdtempSync(path.join(tmpdir(), "left-folders-")));
  vi.stubEnv("TMPDIR", place);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(place, { recursive: true });
});

/** As `makeTempFolder` leaves it, with another owner written in it. */
function folderOf(owner: string) {
  const folder = makeTempFolder();
  writeFileSync(path.join(folder, "owner.pid"), owner);
  writeFileSync(path.join(folder, "talk"), "What was said.");
  return folder;
}

it("removes what a process left behind that is gone", () => {
  const { pid } = spawnSync(process.execPath, ["--version"]);
  const left = folderOf(String(pid));
  removeLeftFolders();
  expect(existsSync(left)).toBe(false);
});

it("keeps what is in use, and what it can't tell the owner of", () => {
  const own = makeTempFolder();
  expect(readFileSync(path.join(own, "owner.pid"), "utf8")).toBe(
    String(process.pid),
  );
  const kept = [
    own,
    folderOf(String(process.ppid)),
    folderOf(""),
    folderOf("?"),
  ];
  const unknown = path.join(place, "specify-grok-older");
  const other = path.join(place, "another-program");
  for (const file of [unknown, other]) writeFileSync(file, "");
  removeLeftFolders();
  for (const one of [...kept, unknown, other]) {
    expect(existsSync(one)).toBe(true);
  }
});
