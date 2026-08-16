"use server";

import { redirect } from "next/navigation";

import { getAppSetupStatus } from "@/modules/setup/state";
import { completeInitialSetup } from "@/modules/setup/service";
import type { SetupActionState } from "@/modules/setup/types";
import { SetupValidationError } from "@/modules/setup/validation";

export async function completeSetupAction(
  _state: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  if ((await getAppSetupStatus()).complete) redirect("/sign-in");

  try {
    await completeInitialSetup(formData);
  } catch (error) {
    if (error instanceof SetupValidationError) {
      return { status: "error", message: error.message, fieldErrors: error.fieldErrors };
    }
    if (error instanceof Error) {
      const messages: Record<string, string> = {
        SETUP_TOKEN_NOT_CONFIGURED:
          "Set APP_SETUP_TOKEN in the deployment environment before running first-time setup.",
        INVALID_SETUP_TOKEN: "The installation key is invalid.",
        SETUP_IN_PROGRESS: "Another setup attempt is already running. Try again shortly.",
        NON_EMPTY_USER_TABLE:
          "This installer requires an empty user table. Existing users were detected.",
        SETUP_ALREADY_COMPLETE: "Setup has already been completed.",
      };
      return {
        status: "error",
        message:
          messages[error.message] ??
          "Setup could not be completed. Review the server logs and try again.",
      };
    }
    return { status: "error", message: "Setup could not be completed." };
  }

  redirect("/sign-in?setup=1");
}
