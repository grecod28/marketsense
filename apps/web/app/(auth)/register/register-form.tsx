"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRegister } from "@/hooks/use-auth";
import { authErrorMessage } from "@/lib/api/errors";
import {
  normalizeRegister,
  registerSchema,
  type RegisterValues,
} from "@/lib/schemas/auth";

export function RegisterForm() {
  const router = useRouter();
  const registerMutation = useRegister();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerMutation.mutateAsync(normalizeRegister(values));
      router.replace("/dashboard");
      router.refresh();
    } catch {
      // The mutation state renders the error below the form.
    }
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Crear cuenta</CardTitle>
        <CardDescription>
          Empezá a usar MarketSense en menos de un minuto.
        </CardDescription>
      </CardHeader>

      <form onSubmit={onSubmit} noValidate>
        <CardContent className="grid gap-4">
          <Field
            label="Nombre"
            htmlFor="register-name"
            error={errors.name?.message}
          >
            <Input
              id="register-name"
              type="text"
              autoComplete="name"
              placeholder="Tu nombre"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              {...register("name")}
            />
          </Field>

          <Field
            label="Correo electrónico"
            htmlFor="register-email"
            error={errors.email?.message}
          >
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="vos@ejemplo.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={
                errors.email ? "register-email-error" : undefined
              }
              {...register("email")}
            />
          </Field>

          <Field
            label="Contraseña"
            htmlFor="register-password"
            error={errors.password?.message}
            hint="Al menos 8 caracteres, con mayúscula, minúscula, número y símbolo."
          >
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={
                errors.password
                  ? "register-password-error"
                  : "register-password-hint"
              }
              {...register("password")}
            />
          </Field>

          {registerMutation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {authErrorMessage(registerMutation.error)}
            </p>
          ) : null}
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button
            type="submit"
            className="w-full"
            disabled={registerMutation.isPending}
          >
            {registerMutation.isPending ? "Creando cuenta…" : "Crear cuenta"}
          </Button>

          <p className="text-sm text-muted-foreground">
            ¿Ya tenés cuenta?{" "}
            <Link
              href="/login"
              className="text-primary underline-offset-4 hover:underline"
            >
              Iniciar sesión
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
