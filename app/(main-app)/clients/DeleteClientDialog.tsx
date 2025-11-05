// src/components/clients/DeleteClientDialog.tsx

'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface Client {
  id: string;
  name: string;
  email: string;
  _count?: {
    invoices: number;
  };
}

interface DeleteClientDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  client: Client | null;
}

export default function DeleteClientDialog({
  open,
  onClose,
  onConfirm,
  client,
}: DeleteClientDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    if (!client) return;

    setLoading(true);
    setError('');

    try {
      await onConfirm();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete client');
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    if (loading) return; // Prevent closing while loading
    setError('');
    onClose();
  }

  if (!client) return null;

  const hasInvoices = client._count && client._count.invoices > 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <DialogTitle>Delete Client</DialogTitle>
          </div>
          <DialogDescription className="pt-3">
            {hasInvoices ? (
              <div className="space-y-2">
                <p className="text-red-600 font-medium">
                  This client has {client._count!.invoices} invoice
                  {client._count!.invoices !== 1 ? 's' : ''}
                </p>
                <p>
                  You cannot delete a client with existing invoices. Please
                  delete or reassign all invoices first.
                </p>
              </div>
            ) : (
              <div className="space-y-2 flex flex-wrap gap-1">
                <p>Are you sure you want to delete{' '}</p>
                <span className="font-semibold">{client.name}</span>
                <p>?</p>
                <p className="text-sm text-gray-500">
                  This action cannot be undone. All client information will be
                  permanently removed.
                </p>
              </div>
            )}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </Button>
          {!hasInvoices && (
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Client'
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}