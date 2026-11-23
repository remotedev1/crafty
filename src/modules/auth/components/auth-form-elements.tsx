"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";

type FieldIcon = "email" | "person" | "lock";
type AuthFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "name" | "id" | "type"> & {
  name: string;
  id: string;
  label: string;
  type?: "email" | "text" | "password";
  icon?: FieldIcon;
  hint?: ReactNode;
};

function InputIcon({ name }: Readonly<{ name: FieldIcon }>) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "email" ? (
        <><rect x="3.2" y="5.5" width="17.6" height="13" rx="2" /><path d="m4.4 7 7.6 6 7.6-6" /></>
      ) : name === "person" ? (
        <><circle cx="12" cy="8" r="3.4" /><path d="M5.3 20c0-4.1 2.5-6.3 6.7-6.3s6.7 2.2 6.7 6.3" /></>
      ) : (
        <><rect x="5.2" y="10.2" width="13.6" height="10" rx="2" /><path d="M8.2 10.2V7a3.8 3.8 0 0 1 7.6 0v3.2" /><path d="M12 14.2v2.2" /></>
      )}
    </svg>
  );
}

export function AuthField({ name, id, label, type = "text", icon, hint, ...props }: AuthFieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>{label}</label>
      <div className="auth-field-control">
        <span className="auth-field-icon" aria-hidden="true"><InputIcon name={icon ?? (isPassword ? "lock" : type === "email" ? "email" : "person")} /></span>
        <input
          {...props}
          id={id}
          name={name}
          type={isPassword && visible ? "text" : type}
          className={`auth-input${isPassword ? " auth-input-with-action" : ""}`}
          aria-describedby={[props["aria-describedby"], hintId].filter(Boolean).join(" ") || undefined}
        />
        {isPassword ? (
          <button
            type="button"
            className="auth-password-toggle"
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-pressed={visible}
            onClick={() => setVisible((previous) => !previous)}
          >
            {visible ? "Hide" : "Show"}
          </button>
        ) : null}
      </div>
      {hint ? <p id={hintId} className="auth-field-hint">{hint}</p> : null}
    </div>
  );
}

export function AuthSubmitButton({ pending, label, pendingLabel }: Readonly<{ pending: boolean; label: string; pendingLabel: string }>) {
  return (
    <button className="auth-submit" type="submit" disabled={pending}>
      <span>{pending ? pendingLabel : label}</span>
      <span className="auth-submit-arrow" aria-hidden="true">
        {pending ? (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="animate-spin"><path d="M12 2a10 10 0 1 1-10 10" /></svg>
        ) : (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
        )}
      </span>
    </button>
  );
}
