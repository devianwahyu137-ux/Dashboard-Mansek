'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Shield } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import { signInWithPasswordAction } from '@/features/auth/actions';
import { type LoginInput, loginSchema } from '@/features/auth/schemas';

interface LoginFormProps {
  nextPath?: string;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      next: nextPath,
    },
  });

  function onSubmit(values: LoginInput) {
    setServerError(null);
    startTransition(async () => {
      try {
        const result = await signInWithPasswordAction({
          ...values,
          next: nextPath,
        });
        if (result?.error) {
          setServerError(result.error);
        }
      } catch {
        setServerError('Terjadi gangguan saat memproses login. Silakan coba lagi.');
      }
    });
  }

  return (
    <Card variant="elevated" className="w-full max-w-md">
      <CardHeader className="space-y-2 border-b border-border/80 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-brand-navy text-xs font-bold tracking-wider text-brand-gold">
            A3
          </div>
          <div>
            <h2 className="text-lg leading-snug font-semibold tracking-[-0.01em] text-foreground">
              Masuk ke AREA 3
            </h2>
            <CardDescription>Performance &amp; Rewards Hub</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? <StateBanner tone="error" description={serverError} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email Korporat / Terdaftar</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nama.pengguna@area3-demo.invalid"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              {...register('email')}
            />
            {errors.email ? (
              <p id="login-email-error" className="text-xs text-destructive" role="alert">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Kata Sandi</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="pr-11"
                placeholder="Masukkan kata sandi akun Anda"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-r-lg cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password ? (
              <p id="login-password-error" className="text-xs text-destructive" role="alert">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{isPending ? 'Memverifikasi Sesi...' : 'Masuk ke Portal'}</span>
          </Button>

          <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-elevated/70 p-3 text-xs leading-5 text-muted-foreground">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
            <span>
              Akses bersifat undangan atau dikelola oleh Administrator Area 3. Registrasi publik
              dinonaktifkan.
            </span>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
