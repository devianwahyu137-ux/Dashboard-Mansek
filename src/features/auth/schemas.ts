import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email wajib diisi').email('Format email korporat tidak valid'),
  password: z
    .string()
    .min(6, 'Kata sandi minimal 6 karakter')
    .max(128, 'Kata sandi maksimal 128 karakter'),
  next: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
