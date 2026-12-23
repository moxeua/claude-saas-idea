import { randomUUID, timingSafeEqual } from "node:crypto";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import type { Entry, Login, Store } from "../../src/sftp/types";

export interface Kept { disk: string; size: number; mtime: number; complete: boolean }
/** Keeps files of one sender in a temporary folder. Used to test the server with real clients. */
export function memoryStore(user: { name: string; password: string; keys: Buffer[] }) {
  const root = mkdtempSync(join(tmpdir(), "spike-"));
  const files = new Map<string, Kept>();
  const dirs = new Set(["/"]);
  const finished: string[] = [];
  const cut: string[] = [];
  const now = () => Math.floor(Date.now() / 1000);
  const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const login: Login = { id: user.name, account: null, maxBytes: 200 * 1024 * 1024 };
  const entry = (p: string, f: Kept): Entry => ({ name: posix.basename(p), dir: false, size: f.size, mtime: f.mtime });
  const store: Store = {
    login: async (i) => (i.username === user.name && ("password" in i ? same(i.password, user.password) : user.keys.some((k) => k.equals(i.key.data))) ? login : null),
    list: async (_, dir) => (dirs.has(dir) ? [...[...dirs].filter((d) => d !== "/" && posix.dirname(d) === dir).map((d) => ({ name: posix.basename(d), dir: true, size: 0, mtime: now() })), ...[...files].filter(([p]) => posix.dirname(p) === dir).map(([p, f]) => entry(p, f))] : null),
    stat: async (_, p) => (dirs.has(p) ? { name: posix.basename(p), dir: true, size: 0, mtime: now() } : files.has(p) ? entry(p, files.get(p)!) : null),
    read: async (_, p) => (files.has(p) ? { path: files.get(p)!.disk, size: files.get(p)!.size, close: async () => {} } : null),
    write: async (_, p, mode) => {
      const old = files.get(p);
      const disk = mode === "continue" && old ? old.disk : join(root, randomUUID());
      const save = (size: number, complete: boolean) => {
        files.set(p, { disk, size, mtime: now(), complete });
        (complete ? finished : cut).push(p);
      };
      return { path: disk, size: mode === "continue" && old ? statSync(old.disk).size : 0, finish: async (s) => save(s, true), cutOff: async (s) => save(s, false) };
    },
    remove: async (_, p) => files.delete(p),
    rename: async (_, a, b) => { const f = files.get(a); if (!f) return false; files.delete(a); files.set(b, f); return true; },
    mkdir: async (_, p) => { if (dirs.has(p)) return false; dirs.add(p); return true; },
    rmdir: async (_, p) => dirs.delete(p),
  };
  return { store, files, finished, cut };
}
