import { FormStatus } from "@/modules/auth/components/form-status";

type ForgotPasswordFormStatusProps = Readonly<{
  error: string | null;
  message: string | null;
}>;

export function ForgotPasswordFormStatus({ error, message }: ForgotPasswordFormStatusProps) {
  return (
    <>
      <FormStatus message={error} />
      <FormStatus message={message} tone="success" />
    </>
  );
}
