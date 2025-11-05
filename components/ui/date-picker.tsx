"use client";
import * as React from "react"
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatDate } from "@/lib/utils";

// Date Picker Component that can be used in forms
export function DatePicker({
  selectedDate,
  onDateChange,
}: {
  selectedDate: Date | null;
  onDateChange: (date: Date | null) => void;
}) {

const [open, setOpen] = React.useState(false);

  return (
    <div className="flex flex-col gap-3">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            id="date"
            className="full justify-between font-normal"
          >
            {selectedDate ? formatDate(selectedDate) : "Select date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto overflow-hidden p-0" align="start">
          <Calendar
            mode="single"
            selected={selectedDate ?? undefined}
            captionLayout="dropdown"
            timeZone={new Intl.DateTimeFormat().resolvedOptions().timeZone}
            onSelect={(date) => {
              onDateChange(date || null);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
    );
}
