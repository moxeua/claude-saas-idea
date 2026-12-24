import { deleteAccountAction } from "@/app/app/actions";
import { ActionForm, Submit } from "../forms";
import { cx, Field } from "../ui";

export function DeleteAccount({ className }: { className?: string }) {
  return (
    <ActionForm action={deleteAccountAction} className={cx("grid gap-5", className)}>
      <Field id="password" label="Your password">
        <input id="password" name="password" type="password" className="field max-w-md" required autoComplete="current-password" />
      </Field>
      <Submit look="danger" className="w-fit" busy="Deleting">
        Delete my sign-in
      </Submit>
    </ActionForm>
  );
}
