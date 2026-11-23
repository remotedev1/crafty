import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateCommerceSettingsAction } from "@/modules/commerce/actions";
import { getCommerceSettings } from "@/modules/commerce/repository";
import { listPaymentProviders } from "@/modules/commerce/providers";
export default async function CommerceSettingsPage() {
  await requirePermission(PERMISSIONS.settingsManage, "/admin/settings/commerce");
  const settings = await getCommerceSettings();
  const providers = listPaymentProviders();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Settings"
        title="Online commerce"
        description="Enable checkout, configure shipping and tax calculations, and select installed payment providers."
      />
      <form
        action={updateCommerceSettingsAction}
        className="max-w-3xl space-y-6 rounded-2xl border bg-surface p-6"
      >
        <input type="hidden" name="version" value={settings.version} />
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="onlineStoreEnabled"
            defaultChecked={settings.onlineStoreEnabled}
            className="mt-1"
          />
          <span>
            <strong>Enable online store</strong>
            <span className="mt-1 block text-sm text-muted-foreground">
              Customers can add stocked variants to a bag and check out after signing in.
            </span>
          </span>
        </label>
        <div className="rounded-xl border p-4">
          <h2 className="font-semibold">Payment providers</h2>
          {providers.map((provider) => (
            <label key={provider.key} className="mt-4 flex items-center justify-between gap-3">
              <span>
                <strong>{provider.displayName}</strong>
                <span className="ml-2 text-xs text-muted-foreground">
                  {provider.configured ? "Configured" : "Missing environment credentials"}
                </span>
              </span>
              <input
                type="checkbox"
                name={`${provider.key}Enabled`}
                defaultChecked={settings.enabledProviders.includes(provider.key)}
              />
            </label>
          ))}
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            The provider registry is extensible. Add a new adapter under{" "}
            <code>src/modules/commerce/providers</code> without changing order or checkout
            workflows.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            name="flatShippingInPaise"
            label="Flat shipping (paise)"
            value={settings.flatShippingInPaise}
          />
          <Field
            name="freeShippingThresholdPaise"
            label="Free shipping threshold (paise)"
            value={settings.freeShippingThresholdPaise ?? ""}
          />
          <Field name="taxRateBps" label="Tax rate (basis points)" value={settings.taxRateBps} />
          <Field
            name="reservationMinutes"
            label="Reservation minutes"
            value={settings.reservationMinutes}
          />
          <Field
            name="maximumItemQuantity"
            label="Maximum quantity per item"
            value={settings.maximumItemQuantity}
          />
        </div>
        <button className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
          Save commerce settings
        </button>
      </form>
    </div>
  );
}
function Field({
  name,
  label,
  value,
}: Readonly<{ name: string; label: string; value: number | string }>) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <input
        type="number"
        name={name}
        defaultValue={value}
        className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3 font-normal"
      />
    </label>
  );
}
