import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { EventDeleteForm, EventEditor, type EditableStallEvent } from "./event-editor";

function imagesFromJson(value: unknown): EditableStallEvent["images"] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null || !("src" in item) || !("alt" in item)) return [];
    return typeof item.src === "string" && typeof item.alt === "string" ? [{ src: item.src, alt: item.alt }] : [];
  });
}

export default async function StallEventsAdminPage() {
  await requirePermission(PERMISSIONS.settingsManage, "/admin/stall-events");
  const events = await prisma.stallEvent.findMany({
    orderBy: { createdAt: "desc" }, take: 100,
    include: { _count: { select: { reactions: true } } },
  });
  const stats = {
    published: events.filter((event) => event.status === "PUBLISHED").length,
    drafts: events.filter((event) => event.status === "DRAFT").length,
    reactions: events.reduce((total, event) => total + event._count.reactions, 0),
  };
  return (
    <div className="space-y-8 pb-16">
      <header className="rounded-3xl border border-border bg-primary-soft p-6 text-foreground shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Crafty · Moments & markets</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-5xl">Public stall events</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">Create a private draft, upload your stall photographs, arrange the gallery and publish your confirmed market event to the homepage.</p>
      </header>
      <div className="grid grid-cols-3 gap-3 sm:gap-5" aria-label="Event overview">
        {[
          { label: "Published", value: stats.published },
          { label: "Drafts", value: stats.drafts },
          { label: "Appreciations", value: stats.reactions },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
            <p className="text-[.64rem] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
            <p className="mt-2 font-serif text-3xl text-foreground sm:text-4xl">{value}</p>
          </div>
        ))}
      </div>
      <details className="rounded-2xl border border-border bg-surface p-4 sm:p-6" open={events.length === 0}>
        <summary className="cursor-pointer text-lg font-semibold text-foreground">+ Create a stall event</summary>
        <div className="mt-5"><EventEditor /></div>
      </details>
      <section className="space-y-4" aria-labelledby="all-market-events">
        <h2 id="all-market-events" className="font-serif text-2xl text-foreground sm:text-3xl">Your events <span className="text-base text-muted-foreground">({events.length})</span></h2>
        {events.length === 0 ? <p className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">No events created yet. Start with a draft above.</p> : null}
        {events.map((event) => {
          const editable: EditableStallEvent = {
            id: event.id, title: event.title, description: event.description, status: event.status,
            venue: event.venue, city: event.city, address: event.address, mapsUrl: event.mapsUrl,
            startsAt: event.startsAt?.toISOString() ?? null, endsAt: event.endsAt?.toISOString() ?? null,
            stallNumber: event.stallNumber, images: imagesFromJson(event.images),
          };
          return (
            <details key={event.id} className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
              <summary className="cursor-pointer list-inside text-base font-semibold text-foreground sm:text-lg">
                {event.title}
                <span className="ml-3 inline-block rounded-full bg-primary-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">{event.status}</span>
                <span className="ml-3 inline-block text-xs font-normal text-muted-foreground">{editable.images.length} photos · {event._count.reactions} thumbs-up</span>
              </summary>
              <div className="mt-5 space-y-4">
                <EventEditor event={editable} />
                <EventDeleteForm id={event.id} title={event.title} />
              </div>
            </details>
          );
        })}
      </section>
    </div>
  );
}
