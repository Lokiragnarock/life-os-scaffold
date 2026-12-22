"use client";

import { useEffect, useRef, useState } from "react";

export function AddInline({
  label,
  placeholder,
  size,
  onSubmit,
  forceOpen,
  onClose,
}: {
  label: string;
  placeholder: string;
  size: "base" | "small";
  onSubmit: (title: string) => void;
  forceOpen?: boolean;
  onClose?: () => void;
}) {
  const [openSelf, setOpenSelf] = useState(false);
  const open = openSelf || !!forceOpen;
  const ref = useRef<HTMLInputElement>(null);
  const text = size === "base" ? "text-[17px] leading-[26px]" : "text-[14px] leading-[22px]";

  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  const close = () => {
    setOpenSelf(false);
    onClose?.();
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpenSelf(true)}
        className={`hb-press block w-full py-[9px] text-left text-muted hover:text-ink ${text}`}
      >
        {label}
      </button>
    );
  }

  return (
    <input
      ref={ref}
      type="text"
      aria-label={placeholder}
      placeholder={placeholder}
      autoComplete="off"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        } else if (e.key === "Enter") {
          e.preventDefault();
          const v = e.currentTarget.value.trim();
          if (!v) return;
          onSubmit(v);
          e.currentTarget.value = "";
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.value.trim()) close();
      }}
      className={`block w-full bg-transparent py-[9px] text-ink outline-none placeholder:text-muted ${text}`}
    />
  );
}
