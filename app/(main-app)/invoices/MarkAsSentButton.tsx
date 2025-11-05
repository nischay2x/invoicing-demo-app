"use client";

import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { revalidatePage } from "../actions";

interface MarkAsSentButtonProps {
  id: string;
  disabled?: boolean;
}

export function MarkAsSentButton({
  id,
  disabled,
}: MarkAsSentButtonProps) {

    const [isLoading, setIsLoading] = useState(false);
    const handleClick = async () => {
        setIsLoading(true);
        const res = await fetch(`/api/invoices/${id}/send`, {
            method: 'PUT',
        });
        if (res.ok) {
            toast.success("Invoice marked as sent.");
        } else {
            toast.error("Failed to mark invoice as sent.");
        }
        await revalidatePage(`/invoices/${id}`);
        setIsLoading(false);
    };

  return (
    <Button onClick={handleClick} disabled={disabled || isLoading} variant="outline" className="w-full justify-start">
      <Mail className="mr-2" />
      Mark as Sent
    </Button>
  );
}