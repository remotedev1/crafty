"use client";

import type { ComponentType, SVGProps } from "react";

import {
  AuditIcon,
  CategoryIcon,
  CollectionIcon,
  ColorIcon,
  DashboardIcon,
  EnquiryIcon,
  ImportIcon,
  InventoryIcon,
  LabelIcon,
  MaterialIcon,
  ProductIcon,
  ReportIcon,
  ReviewIcon,
  SalesIcon,
  SeoIcon,
  SettingsIcon,
  TagIcon,
  UsersIcon,
} from "@/components/icons";
import type { AdminIconName } from "@/config/admin-navigation";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

const iconMap = {
  dashboard: DashboardIcon,
  documentation: ReportIcon,
  products: ProductIcon,
  categories: CategoryIcon,
  collections: CollectionIcon,
  materials: MaterialIcon,
  colors: ColorIcon,
  tags: TagIcon,
  labels: LabelIcon,
  imports: ImportIcon,
  inventory: InventoryIcon,
  enquiries: EnquiryIcon,
  orders: SalesIcon,
  sales: SalesIcon,
  reviews: ReviewIcon,
  reports: ReportIcon,
  analytics: ReportIcon,
  users: UsersIcon,
  audit: AuditIcon,
  seo: SeoIcon,
  settings: SettingsIcon,
  media: CollectionIcon,
} satisfies Record<AdminIconName, IconComponent>;

type AdminNavIconProps = {
  name: AdminIconName;
  className?: string;
};

export function AdminNavIcon({ name, className }: AdminNavIconProps) {
  const Icon = iconMap[name];

  return <Icon className={className} aria-hidden="true" />;
}
