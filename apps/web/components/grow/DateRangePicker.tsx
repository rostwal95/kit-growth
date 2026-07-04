"use client";

import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type DateRangePickerProps = {
  value?: DateRange;
  onChange?: (range: DateRange) => void;
};

const buildDefaultRange = (): DateRange => {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  return { from, to };
};

export default function DateRangePicker({
  value,
  onChange,
}: DateRangePickerProps) {
  const [internalRange, setInternalRange] = useState<DateRange>(
    value ?? buildDefaultRange(),
  );
  const range = value ?? internalRange;

  const label = useMemo(() => {
    if (!range?.from) {
      return "Select dates";
    }
    if (!range.to) {
      return `${format(range.from, "MMM d, yyyy")} - ...`;
    }
    return `${format(range.from, "MMM d, yyyy")} - ${format(range.to, "MMM d, yyyy")}`;
  }, [range]);

  const handleSelect = (next: DateRange | undefined) => {
    if (!next?.from) {
      return;
    }
    setInternalRange(next);
    if (next.to) {
      onChange?.(next);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "h-9 px-3 text-sm font-normal",
            !range && "text-text-muted",
          )}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="range"
          selected={range}
          onSelect={handleSelect}
          numberOfMonths={2}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
