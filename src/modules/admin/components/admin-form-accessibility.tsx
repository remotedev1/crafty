"use client";

import { useEffect } from "react";

const CONTROL_SELECTOR = "input:not([type='hidden']), select, textarea";

function bindValidationMessages(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-admin-error-bound='true']").forEach((control) => {
    const errorId = control.dataset.adminErrorId;
    if (errorId) {
      const describedBy = (control.getAttribute("aria-describedby") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .filter((id) => id !== errorId);
      if (describedBy.length) control.setAttribute("aria-describedby", describedBy.join(" "));
      else control.removeAttribute("aria-describedby");
    }
    control.removeAttribute("aria-invalid");
    delete control.dataset.adminErrorBound;
    delete control.dataset.adminErrorId;
  });

  root.querySelectorAll<HTMLElement>("[data-field-error='true']").forEach((error, index) => {
    if (!error.id) error.id = `admin-field-error-${index + 1}`;
    error.setAttribute("role", "alert");
    error.setAttribute("aria-live", "assertive");
    error.setAttribute("aria-atomic", "true");

    const label = error.closest("label");
    const fieldset = error.closest("fieldset");
    const controls = label
      ? Array.from(label.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)).slice(0, 1)
      : fieldset
        ? Array.from(fieldset.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))
        : [];

    controls.forEach((control) => {
      control.setAttribute("aria-invalid", "true");
      const describedBy = new Set(
        (control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean),
      );
      describedBy.add(error.id);
      control.setAttribute("aria-describedby", Array.from(describedBy).join(" "));
      control.dataset.adminErrorBound = "true";
      control.dataset.adminErrorId = error.id;
    });
  });
}

export function AdminFormAccessibility() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".admin-content");
    if (!root) return;

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => bindValidationMessages(root));
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return null;
}
