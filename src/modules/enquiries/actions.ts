"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAccess, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  ENQUIRY_PRIORITIES,
  ENQUIRY_STATUSES,
  type EnquiryPriorityValue,
  type EnquiryStatusValue,
} from "@/modules/enquiries/constants";
import { consumeEnquiryRateLimit } from "@/modules/enquiries/rate-limit";
import { createEnquiry, updateEnquiry } from "@/modules/enquiries/repository";
import type { EnquiryActionState } from "@/modules/enquiries/types";
import { EnquiryValidationError, parseEnquiryFormData } from "@/modules/enquiries/validation";
import { dispatchNotificationSafely } from "@/modules/settings/repository";

function requestIp(headerList: Headers): string {
  return (
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function submitEnquiryAction(
  _previousState: EnquiryActionState,
  formData: FormData,
): Promise<EnquiryActionState> {
  const headerList = await headers();
  const ipAddress = requestIp(headerList);
  if (!(await consumeEnquiryRateLimit(`submit:${ipAddress}`, { limit: 6, windowMs: 15 * 60 * 1000 }))) {
    return {
      status: "error",
      message: "Too many requests were submitted. Please wait a few minutes and try again.",
    };
  }
  const access = await getCurrentAccess();
  let result: Awaited<ReturnType<typeof createEnquiry>>;
  try {
    const input = parseEnquiryFormData(formData);
    const userAgent = headerList.get("user-agent")?.slice(0, 500);
    result = await createEnquiry(input, {
      ...(access ? { userId: access.user.id } : {}),
      ipAddress,
      ...(userAgent ? { userAgent } : {}),
    });
  } catch (error) {
    if (error instanceof EnquiryValidationError) {
      return { status: "error", message: error.message, fieldErrors: error.fieldErrors };
    }
    console.error("Unable to create enquiry", error);
    return {
      status: "error",
      message: error instanceof Error ? error.message : "The request could not be submitted.",
    };
  }
  await dispatchNotificationSafely(
    "ENQUIRY_RECEIVED",
    { referenceNo: result.referenceNo },
    access?.user.id,
  );
  revalidatePath("/account/requests");
  revalidatePath("/admin/enquiries");
  redirect(
    `/enquiries/submitted?reference=${encodeURIComponent(result.referenceNo)}&token=${encodeURIComponent(result.trackingToken)}`,
  );
}

function enumValue<T extends readonly string[]>(
  formData: FormData,
  key: string,
  values: T,
): T[number] | null {
  const value = formData.get(key);
  return typeof value === "string" && values.includes(value) ? (value as T[number]) : null;
}

export async function updateEnquiryAction(enquiryId: string, formData: FormData): Promise<void> {
  const access = await requirePermission(
    PERMISSIONS.enquiriesManage,
    `/admin/enquiries/${enquiryId}`,
  );
  const status = enumValue(formData, "status", ENQUIRY_STATUSES) as EnquiryStatusValue | null;
  const priority = enumValue(
    formData,
    "priority",
    ENQUIRY_PRIORITIES,
  ) as EnquiryPriorityValue | null;
  const version = Number(formData.get("version"));
  if (!status || !priority || !Number.isSafeInteger(version) || version < 1) {
    redirect(`/admin/enquiries/${enquiryId}?operation=invalid`);
  }
  try {
    const assignedToId =
      typeof formData.get("assignedToId") === "string"
        ? String(formData.get("assignedToId")).trim()
        : "";
    const adminNotes =
      typeof formData.get("adminNotes") === "string"
        ? String(formData.get("adminNotes")).trim().slice(0, 5000)
        : "";
    const note =
      typeof formData.get("note") === "string"
        ? String(formData.get("note")).trim().slice(0, 2000)
        : "";
    await updateEnquiry(
      enquiryId,
      {
        status,
        priority,
        version,
        ...(assignedToId ? { assignedToId } : {}),
        ...(adminNotes ? { adminNotes } : {}),
        ...(note ? { note } : {}),
      },
      access.user.id,
    );
  } catch (error) {
    console.error("Unable to update enquiry", error);
    redirect(`/admin/enquiries/${enquiryId}?operation=error`);
  }
  revalidatePath("/admin/enquiries");
  revalidatePath(`/admin/enquiries/${enquiryId}`);
  revalidatePath("/account/requests");
  redirect(`/admin/enquiries/${enquiryId}?operation=saved`);
}
