"use client";

import { startTransition, useActionState } from "react";
import type { ActionState } from "./form";

/**
 * Like useActionState, but submits through onSubmit so the form is NOT reset
 * when the server returns an error — the user keeps everything they typed.
 */
export function useFormAction(action: (prev: ActionState, fd: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return [state, onSubmit, pending] as const;
}
