"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "./auth-actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  pending?: string;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
};

function SubmitButton({ label, pending }: { label: string; pending?: string }) {
  const status = useFormStatus();
  return (
    <button type="submit" className="ad-btn ad-btn-primary" disabled={status.pending}>
      {status.pending ? pending ?? "רגע…" : label}
    </button>
  );
}

/** A form wired to a server action, with inline error/success messages. */
export function ActionForm({ action, submit, pending, children, className, resetOnSuccess, onSuccess }: Props) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.();
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <form ref={ref} action={formAction} className={className ?? "ad-form"}>
      {children}
      {state.error && <p className="ad-msg is-error" role="alert">{state.error}</p>}
      {state.ok && <p className="ad-msg is-ok" role="status">{state.ok}</p>}
      <SubmitButton label={submit} pending={pending} />
    </form>
  );
}

export function CodeInput() {
  return (
    <label className="ad-field">
      <span>קוד בן 6 ספרות מאפליקציית ה־Authenticator</span>
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
        className="ad-code"
        placeholder="000000"
        dir="ltr"
      />
    </label>
  );
}
