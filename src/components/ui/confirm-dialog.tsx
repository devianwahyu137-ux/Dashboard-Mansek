'use client';

import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  destructive = false,
  pending = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !pending) {
          onCancel();
        }
      }}
    >
      <DialogContent showCloseButton={!pending}>
        <DialogHeader>
          <div className="flex items-start gap-3.5 pr-6">
            <div
              className={
                destructive
                  ? 'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-destructive/35 bg-destructive-surface text-destructive'
                  : 'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-accent text-accent-foreground'
              }
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
            </div>
            <div>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="mt-1.5">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {children ? <div className="py-1">{children}</div> : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onCancel}
            disabled={pending}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            className="min-h-11"
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? 'Memproses...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
