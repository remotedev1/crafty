export type SetupActionState = Readonly<{
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}>;

export const initialSetupActionState: SetupActionState = { status: "idle" };
