import { Transform } from 'class-transformer';
import { IsString, MinLength } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') {
    return value;
  }
  return value.trim().toLowerCase();
};

export class LoginDto {
  @Transform(normalizeEmail)
  @IsString({ message: 'Ingresá tu correo electrónico.' })
  @MinLength(1, { message: 'Ingresá tu correo electrónico.' })
  email: string;

  @IsString({ message: 'Ingresá tu contraseña.' })
  @MinLength(1, { message: 'Ingresá tu contraseña.' })
  password: string;
}
