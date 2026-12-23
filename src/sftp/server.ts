import { open, type FileHandle } from "node:fs/promises";
import { isIP } from "node:net";
import { posix } from "node:path";
import ssh2, { type Attributes, type AuthContext, type Connection, type ParsedKey, type SFTPWrapper } from "ssh2";
import { Refused, type Entry, type Login, type Store, type Upload } from "./types";

const { Server, utils } = ssh2;
const { OPEN_MODE, STATUS_CODE } = utils.sftp;
const DIR_MODE = 0o040755;
const FILE_MODE = 0o100644;

export interface Options {
  hostKeys: (string | Buffer)[];
  store: Store;
  log?: (event: string, detail: Record<string, unknown>) => void;
  /** Open connections in total and from one address. */
  maxConnections?: number;
  maxPerIp?: number;
  /** Seconds without any traffic before a connection is closed. */
  idleSeconds?: number;
  /** Seconds to sign in. */
  loginSeconds?: number;
}

/** Turns whatever the client sent into an absolute path that cannot leave the sender's own folder. */
export function cleanPath(input: string): string {
  const path = posix.normalize(`/${input.replaceAll("\\", "/").replaceAll("\0", "")}`);
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

const attributes = (e: Entry): Attributes => ({ mode: e.dir ? DIR_MODE : FILE_MODE, uid: 1000, gid: 1000, size: e.size, atime: e.mtime, mtime: e.mtime });
function longName(e: Entry): string {
  const date = new Date(e.mtime * 1000);
  const day = `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2)}`;
  const recent = Date.now() - date.getTime() < 180 * 86_400_000;
  return `${e.dir ? "drwxr-xr-x" : "-rw-r--r--"} 1 files files ${String(e.size).padStart(12)} ${day} ${recent ? date.toISOString().slice(11, 16) : ` ${date.getUTCFullYear()}`} ${e.name}`;
}

type Open =
  | { kind: "write"; file: FileHandle; upload: Upload; size: number; append: boolean; pending: Set<Promise<unknown>>; failed: boolean; path: string }
  | { kind: "read"; file: FileHandle; size: number; done(): Promise<void>; path: string }
  | { kind: "dir"; entries: Entry[]; at: number };

export function createSftpServer(options: Options) {
  const { store, log = () => {}, maxConnections = 500, maxPerIp = 20, idleSeconds = 600, loginSeconds = 60 } = options;
  const perIp = new Map<string, number>();
  const live = new Set<Connection>();

  const server = new Server(
    {
      hostKeys: options.hostKeys,
      // Says nothing about the software behind it.
      ident: "files",
      keepaliveInterval: 60_000,
      keepaliveCountMax: 5,
      algorithms: {
        // Old senders still need SHA-1 key exchange at the end of the list. Nothing here is known to be broken for files in transit.
        kex: ["curve25519-sha256", "curve25519-sha256@libssh.org", "ecdh-sha2-nistp256", "ecdh-sha2-nistp384", "ecdh-sha2-nistp521", "diffie-hellman-group-exchange-sha256", "diffie-hellman-group14-sha256", "diffie-hellman-group15-sha512", "diffie-hellman-group16-sha512", "diffie-hellman-group17-sha512", "diffie-hellman-group18-sha512"],
        cipher: ["chacha20-poly1305@openssh.com", "aes128-gcm@openssh.com", "aes256-gcm@openssh.com", "aes128-ctr", "aes192-ctr", "aes256-ctr"],
        hmac: ["hmac-sha2-256-etm@openssh.com", "hmac-sha2-512-etm@openssh.com", "hmac-sha2-256", "hmac-sha2-512"],
      },
    },
    (client, info) => {
      const ip = info.ip && isIP(info.ip) ? info.ip.replace(/^::ffff:/, "") : "unknown";
      const count = (perIp.get(ip) ?? 0) + 1;
      if (live.size >= maxConnections || count > maxPerIp) {
        log("refused", { ip, reason: "too many connections" });
        client.on("error", () => {});
        client.end();
        return;
      }
      perIp.set(ip, count);
      live.add(client);
      serve(client, ip);
      client.on("close", () => {
        live.delete(client);
        const left = (perIp.get(ip) ?? 1) - 1;
        if (left > 0) perIp.set(ip, left);
        else perIp.delete(ip);
      });
    },
  );

  function serve(client: Connection, ip: string) {
    let login: Login | null = null;
    let attempts = 0;
    let lastSeen = Date.now();
    const signIn = setTimeout(() => !login && client.end(), loginSeconds * 1000);
    const idle = setInterval(() => Date.now() - lastSeen > idleSeconds * 1000 && client.end(), 15_000);
    client.on("error", (e) => log("connection_error", { ip, message: e.message }));
    client.on("close", () => {
      clearTimeout(signIn);
      clearInterval(idle);
    });

    client.on("authentication", (ctx: AuthContext) => void authenticate(ctx).catch((e) => {
      log("login_error", { ip, message: String(e) });
      ctx.reject();
    }));

    async function authenticate(ctx: AuthContext) {
      const username = ctx.username.slice(0, 200);
      const methods = ["publickey", "password", "keyboard-interactive"] as never;
      if (ctx.method === "none") return ctx.reject(methods);
      if (++attempts > 12) return void client.end();
      if (ctx.method === "password") {
        login = await store.login({ username, password: ctx.password, ip });
      } else if (ctx.method === "keyboard-interactive") {
        // Some programs only offer this way of asking for a password.
        const answers = await new Promise<string[]>((resolve) => ctx.prompt([{ prompt: "Password: ", echo: false }], (a) => resolve(a ?? [])));
        login = await store.login({ username, password: answers[0] ?? "", ip });
      } else if (ctx.method === "publickey") {
        const found = await store.login({ username, key: ctx.key, ip });
        // First the client only asks whether the key would do. Nobody is signed in until it has signed something with it.
        if (found && !ctx.signature) return ctx.accept();
        const parsed = found && utils.parseKey(ctx.key.data);
        const key = (Array.isArray(parsed) ? parsed[0] : parsed) as ParsedKey | null;
        if (found && ctx.blob && ctx.signature && key && !(key instanceof Error) && key.verify(ctx.blob, ctx.signature, ctx.hashAlgo) === true) login = found;
      } else return ctx.reject(methods);
      if (!login) {
        log("login_failed", { ip, username, method: ctx.method });
        return ctx.reject(methods);
      }
      log("login", { ip, id: login.id, method: ctx.method });
      ctx.accept();
    }

    client.on("ready", () => {
      clearTimeout(signIn);
      client.on("session", (accept) => {
        const session = accept();
        // Only file transfer. No shell, no commands, no tunnels.
        session.on("sftp", (acceptSftp) => {
          const sftp = acceptSftp();
          files(sftp, login!);
        });
        session.on("shell", (acceptShell) => {
          const channel = acceptShell();
          channel.write("This address only takes files over SFTP.\r\n");
          channel.exit(1);
          channel.end();
        });
        session.on("exec", (acceptExec) => {
          const channel = acceptExec();
          channel.stderr.write("This address only takes files over SFTP. If you used scp, add the -s option.\n");
          channel.exit(1);
          channel.end();
        });
      });
    });

    function files(sftp: SFTPWrapper, who: Login) {
      const handles = new Map<number, Open>();
      let next = 1;
      const give = (reqId: number, open: Open) => {
        const id = next++;
        handles.set(id, open);
        const h = Buffer.alloc(4);
        h.writeUInt32BE(id);
        sftp.handle(reqId, h);
      };
      const find = (h: Buffer) => (h.length === 4 ? handles.get(h.readUInt32BE(0)) : undefined);
      const answer = (reqId: number, run: () => Promise<number | void>) => {
        lastSeen = Date.now();
        run().then(
          (code) => code !== undefined && sftp.status(reqId, code),
          (e: unknown) => {
            if (e instanceof Refused) return sftp.status(reqId, STATUS_CODE.PERMISSION_DENIED, e.message);
            log("request_error", { id: who.id, message: e instanceof Error ? e.message : String(e) });
            sftp.status(reqId, STATUS_CODE.FAILURE);
          },
        );
      };
      const ok = (yes: boolean) => (yes ? STATUS_CODE.OK : STATUS_CODE.NO_SUCH_FILE);

      sftp.on("OPEN", (reqId, name, flags) =>
        answer(reqId, async () => {
          if (handles.size >= 100) throw new Refused("Too many open files.");
          const path = cleanPath(name);
          if (flags & (OPEN_MODE.WRITE | OPEN_MODE.APPEND)) {
            const existing = await store.stat(who, path);
            if (existing?.dir) return STATUS_CODE.FAILURE;
            if (flags & OPEN_MODE.EXCL && existing) return STATUS_CODE.FAILURE;
            // Without "truncate" the client wants to go on with a file that was cut off.
            const upload = await store.write(who, path, flags & OPEN_MODE.TRUNC || !existing ? "new" : "continue");
            const file = await open(upload.path, upload.size ? "r+" : "w+", 0o600);
            give(reqId, { kind: "write", file, upload, size: upload.size, append: Boolean(flags & OPEN_MODE.APPEND), pending: new Set(), failed: false, path });
            return;
          }
          const found = await store.read(who, path);
          if (!found) return STATUS_CODE.NO_SUCH_FILE;
          give(reqId, { kind: "read", file: await open(found.path, "r"), size: found.size, done: found.close, path });
        }),
      );

      sftp.on("WRITE", (reqId, handle, offset, data) =>
        answer(reqId, async () => {
          const h = find(handle);
          if (h?.kind !== "write") return STATUS_CODE.FAILURE;
          const at = h.append ? h.size : offset;
          if (at + data.length > who.maxBytes) {
            h.failed = true;
            throw new Refused(`The file is larger than the limit of ${Math.floor(who.maxBytes / 1_048_576)} MB.`);
          }
          h.size = Math.max(h.size, at + data.length);
          const work = h.file.write(data, 0, data.length, at);
          h.pending.add(work);
          try {
            await work;
          } catch (e) {
            h.failed = true;
            throw e;
          } finally {
            h.pending.delete(work);
          }
          return STATUS_CODE.OK;
        }),
      );

      sftp.on("READ", (reqId, handle, offset, length) =>
        answer(reqId, async () => {
          const h = find(handle);
          if (h?.kind !== "read") return STATUS_CODE.FAILURE;
          if (offset >= h.size) return STATUS_CODE.EOF;
          const buffer = Buffer.allocUnsafe(Math.min(length, 256 * 1024));
          const { bytesRead } = await h.file.read(buffer, 0, buffer.length, offset);
          if (!bytesRead) return STATUS_CODE.EOF;
          sftp.data(reqId, buffer.subarray(0, bytesRead));
        }),
      );

      const closeOpen = async (h: Open, complete: boolean) => {
        if (h.kind === "dir") return;
        if (h.kind === "read") {
          await h.file.close();
          return h.done();
        }
        await Promise.allSettled(h.pending);
        await h.file.close();
        if (complete && !h.failed) await h.upload.finish(h.size);
        else await h.upload.cutOff(h.size);
      };

      sftp.on("CLOSE", (reqId, handle) =>
        answer(reqId, async () => {
          const h = find(handle);
          if (!h) return STATUS_CODE.FAILURE;
          handles.delete(handle.readUInt32BE(0));
          await closeOpen(h, true);
          return STATUS_CODE.OK;
        }),
      );

      const cutOff = () => {
        const open = [...handles.values()];
        handles.clear();
        for (const h of open) closeOpen(h, false).catch((e) => log("cut_off_error", { id: who.id, message: String(e) }));
      };
      sftp.on("close", cutOff);
      sftp.on("end", () => {
        // The client is done. It waits until this side closes too.
        cutOff();
        sftp.end();
      });
      client.on("close", cutOff);

      sftp.on("OPENDIR", (reqId, name) =>
        answer(reqId, async () => {
          const entries = await store.list(who, cleanPath(name));
          if (!entries) return STATUS_CODE.NO_SUCH_FILE;
          const now = Math.floor(Date.now() / 1000);
          give(reqId, { kind: "dir", at: 0, entries: [{ name: ".", dir: true, size: 0, mtime: now }, { name: "..", dir: true, size: 0, mtime: now }, ...entries] });
        }),
      );
      sftp.on("READDIR", (reqId, handle) =>
        answer(reqId, async () => {
          const h = find(handle);
          if (h?.kind !== "dir") return STATUS_CODE.FAILURE;
          if (h.at >= h.entries.length) return STATUS_CODE.EOF;
          const part = h.entries.slice(h.at, h.at + 100);
          h.at += part.length;
          sftp.name(reqId, part.map((e) => ({ filename: e.name, longname: longName(e), attrs: attributes(e) })));
        }),
      );

      const stat = (reqId: number, name: string) =>
        answer(reqId, async () => {
          const path = cleanPath(name);
          // A file that is still being written reports what has arrived so far.
          for (const h of handles.values()) if (h.kind === "write" && h.path === path) return sftp.attrs(reqId, attributes({ name, dir: false, size: h.size, mtime: Math.floor(Date.now() / 1000) })) as unknown as void;
          const entry = path === "/" ? { name: "/", dir: true, size: 0, mtime: Math.floor(Date.now() / 1000) } : await store.stat(who, path);
          if (!entry) return STATUS_CODE.NO_SUCH_FILE;
          sftp.attrs(reqId, attributes(entry));
        });
      sftp.on("STAT", stat);
      sftp.on("LSTAT", stat);
      sftp.on("FSTAT", (reqId, handle) =>
        answer(reqId, async () => {
          const h = find(handle);
          if (!h || h.kind === "dir") return STATUS_CODE.FAILURE;
          sftp.attrs(reqId, attributes({ name: "", dir: false, size: h.size, mtime: Math.floor(Date.now() / 1000) }));
        }),
      );
      // Clients set times and permissions after an upload. Agreeing keeps them from reporting an error.
      sftp.on("SETSTAT", (reqId, name) => answer(reqId, async () => {
        const path = cleanPath(name);
        for (const h of handles.values()) if (h.kind === "write" && h.path === path) return STATUS_CODE.OK;
        return ok(path === "/" || (await store.stat(who, path)) !== null);
      }));
      sftp.on("FSETSTAT", (reqId, handle) => answer(reqId, async () => (find(handle) ? STATUS_CODE.OK : STATUS_CODE.FAILURE)));
      sftp.on("REALPATH", (reqId, name) => {
        const path = cleanPath(name);
        sftp.name(reqId, [{ filename: path, longname: path, attrs: attributes({ name: path, dir: true, size: 0, mtime: 0 }) }]);
      });
      sftp.on("REMOVE", (reqId, name) => answer(reqId, async () => ok(await store.remove(who, cleanPath(name)))));
      sftp.on("RENAME", (reqId, from, to) => answer(reqId, async () => ok(await store.rename(who, cleanPath(from), cleanPath(to)))));
      sftp.on("MKDIR", (reqId, name) => answer(reqId, async () => ((await store.mkdir(who, cleanPath(name))) ? STATUS_CODE.OK : STATUS_CODE.FAILURE)));
      sftp.on("RMDIR", (reqId, name) => answer(reqId, async () => ok(await store.rmdir(who, cleanPath(name)))));
      sftp.on("READLINK", (reqId) => sftp.status(reqId, STATUS_CODE.OP_UNSUPPORTED));
      sftp.on("SYMLINK", (reqId) => sftp.status(reqId, STATUS_CODE.OP_UNSUPPORTED));
      // Newer clients rename with this extension, which may replace an existing file.
      sftp.on("EXTENDED" as never, ((reqId: number, name: string, data: Buffer) => {
        if (name !== "posix-rename@openssh.com") return sftp.status(reqId, STATUS_CODE.OP_UNSUPPORTED);
        const n = data.readUInt32BE(0);
        const from = data.toString("utf8", 4, 4 + n);
        const to = data.toString("utf8", 8 + n, 8 + n + data.readUInt32BE(4 + n));
        answer(reqId, async () => ok(await store.rename(who, cleanPath(from), cleanPath(to))));
      }) as never);
    }
  }

  return {
    listen: (port: number, host = "0.0.0.0") => new Promise<number>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, host, () => resolve((server.address() as { port: number }).port));
    }),
    connections: () => live.size,
    /** Stops taking connections and gives the open ones a moment to finish. */
    close: (graceMs = 10_000) => new Promise<void>((resolve) => {
      server.close(() => resolve());
      const end = () => live.forEach((c) => c.end());
      if (!live.size) return;
      setTimeout(end, graceMs).unref();
    }),
  };
}
