'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Lock, Shield } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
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
            <CardTitle className="text-lg">Masuk ke AREA 3</CardTitle>
            <CardDescription>Performance &amp; Rewards Hub</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive-surface p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email Korporat / Terdaftar</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nama.pengguna@area3-demo.invalid"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-destructive" role="alert">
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
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password ? (
              <p className="text-xs text-destructive" role="alert">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            <Lock className="h-4 w-4" />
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
