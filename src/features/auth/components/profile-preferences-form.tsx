'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { updateOwnProfileAction, type ProfileActionState } from '@/features/auth/actions';

interface ProfilePreferencesFormProps {
  initialFullName: string;
  initialLocale: 'id-ID' | 'en-US';
}

export function ProfilePreferencesForm({
  initialFullName,
  initialLocale,
}: ProfilePreferencesFormProps) {
  const [state, action, pending] = useActionState<ProfileActionState, FormData>(
    updateOwnProfileAction,
    { ok: true },
  );
  const [fullName, setFullName] = useState(initialFullName);
  const [preferredLocale, setPreferredLocale] = useState<'id-ID' | 'en-US'>(initialLocale);

  return (
    <form action={action} className="space-y-4">
      {state.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {state.error}
        </div>
      ) : null}
      {state.message ? (
        <div
          className="rounded-md border border-success/30 bg-success-surface px-3 py-2 text-sm text-success"
          role="status"
        >
          {state.message}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="fullName">Nama Tampilan</Label>
          <Input
            id="fullName"
            name="fullName"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            minLength={2}
            maxLength={120}
            className="h-11"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="preferredLocale">Preferensi Format Bahasa / Tanggal</Label>
          <select
            id="preferredLocale"
            name="preferredLocale"
            value={preferredLocale}
            onChange={(event) =>
              setPreferredLocale(event.target.value === 'en-US' ? 'en-US' : 'id-ID')
            }
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="id-ID">Bahasa Indonesia (id-ID · WIB)</option>
            <option value="en-US">English Business (en-US · WIB)</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Simpan Preferensi Profil'}
        </Button>
      </div>
    </form>
  );
}
