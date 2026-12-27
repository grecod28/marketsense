import { z } from "zod";

const email = z
  .string()
  .trim()
  .email("Ingresá un correo válido.")
  .max(320, "El correo no puede superar los 320 caracteres.");

const password = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres.")
  .max(120, "La contraseña no puede superar los 120 caracteres.")
  .regex(/[A-Z]/, "La contraseña debe incluir al menos una mayúscula.")
  .regex(/[a-z]/, "La contraseña debe incluir al menos una minúscula.")
  .regex(/[0-9]/, "La contraseña debe incluir al menos un número.")
  .regex(/[^A-Za-z0-9]/, "La contraseña debe incluir al menos un símbolo.");

// Login only checks that both fields are present. Email format and password
// strength requirements belong to registration; login failures should stay
// generic and must not reveal those rules.
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Ingresá tu correo electrónico."),
  password: z.string().min(1, "Ingresá tu contraseña."),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(56, "El nombre no puede superar los 56 caracteres."),
  email,
  password,
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;

/**
 * The API normalizes e-mail before storing it; doing the same here keeps the
 * signed-in user matching the one stored in the database.
 */
export function normalizeLogin(values: LoginValues): LoginValues {
  return { ...values, email: values.email.trim().toLowerCase() };
}

export function normalizeRegister(values: RegisterValues): RegisterValues {
  return { ...values, email: values.email.trim().toLowerCase() };
}
