// src/components/invoices/InvoiceForm.tsx

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Loader2, Plus, Trash2, Calculator } from 'lucide-react';
import { formatCurrency, calculateInvoiceTotals } from '@/lib/utils';

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"


const invoiceItemSchema = z.object({
  description: z.string().min(1, 'Description is required').max(500),
  quantity: z.coerce.number().int().positive('Quantity must be positive'),
  unitPrice: z.coerce.number().positive('Unit price must be positive'),
});

const invoiceSchema = z.object({
  clientId: z.string().min(1, 'Please select a client'),
  dueDate: z.date().min(new Date(), 'Due date is required'),
  notes: z.string().max(1000).optional(),
  items: z.array(invoiceItemSchema).min(1, 'At least one item is required'),
  taxRate: z.coerce.number().min(0).default(0),
});

type InvoiceFormData = z.infer<typeof invoiceSchema>;

interface InvoiceFormProps {
  clients: Array<{ id: string; name: string; email: string }>;
  preselectedClientId?: string;
  invoice?: any; // For editing
}

export default function InvoiceForm({
  clients,
  preselectedClientId,
  invoice,
}: InvoiceFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  // Get minimum due date (today)
  const today = new Date().toISOString().split('T')[0];

  const form = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceSchema) as any,
    defaultValues: invoice
      ? {
          clientId: invoice.clientId,
          dueDate: new Date(invoice.dueDate),
          notes: invoice.notes || '',
          items: invoice.items.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
          })),
          taxRate: Number(invoice.subtotal) / Number(invoice.tax) || 0,
        }
      : {
          clientId: preselectedClientId || '',
          dueDate: undefined,
          notes: '',
          items: [{ description: '', quantity: 1, unitPrice: 0 }],
          taxRate: 0,
        },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  // Watch items and tax rate for live totals calculation
  const watchedItems = form.watch('items');
  const watchedTaxRate = form.watch('taxRate');

  // Calculate totals
  const totals = calculateInvoiceTotals(
    watchedItems.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitPrice: Number(item.unitPrice) || 0,
    })),
    Number(watchedTaxRate) || 0
  );

  async function onSubmit(data: InvoiceFormData) {
    setLoading(true);
    setError('');

    try {
      const url = invoice ? `/api/invoices/${invoice.id}` : '/api/invoices';
      const method = invoice ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save invoice');
      }

      const result = await response.json();
      router.push(`/invoices/${result.data.id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function addItem() {
    append({ description: '', quantity: 1, unitPrice: 0 });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
            {error}
          </div>
        )}

        {/* Client & Due Date */}
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Invoice Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Client Select */}
            <FormField
              control={form.control}
              name="clientId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Client *</FormLabel>
                  <FormControl>
                    <Select onValueChange={field.onChange} value={field.value}>
                        <SelectTrigger className='w-full'>
                            <SelectValue placeholder="Select a client" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>Clients</SelectLabel>
                                {clients.map((client) => (
                                    <SelectItem key={client.id} value={client.id}>
                                        {client.name} ({client.email})
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                  {clients.length === 0 && (
                    <p className="mt-1 text-sm text-gray-500">
                      No clients found.{' '}
                      <a href="/clients/new" className="text-blue-600 hover:underline">
                        Create one first
                      </a>
                    </p>
                  )}
                </FormItem>
              )}
            />

            {/* Due Date */}
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due Date *</FormLabel>
                  <FormControl>
                    <DatePicker
                      selectedDate={field.value ? new Date(field.value) : null}
                      onDateChange={(date) => {
                        field.onChange(date ?? null);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </Card>

      {/* Invoice Items */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Line Items</h2>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </div>
        <div className="space-y-4">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="grid grid-cols-12 gap-4 items-start p-4 bg-gray-50 rounded-lg"
            >
              <FormField
                control={form.control}
                name={`items.${index}.description` as const}
                render={({ field }) => (
                  <FormItem className="col-span-12 md:col-span-5">
                    <FormLabel>Description *</FormLabel>
                    <FormControl>
                      <Input placeholder="Product or service description" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`items.${index}.quantity` as const}
                render={({ field }) => (
                  <FormItem className="col-span-4 md:col-span-2">
                    <FormLabel>Qty *</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} step={1} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`items.${index}.unitPrice` as const}
                render={({ field }) => (
                  <FormItem className="col-span-4 md:col-span-2">
                    <FormLabel>Price *</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step={0.01} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="col-span-3 md:col-span-2">
                <FormLabel>Amount</FormLabel>
                <div className="px-3 mt-2 py-2 bg-gray-100 rounded-lg text-sm font-medium text-gray-900">
                  {formatCurrency(
                    (Number(watchedItems[index]?.quantity) || 0) *
                      (Number(watchedItems[index]?.unitPrice) || 0)
                  )}
                </div>
              </div>
              <div className="col-span-1 md:col-span-1 flex items-end mt-auto">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <FormMessage />
      </Card>

      {/* Tax & Notes */}
      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tax Rate */}
          <FormField
            control={form.control}
            name="taxRate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tax Rate (%)</FormLabel>
                <FormControl>
                  <Input type="number" min={0} max={100} step={0.01} placeholder="0" {...field} />
                </FormControl>
                <FormDescription>Enter as percentage (e.g., 10 for 10%)</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Notes */}
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <textarea
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Additional notes or payment terms..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </Card>

      {/* Totals Summary */}
      <Card className="p-6 bg-gray-50">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-5 h-5 text-gray-600" />
          <h2 className="text-lg font-semibold">Invoice Summary</h2>
        </div>
        <div className="space-y-2 max-w-md ml-auto">
          <div className="flex justify-between gap-2 text-sm">
            <span className="text-gray-600">Subtotal:</span>
            <span className="font-medium">{formatCurrency(totals.subtotal)}</span>
          </div>
          {totals.tax > 0 && (
            <div className="flex justify-between gap-2 text-sm">
              <span className="text-gray-600">
                Tax ({(Number(watchedTaxRate)).toFixed(2)}%):
              </span>
              <span className="font-medium">{formatCurrency(totals.tax)}</span>
            </div>
          )}
          <div className="border-t border-gray-300 pt-2">
            <div className="flex justify-between text-lg font-bold">
              <span>Total:</span>
              <span className="text-blue-600">
                {formatCurrency(totals.total)}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Actions */}
      <div className="flex gap-4 pt-4">
        <Button type="submit" disabled={loading} className="flex-1">
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : invoice ? (
            'Update Invoice'
          ) : (
            'Create Invoice'
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  </Form>
  )
}