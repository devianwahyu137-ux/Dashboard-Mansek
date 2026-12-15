import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LoginForm } from '@/features/auth/components/login-form';

vi.mock('@/features/auth/actions', () => ({
  signInWithPasswordAction: vi.fn().mockResolvedValue({ error: 'Mock auth error' }),
}));

describe('LoginForm component', () => {
  it('renders accessible Indonesian login inputs without public sign-up links', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText(/Email Korporat/i)).toBeTruthy();
    expect(screen.getByLabelText(/^Kata Sandi$/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Masuk ke Workspace/i })).toBeTruthy();
    expect(screen.getByText(/Registrasi publik dinonaktifkan/i)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Daftar|Register|Sign up/i })).toBeNull();
  });

  it('shows validation errors on empty submission', async () => {
    render(<LoginForm />);

    fireEvent.click(screen.getByRole('button', { name: /Masuk ke Workspace/i }));

    await waitFor(() => {
      expect(screen.getByText(/Email wajib diisi/i)).toBeTruthy();
      expect(screen.getByText(/Kata sandi minimal 6 karakter/i)).toBeTruthy();
    });
  });
});
