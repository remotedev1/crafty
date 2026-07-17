"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentAccess, requirePermission, requireSession } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { MODERATION_STATUSES, type ReviewStatusValue } from "@/modules/reviews/constants";
import {
  moderateReview,
  saveCustomerReview,
  withdrawCustomerReview,
} from "@/modules/reviews/repository";
import type { ReviewActionState } from "@/modules/reviews/types";
import { parseReviewFormData, ReviewValidationError } from "@/modules/reviews/validation";
import { dispatchNotificationSafely } from "@/modules/settings/repository";

export async function submitReviewAction(
  productId: string,
  productSlug: string,
  _previousState: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  const access = await getCurrentAccess();
  if (!access) {
    return {
      status: "error",
      message: "Sign in before submitting a product review.",
    };
  }
  try {
    const input = parseReviewFormData(productId, formData);
    await saveCustomerReview(input, { id: access.user.id, email: access.user.email });
    await dispatchNotificationSafely(
      "REVIEW_SUBMITTED",
      { productId, rating: input.rating },
      access.user.id,
    );
  } catch (error) {
    if (error instanceof ReviewValidationError) {
      return { status: "error", message: error.message, fieldErrors: error.fieldErrors };
    }
    console.error("Unable to submit review", error);
    return {
      status: "error",
      message: error instanceof Error ? error.message : "The review could not be submitted.",
    };
  }
  revalidatePath(`/products/${productSlug}`);
  revalidatePath("/account/reviews");
  revalidatePath("/admin/reviews");
  revalidatePath("/admin/reports/reviews");
  return {
    status: "success",
    message: "Your review was submitted and is waiting for administrator approval.",
  };
}

export async function withdrawReviewAction(
  reviewId: string,
  productSlug: string,
  formData: FormData,
) {
  const access = await requireSession("/account/reviews");
  const version = Number(formData.get("version"));
  if (!Number.isSafeInteger(version) || version < 1) redirect("/account/reviews?operation=invalid");
  try {
    await withdrawCustomerReview(reviewId, access.user.id, version);
  } catch (error) {
    console.error("Unable to withdraw review", error);
    redirect("/account/reviews?operation=error");
  }
  revalidatePath(`/products/${productSlug}`);
  revalidatePath("/account/reviews");
  revalidatePath("/admin/reviews");
  redirect("/account/reviews?operation=withdrawn");
}

export async function moderateReviewAction(reviewId: string, formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.reviewsManage, `/admin/reviews/${reviewId}`);
  const statusValue = formData.get("status");
  const status =
    typeof statusValue === "string" &&
    MODERATION_STATUSES.includes(statusValue as (typeof MODERATION_STATUSES)[number])
      ? (statusValue as ReviewStatusValue)
      : null;
  const version = Number(formData.get("version"));
  const noteValue = formData.get("note");
  const note = typeof noteValue === "string" ? noteValue.trim().slice(0, 1000) : "";
  if (!status || !Number.isSafeInteger(version) || version < 1) {
    redirect(`/admin/reviews/${reviewId}?operation=invalid`);
  }
  try {
    await moderateReview({
      reviewId,
      status,
      version,
      actorId: access.user.id,
      ...(note ? { note } : {}),
    });
  } catch (error) {
    console.error("Unable to moderate review", error);
    redirect(`/admin/reviews/${reviewId}?operation=error`);
  }
  revalidatePath("/admin/reviews");
  revalidatePath(`/admin/reviews/${reviewId}`);
  revalidatePath("/admin/reports/reviews");
  redirect(`/admin/reviews/${reviewId}?operation=saved`);
}
