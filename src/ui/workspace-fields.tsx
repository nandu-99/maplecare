"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Select } from "@base-ui/react/select";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";

const trigger = "inline-flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 text-left text-sm text-ink hover:border-[#d5baaa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary data-popup-open:border-[#d5baaa] disabled:opacity-50";
const popup = "rounded-xl border border-[#e7d9cf] bg-surface shadow-[0_12px_28px_-12px_#492b2460] outline-none";

export function WorkspaceSelect({ name, label, value, items, disabled, hideLabel = false, className = "" }: {
  name: string;
  label: string;
  value: string;
  items: { value: string; label: string }[];
  disabled?: boolean;
  hideLabel?: boolean;
  className?: string;
}) {
  return <div className={`grid min-w-0 gap-1.5 ${className}`}>
    <Select.Root key={value} name={name} defaultValue={value} items={items} disabled={disabled}>
      <Select.Label className={hideLabel ? "sr-only" : "text-xs font-medium text-muted"}>{label}</Select.Label>
      <Select.Trigger className={trigger}>
        <Select.Value className="truncate" />
        <Select.Icon><CaretDownIcon size={14} className="shrink-0 text-muted" aria-hidden /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false} sideOffset={6} className="z-[60]">
          <Select.Popup className={`${popup} min-w-[var(--anchor-width)] max-w-[min(20rem,calc(100vw-1.5rem))]`}>
            <Select.List className="max-h-[min(17rem,var(--available-height))] overflow-y-auto overscroll-contain p-1">
              {items.map((item) => <Select.Item key={item.value} value={item.value}
                className="grid min-h-9 cursor-default grid-cols-[14px_minmax(0,1fr)] items-center gap-2 rounded-md px-2 py-1.5 text-sm data-highlighted:bg-attention data-highlighted:text-attention-foreground">
                <Select.ItemIndicator><CheckIcon size={14} aria-hidden /></Select.ItemIndicator>
                <Select.ItemText className="col-start-2">{item.label}</Select.ItemText>
              </Select.Item>)}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  </div>;
}

const dateLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function WorkspaceDate({ name, label, value, className = "" }: {
  name: string; label: string; value?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [editedDate, setEditedDate] = useState<string>();
  const date = editedDate ?? value ?? "";
  const selected = date ? new Date(`${date}T12:00:00`) : undefined;
  return <div className={`grid min-w-0 gap-1.5 ${className}`}>
    <span className="text-xs font-medium text-muted">{label}</span>
    <input type="hidden" name={name} value={date} />
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`${label}, ${selected ? dateLabel.format(selected) : "Any date"}`} className={trigger}>
        <span className="truncate">{selected ? dateLabel.format(selected) : "Any date"}</span>
        <CalendarBlankIcon size={16} aria-hidden className="shrink-0 text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" className="z-[60]">
          <Popover.Popup className={`${popup} max-h-[var(--available-height)] overflow-y-auto p-3`}>
            <Popover.Title className="sr-only">{label} calendar</Popover.Title>
            <DayPicker mode="single" autoFocus selected={selected} defaultMonth={selected}
              className="text-sm [--rdp-accent-color:var(--color-primary)] [--rdp-day-width:36px] [--rdp-day-height:36px] [--rdp-day_button-width:34px] [--rdp-day_button-height:34px]"
              onSelect={(day) => {
                const year = day?.getFullYear();
                const month = String((day?.getMonth() ?? 0) + 1).padStart(2, "0");
                const number = String(day?.getDate()).padStart(2, "0");
                setEditedDate(day ? `${year}-${month}-${number}` : "");
                setOpen(false);
              }} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
