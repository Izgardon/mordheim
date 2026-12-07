// components
import { Button } from "@components/button";
import { AuthFormError, DisplayNameField, EmailField } from "../AuthField";
import { PasswordField } from "../PasswordInput";

// types
import type { RegisterFormState } from "../../hooks/use-auth-forms";

type RegisterFormProps = {
  form: RegisterFormState;
  error: string;
};

/** Sign-up; a refusal of one field shows under it, the rest under the form (BUG-171). */
export function RegisterForm({ form, error }: RegisterFormProps) {
  return (
    <form className="flex flex-col gap-5" onSubmit={form.submit}>
      <DisplayNameField
        value={form.values.name}
        onChange={(name) => form.setField("name", name)}
        error={form.errors.name}
      />
      <EmailField
        value={form.values.email}
        onChange={(email) => form.setField("email", email)}
        error={form.errors.email}
      />
      <PasswordField
        label="Password"
        value={form.values.password}
        onChange={(password) => form.setField("password", password)}
        autoComplete="new-password"
        showRules
        error={form.errors.password}
      />
      <AuthFormError message={error} />
      <Button type="submit" className="h-12 w-full text-[15px]" disabled={form.isSubmitting}>
        {form.isSubmitting ? "Creating account…" : "Create my account"}
      </Button>
    </form>
  );
}
