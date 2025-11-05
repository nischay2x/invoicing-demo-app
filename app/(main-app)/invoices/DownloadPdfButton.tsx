"use client";
import { Button } from "@/components/ui/button";
import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface DownloadPdfButtonProps {
  id: string;
}

export function DownloadPdfButton({ id }: DownloadPdfButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

async function handleGeneratePDF(invoiceId: string) {
    setIsLoading(true);
    let attempts = 0;
    const maxAttempts = 3;
    const pollInterval = 3000;

    async function poll() {
        const response = await fetch(`/api/invoices/${invoiceId}/pdf`, {
            method: 'GET',
        });

        if (!response.ok) throw new Error('Failed to generate PDF');

        const data = await response.json();
        if (data.status === "completed") {
            window.open(data.pdfUrl, '_blank');
            setIsLoading(false);
            return;
        }

        attempts++;
        if (attempts < maxAttempts) {
            setTimeout(poll, pollInterval);
        } else {
            toast.info('Please come back later.');
            setIsLoading(false);
        }
    }

    try {
        await poll();
    } catch (error: any) {
        toast.error(error.message);
        setIsLoading(false);
    }
}

    return (
    <Button
      variant="outline"
      onClick={() => handleGeneratePDF(id)}
      disabled={isLoading}
    >
      {isLoading ? <>
        <LoaderCircle className="animate-spin" /> Generating...
      </> : (
        <>
          <Download className="w-4 h-4 mr-2" />
          Download PDF
        </>
      )}
    </Button>
  );
}
