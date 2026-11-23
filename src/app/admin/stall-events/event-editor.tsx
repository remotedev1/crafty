"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { saveStallEvent, deleteStallEvent } from "./actions";
import { EventGalleryEditor } from "./event-gallery-editor";

export type EditableStallEvent = {
  id: string;
  title: string;
  description: string;
  status: string;
  venue: string | null;
  city: string | null;
  address: string | null;
  mapsUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
  stallNumber: string | null;
  images: { src: string; alt: string }[];
};

function toLocalDateTime(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toUtc(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : date.toISOString();
}

export function EventEditor({ event }: Readonly<{ event?: EditableStallEvent }>) {
  const [status, setStatus] = useState(event?.status ?? "DRAFT");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [title, setTitle] = useState(event?.title ?? "");
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [mediaUploading, setMediaUploading] = useState(false);
  useEffect(() => {
    setStart(toLocalDateTime(event?.startsAt ?? null));
    setEnd(toLocalDateTime(event?.endsAt ?? null));
  }, [event?.startsAt, event?.endsAt]);
  const field = "min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-focus";
  function confirmPublish(eventForm: FormEvent<HTMLFormElement>) {
    if (status !== "PUBLISHED" || event?.status === "PUBLISHED") return;
    if (!window.confirm("Publish this market on the public homepage now? Check the event date, venue, photos and address first.")) {
      eventForm.preventDefault();
    }
  }
  return (
    <form action={saveStallEvent} onSubmit={confirmPublish} className="grid gap-5 rounded-2xl border border-border bg-surface-muted p-4 text-foreground shadow-sm sm:p-6 lg:grid-cols-2">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <label className="grid gap-1 text-sm font-semibold">Event title
        <input name="title" required minLength={3} maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="Handmade jewellery at the craft market" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Publication state
        <select name="status" value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
          <option value="DRAFT">Draft — private</option>
          <option value="PUBLISHED">Published — visible to visitors</option>
          <option value="CANCELLED">Cancelled — hidden from storefront</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold lg:col-span-2">About the event
        <textarea name="description" required minLength={10} maxLength={5000} rows={4} defaultValue={event?.description} className={field} placeholder="Tell visitors what they can see and experience at your stall…" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Venue
        <input name="venue" value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={200} className={field} placeholder="Exhibition ground or market name" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">City
        <input name="city" maxLength={120} defaultValue={event?.city ?? ""} className={field} placeholder="Mysuru" />
      </label>
      <label className="grid gap-1 text-sm font-semibold lg:col-span-2">Full address
        <input name="address" maxLength={500} defaultValue={event?.address ?? ""} className={field} placeholder="Location visitors can use to find the stall" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Start time (your device's timezone)
        <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
        <input type="hidden" name="startsAt" value={toUtc(start)} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">End time (your device's timezone)
        <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
        <input type="hidden" name="endsAt" value={toUtc(end)} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Stall number (optional)
        <input name="stallNumber" maxLength={80} defaultValue={event?.stallNumber ?? ""} className={field} placeholder="B12" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Google Maps directions URL
        <input name="mapsUrl" type="url" maxLength={2048} defaultValue={event?.mapsUrl ?? ""} className={field} placeholder="https://maps.app.goo.gl/…" />
      </label>
      <EventGalleryEditor initialImages={event?.images ?? []} onUploadingChange={setMediaUploading} />
      <div className="flex flex-wrap items-center gap-4 lg:col-span-2">
        <EventSaveButton editing={Boolean(event)} disabled={mediaUploading} />
        <p className="max-w-lg text-xs leading-6 text-muted-foreground">Publishing requires a start date, venue and at least one image. Save uploaded photos to keep your gallery changes.</p>
      </div>
    </form>
  );
}

function EventSaveButton({ editing, disabled }: Readonly<{ editing: boolean; disabled: boolean }>) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending || disabled} className="min-h-12 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-60">
    {pending ? "Saving event…" : disabled ? "Finish uploading…" : editing ? "Save event changes" : "Create event"}
  </button>;
}

export function EventDeleteForm({ id, title }: Readonly<{ id: string; title: string }>) {
  return (
    <form action={deleteStallEvent} onSubmit={(e) => {
      if (!window.confirm(`Permanently delete “${title}” and its appreciation reactions? This cannot be undone.`)) e.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="min-h-11 rounded-lg border border-danger/40 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger-soft">Delete event permanently</button>
    </form>
  );
}
