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
import StatusBadge from './StatusBadge';

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  client: {
    name: string;
  };
}

interface DeleteInvoiceDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  invoice: Invoice | null;
}

export default function DeleteInvoiceDialog({
  open,
  onClose,
  onConfirm,
  invoice,
}: DeleteInvoiceDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    if (!invoice) return;

    setLoading(true);
    setError('');

    try {
      await onConfirm();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete invoice');
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    if (loading) return;
    setError('');
    onClose();
  }

  if (!invoice) return null;

  const isPaid = invoice.status === 'PAID';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <DialogTitle>Delete Invoice</DialogTitle>
          </div>
          <DialogDescription className="pt-3">
            {isPaid ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{invoice.invoiceNumber}</span>
                  <StatusBadge status={invoice.status} />
                </div>
                <p className="text-red-600 font-medium">
                  This invoice has been marked as PAID
                </p>
                <p>
                  You cannot delete a paid invoice. Consider cancelling it
                  instead.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="font-medium text-gray-900">
                    Invoice: {invoice.invoiceNumber}
                  </p>
                  <p className="text-sm text-gray-600">
                    Client: {invoice.client.name}
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={invoice.status} />
                  </div>
                </div>
                <p>
                  Are you sure you want to delete this invoice? This action
                  cannot be undone.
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
          {!isPaid && (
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
                'Delete Invoice'
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}