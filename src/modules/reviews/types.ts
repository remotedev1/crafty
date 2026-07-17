import type { ReviewStatusValue } from "@/modules/reviews/constants";

export type ReviewImageInput = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  mimeType?: string;
  sizeBytes?: number;
}>;

export type ReviewImage = ReviewImageInput & Readonly<{ id: string; position: number }>;

export type ReviewFormInput = Readonly<{
  productId: string;
  displayName: string;
  rating: number;
  title: string;
  body: string;
  images: readonly ReviewImageInput[];
  version?: number;
}>;

export type ReviewActionState = Readonly<{
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export type PublicReview = Readonly<{
  id: string;
  displayName: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  publishedAt: Date;
  images: readonly ReviewImage[];
}>;

export type ProductReviewSummary = Readonly<{
  averageRating: number;
  reviewCount: number;
  distribution: Readonly<Record<1 | 2 | 3 | 4 | 5, number>>;
}>;

export type PublicReviewData = Readonly<{
  summary: ProductReviewSummary;
  reviews: readonly PublicReview[];
}>;

export type CustomerReviewRecord = Readonly<{
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  displayName: string;
  rating: number;
  title: string;
  body: string;
  status: ReviewStatusValue;
  verifiedPurchase: boolean;
  moderationNote: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  images: readonly ReviewImage[];
}>;

export type AdminReviewListItem = Readonly<{
  id: string;
  productName: string;
  productSlug: string;
  reviewerName: string;
  reviewerEmail: string;
  rating: number;
  title: string;
  status: ReviewStatusValue;
  verifiedPurchase: boolean;
  createdAt: Date;
  updatedAt: Date;
}>;

export type ReviewModerationEvent = Readonly<{
  id: string;
  type: string;
  previousStatus: ReviewStatusValue | null;
  newStatus: ReviewStatusValue | null;
  note: string | null;
  actorName: string | null;
  createdAt: Date;
}>;

export type AdminReviewDetail = CustomerReviewRecord &
  Readonly<{
    reviewerName: string;
    reviewerEmail: string;
    moderatedByName: string | null;
    moderatedAt: Date | null;
    events: readonly ReviewModerationEvent[];
  }>;
