"use client";
import { startTransition, useActionState, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { reach } from "@/lib/reach";
import type { Result } from "@/server/errors";
import { Button, Notice, Spinner } from "./ui";

export type FormAction = (previous: Result | null, data: FormData) => Promise<Result>;

/** A form that keeps what was typed when something is wrong, and says what. */
export function ActionForm({ action, children, done, className, onDone, clear }: { action: FormAction; children: ReactNode; done?: ReactNode; className?: string; onDone?: () => void; /** Empties the fields after it worked. */ clear?: boolean }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, run] = useActionState<Result | null, FormData>(async (previous, data) => {
    const result = (await reach(() => action(previous, data))) as Result;
    if (result.ok) {
      if (clear) form.current?.reset();
      onDone?.();
      // Lists and names on the page may have changed.
      router.refresh();
    }
    return result;
  }, null);
  return (
    <form
      ref={form}
      action={run}
      className={className ?? "grid gap-5"}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {children}
      {state && !state.ok && (
        <Notice kind="problem" live>
          {state.error}
        </Notice>
      )}
      {state?.ok && done && (
        <Notice kind="done" live>
          {done}
        </Notice>
      )}
    </form>
  );
}
export function Submit({ children, busy = "Saving", ...rest }: ComponentProps<typeof Button> & { busy?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...rest}>
      {pending && <Spinner />}
      {pending ? busy : children}
    </Button>
  );
}

/** Runs a server action from a button and shows its error next to it. */
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  const run = <T,>(action: () => Promise<Result<T>>, then?: (r: Extract<Result<T>, { ok: true }>) => void) =>
    start(async () => {
      setError("");
      const r = await reach(action);
      if (!r.ok) return setError(r.error);
      then?.(r as Extract<Result<T>, { ok: true }>);
      router.refresh();
    });
  return { pending, error, setError, run };
}

export function ActionButton({ action, children, busy, then, ...rest }: Omit<ComponentProps<typeof Button>, "onClick" | "action"> & { action: () => Promise<Result>; busy?: string; then?: () => void }) {
  const { pending, error, run } = useAction();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button {...rest} disabled={pending || rest.disabled} onClick={() => run(action, then)}>
        {pending && <Spinner />}
        {pending && busy ? busy : children}
      </Button>
      {error && (
        <span role="alert" className="text-sm font-semibold text-red-ink">
          {error}
        </span>
      )}
    </span>
  );
}

/** Asks before something that cannot be undone. */
export function ConfirmButton({ action, children, title, text, confirm, then, ...rest }: Omit<ComponentProps<typeof Button>, "onClick" | "action" | "title"> & { action: () => Promise<Result>; title: string; text: ReactNode; confirm: string; then?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { pending, error, run } = useAction();
  return (
    <>
      <Button {...rest} onClick={() => dialog.current?.showModal()}>
        {children}
      </Button>
      <Dialog ref={dialog} title={title}>
        <div className="text-base">{text}</div>
        {error && <Notice kind="problem" live>{error}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button look="danger" disabled={pending} onClick={() => run(action, () => (dialog.current?.close(), then?.()))}>
            {pending && <Spinner />}
            {confirm}
          </Button>
          <Button look="quiet" onClick={() => dialog.current?.close()}>
            Keep it
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export function Dialog({ ref, title, children }: { ref: React.Ref<HTMLDialogElement>; title: string; children: ReactNode }) {
  return (
    <dialog ref={ref} aria-label={title} className="m-auto w-[min(34rem,calc(100vw-2rem))] border border-ink bg-paper p-0 text-left whitespace-normal shadow-lift">
      <div className="grid gap-4 p-6">
        <h2 className="text-lg">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-stretch gap-2">
      <input readOnly aria-label={label} value={value} className="field min-w-0 flex-1 basis-56 font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
      <Button
        look="plain"
        onClick={() =>
          void navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          })
        }
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </Button>
    </div>
  );
}
