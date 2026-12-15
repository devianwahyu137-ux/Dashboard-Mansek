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
    <Card className="w-full max-w-md border-border shadow-sm">
      <CardHeader className="space-y-2 border-b border-border/70 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-navy text-sm font-bold tracking-wider text-brand-gold border border-brand-gold/40">
            A3
          </div>
          <div>
            <CardTitle className="text-lg">Masuk ke AREA 3</CardTitle>
            <CardDescription>Performance &amp; Rewards Hub</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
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
              className="h-11"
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
                className="h-11 pr-11"
                placeholder="Masukkan kata sandi akun Anda"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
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

          <Button type="submit" className="min-h-11 w-full" disabled={isPending}>
            <Lock className="h-4 w-4" />
            <span>{isPending ? 'Memverifikasi Sesi...' : 'Masuk ke Workspace'}</span>
          </Button>

          <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/45 p-3 text-xs leading-5 text-muted-foreground">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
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
