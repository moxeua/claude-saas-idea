/** What the SFTP server needs from the rest of the app. The server itself knows nothing about workspaces or plans. */
export interface Login {
  /** Written to the log and used for limits. */
  id: string;
  /** Passed back to the store on every call. */
  account: unknown;
  /** Bytes one file may have. */
  maxBytes: number;
}

export interface Entry {
  name: string;
  dir: boolean;
  size: number;
  /** Unix seconds */
  mtime: number;
}

export interface Upload {
  /** Where the bytes are written until the sender closes the file. */
  path: string;
  /** Bytes already there, when a cut-off upload goes on. */
  size: number;
  /** The sender closed the file: every byte arrived. */
  finish(size: number): Promise<void>;
  /** The connection went away first. The file must not be used. */
  cutOff(size: number): Promise<void>;
}

export interface Store {
  login(input: { username: string; password: string; ip: string } | { username: string; key: { algo: string; data: Buffer }; ip: string }): Promise<Login | null>;
  list(login: Login, dir: string): Promise<Entry[] | null>;
  stat(login: Login, path: string): Promise<Entry | null>;
  read(login: Login, path: string): Promise<{ path: string; size: number; close(): Promise<void> } | null>;
  write(login: Login, path: string, mode: "new" | "continue"): Promise<Upload>;
  remove(login: Login, path: string): Promise<boolean>;
  rename(login: Login, from: string, to: string): Promise<boolean>;
  mkdir(login: Login, path: string): Promise<boolean>;
  rmdir(login: Login, path: string): Promise<boolean>;
}

/** Refused for a reason the sender's program should show. */
export class Refused extends Error {}
