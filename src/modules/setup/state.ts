import { cache } from "react";

import { prisma } from "@/lib/db";

export type AppSetupStatus = Readonly<{
  complete: boolean;
  completedAt: Date | null;
  installationId: string | null;
}>;

const readAppSetupStatus = cache(async (): Promise<AppSetupStatus> => {
  const row = await prisma.appSetup.findUnique({
    where: { id: "default" },
    select: { completedAt: true, installationId: true },
  });

  return {
    complete: Boolean(row?.completedAt),
    completedAt: row?.completedAt ?? null,
    installationId: row?.installationId ?? null,
  };
});

export async function getAppSetupStatus(): Promise<AppSetupStatus> {
  return readAppSetupStatus();
}

export function isSetupTokenConfigured() {
  return Boolean(process.env.APP_SETUP_TOKEN?.trim());
}
