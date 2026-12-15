'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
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
      {state.error ? <StateBanner tone="error" description={state.error} /> : null}
      {state.message ? <StateBanner tone="success" description={state.message} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Nama Tampilan</Label>
          <Input
            id="fullName"
            name="fullName"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            minLength={2}
            maxLength={120}
            required
          />
          <p className="text-xs text-muted-foreground">
            Ditampilkan pada sapaan beranda dan ringkasan aktivitas Anda.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="preferredLocale">Preferensi Format Bahasa &amp; Waktu</Label>
          <Select
            id="preferredLocale"
            name="preferredLocale"
            value={preferredLocale}
            onChange={(event) =>
              setPreferredLocale(event.target.value === 'en-US' ? 'en-US' : 'id-ID')
            }
          >
            <option value="id-ID">Bahasa Indonesia (id-ID · WIB)</option>
            <option value="en-US">English Business (en-US · WIB)</option>
          </Select>
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Simpan Preferensi Profil'}
        </Button>
      </div>
    </form>
  );
}
