import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { operationReturnHref } from "@/modules/admin/operations/query";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateEnquiryAction } from "@/modules/enquiries/actions";
import {
  ENQUIRY_PRIORITIES,
  ENQUIRY_STATUSES,
  enquiryPriorityLabels,
  enquiryStatusLabels,
  enquiryTypeLabels,
} from "@/modules/enquiries/constants";
import {
  EnquiryPriorityBadge,
  EnquiryStatusBadge,
} from "@/modules/enquiries/components/status-badge";
import { getEnquiryDetailById, listAssignableUsers } from "@/modules/enquiries/repository";

export const dynamic = "force-dynamic";

const input =
  "mt-2 min-h-11 w-full rounded-xl border bg-surface px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

function dateTime(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(value)
    : "—";
}

function money(value: number | null) {
  return value == null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value / 100);
}

export default async function EnquiryDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.enquiriesRead, `/admin/enquiries/${id}`);
  const [enquiry, users, query] = await Promise.all([
    getEnquiryDetailById(id),
    listAssignableUsers(),
    searchParams,
  ]);
  if (!enquiry) notFound();
  const operation = typeof query.operation === "string" ? query.operation : "";
  const returnHref = operationReturnHref(query.returnTo, "/admin/enquiries");
  const whatsapp = enquiry.customerPhone
    ? `https://wa.me/${enquiry.customerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${enquiry.customerName}, regarding your Crafty request ${enquiry.referenceNo}: `)}`
    : null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer request"
        title={enquiry.referenceNo}
        description={`${enquiryTypeLabels[enquiry.type]} · submitted ${dateTime(enquiry.createdAt)}`}
        action={
          <Link
            href={returnHref}
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Back to enquiries
          </Link>
        }
      />
      {operation ? (
        <div
          className={`rounded-2xl border p-4 text-sm ${operation === "saved" ? "border-success/25 bg-success-soft text-success" : "border-danger/25 bg-danger-soft text-danger"}`}
        >
          {operation === "saved"
            ? "Enquiry updated and history recorded."
            : "The enquiry could not be updated. Reload and try again."}
        </div>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(22rem,0.75fr)]">
        <div className="space-y-6">
          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <div className="flex flex-wrap items-center gap-3">
              <EnquiryStatusBadge status={enquiry.status} />
              <EnquiryPriorityBadge priority={enquiry.priority} />
              {enquiry.assignedToName ? (
                <span className="text-sm text-muted-foreground">
                  Assigned to {enquiry.assignedToName}
                </span>
              ) : null}
            </div>
            <h2 className="mt-6 font-display text-2xl font-semibold">Customer message</h2>
            {enquiry.subject ? <p className="mt-4 font-bold">{enquiry.subject}</p> : null}
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
              {enquiry.message}
            </p>
          </section>

          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold">Request details</h2>
            <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Customer</dt>
                <dd className="mt-1 font-bold">{enquiry.customerName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-1 font-bold break-all">{enquiry.customerEmail ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="mt-1 font-bold">{enquiry.customerPhone ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Preferred contact</dt>
                <dd className="mt-1 font-bold">{enquiry.contactPreference ?? "Not specified"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Quantity</dt>
                <dd className="mt-1 font-bold">{enquiry.quantity}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Desired by</dt>
                <dd className="mt-1 font-bold">
                  {enquiry.desiredByDate ? dateTime(enquiry.desiredByDate).split(",")[0] : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Product</dt>
                <dd className="mt-1 font-bold">{enquiry.productName ?? "General request"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Variant</dt>
                <dd className="mt-1 font-bold">
                  {enquiry.variantName ? `${enquiry.variantName} · ${enquiry.variantSku}` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Colour</dt>
                <dd className="mt-1 font-bold">{enquiry.preferredColor ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Material</dt>
                <dd className="mt-1 font-bold">{enquiry.preferredMaterial ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Size</dt>
                <dd className="mt-1 font-bold">{enquiry.preferredSize ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Engraving</dt>
                <dd className="mt-1 font-bold">{enquiry.engravingText ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Budget</dt>
                <dd className="mt-1 font-bold">
                  {money(enquiry.budgetMinPaise)} – {money(enquiry.budgetMaxPaise)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Last updated</dt>
                <dd className="mt-1 font-bold">{dateTime(enquiry.updatedAt)}</dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              {enquiry.customerEmail ? (
                <a
                  href={`mailto:${enquiry.customerEmail}?subject=${encodeURIComponent(`Crafty request ${enquiry.referenceNo}`)}`}
                  className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
                >
                  Email customer
                </a>
              ) : null}
              {whatsapp ? (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
                >
                  Open WhatsApp
                </a>
              ) : null}
              {enquiry.productId ? (
                <Link
                  href={`/admin/products/${enquiry.productId}`}
                  className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
                >
                  View product
                </Link>
              ) : null}
              <a
                href={`/requests/${enquiry.trackingToken}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
              >
                Open customer tracker
              </a>
            </div>
          </section>

          {enquiry.attachments.length ? (
            <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
              <h2 className="font-display text-2xl font-semibold">Reference images</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {enquiry.attachments.map((attachment) => (
                  <a
                    key={attachment.id}
                    href={attachment.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-2xl border bg-surface-muted"
                  >
                    {/* ImageKit host can be customised by the account. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={attachment.thumbnailUrl || attachment.url}
                      alt="Customer reference"
                      className="aspect-square w-full object-cover transition group-hover:scale-[1.02]"
                    />
                    <p className="truncate p-3 text-xs font-bold">{attachment.name}</p>
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
            <h2 className="font-display text-2xl font-semibold">Activity history</h2>
            <div className="mt-6 divide-y">
              {enquiry.events.map((event) => (
                <article key={event.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold">{event.type.replaceAll("_", " ").toLowerCase()}</p>
                    <time className="text-xs text-muted-foreground">
                      {dateTime(event.createdAt)}
                    </time>
                  </div>
                  {event.previousStatus && event.newStatus ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {enquiryStatusLabels[event.previousStatus]} →{" "}
                      {enquiryStatusLabels[event.newStatus]}
                    </p>
                  ) : null}
                  {event.note ? (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{event.note}</p>
                  ) : null}
                  {event.actorName ? (
                    <p className="mt-1 text-xs text-muted-foreground">By {event.actorName}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="xl:sticky xl:top-24 xl:h-fit">
          <form
            action={updateEnquiryAction.bind(null, enquiry.id)}
            className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7"
          >
            <input type="hidden" name="version" value={enquiry.version} />
            <h2 className="font-display text-2xl font-semibold">Manage request</h2>
            <div className="mt-6 space-y-5">
              <label className="block text-sm font-bold">
                Status
                <select name="status" defaultValue={enquiry.status} className={input}>
                  {ENQUIRY_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {enquiryStatusLabels[status]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-bold">
                Priority
                <select name="priority" defaultValue={enquiry.priority} className={input}>
                  {ENQUIRY_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {enquiryPriorityLabels[priority]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-bold">
                Assigned to
                <select
                  name="assignedToId"
                  defaultValue={enquiry.assignedToId ?? ""}
                  className={input}
                >
                  <option value="">Unassigned</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} · {user.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-bold">
                Internal notes
                <textarea
                  name="adminNotes"
                  defaultValue={enquiry.adminNotes ?? ""}
                  maxLength={5000}
                  rows={6}
                  className={`${input} resize-y py-3`}
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Never visible on the customer tracking page.
                </span>
              </label>
              <label className="block text-sm font-bold">
                Activity note
                <textarea
                  name="note"
                  maxLength={2000}
                  rows={4}
                  placeholder="What changed or what was discussed?"
                  className={`${input} resize-y py-3`}
                />
              </label>
              <button className="min-h-11 w-full rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-95">
                Save changes
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
