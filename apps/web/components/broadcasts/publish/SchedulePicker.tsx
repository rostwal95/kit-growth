"use client";

import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

type SchedulePickerProps = {
  scheduleType: "now" | "later";
  onScheduleTypeChange: (value: "now" | "later") => void;
  date: Date | undefined;
  onDateChange: (date: Date | undefined) => void;
  time: string;
  onTimeChange: (value: string) => void;
};

export default function SchedulePicker({
  scheduleType,
  onScheduleTypeChange,
  date,
  onDateChange,
  time,
  onTimeChange,
}: SchedulePickerProps) {
  return (
    <div className="space-y-6 rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2 border-b border-border pb-4">
        <Clock className="h-5 w-5 text-text-muted" />
        <h3 className="font-semibold text-text">When should this be sent?</h3>
      </div>

      <RadioGroup
        value={scheduleType}
        onValueChange={(value) =>
          onScheduleTypeChange(value as "now" | "later")
        }
        className="space-y-4"
      >
        <div className="flex items-center space-x-2">
          <RadioGroupItem value="now" id="now" />
          <Label htmlFor="now">Send now</Label>
        </div>

        <div className="flex items-start space-x-2">
          <RadioGroupItem value="later" id="later" className="mt-1" />
          <div className="space-y-2">
            <Label htmlFor="later">Schedule for later</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal sm:w-60",
                      !date && "text-muted-foreground",
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={onDateChange}
                    autoFocus
                  />
                </PopoverContent>
              </Popover>

              <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2">
                <input
                  type="time"
                  aria-label="Local send time"
                  className="bg-transparent text-sm focus:outline-none"
                  value={time}
                  onChange={(event) => onTimeChange(event.target.value)}
                />
              </div>
            </div>
            <p className="text-sm text-text-muted">
              Times use your browser’s time zone.
            </p>
          </div>
        </div>
      </RadioGroup>
    </div>
  );
}
