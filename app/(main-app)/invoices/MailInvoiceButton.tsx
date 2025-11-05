"use client";
import { Button } from "@/components/ui/button";
import { Mail, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface MailInvoiceButtonProps {
  id: string;
}

export function MailInvoiceButton({ id }: MailInvoiceButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleMailInvoice(invoiceId: string) {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/invoices/${invoiceId}/mail`, {
        method: "PUT",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to mail invoice");
      }

      if (data.url) {
        // copy data.url to clipboard
        await navigator.clipboard.writeText(data.url);
      }

      toast.success("Invoice mailed successfully! URL copied to clipboard. (Demo)");
    } catch (error: any) {
      toast.error(error.message || "Failed to mail invoice");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      variant="outline"
      className="w-full"
      onClick={() => handleMailInvoice(id)}
      disabled={isLoading}
    >
      {isLoading ? (
        <>
          <LoaderCircle className="animate-spin" /> Mailing...
        </>
      ) : (
        <>
          <Mail className="w-4 h-4 mr-2" />
          Mail Invoice
        </>
      )}
    </Button>
  );
}
