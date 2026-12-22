"use client";

import { useRef, useState } from "react";

export function AddTask({
  label,
  placeholder,
  open,
  small,
  onOpen,
  onClose,
  onSubmit,
}: {
  label: string;
  placeholder: string;
  open: boolean;
  small?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSubmit: (title: string) => void;
}) {
  const [value, setValue] = useState("");
  const skipBlur = useRef(false);
  const text = small ? "text-[14px] leading-[22px]" : "text-[17px] leading-[26px]";

  if (!open) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`hover-ink block w-full text-left text-muted ${text} ${small ? "py-1.5" : "py-[13px]"}`}
      >
        {label}
      </button>
    );
  }

  function submit() {
    const title = value.trim();
    if (title) onSubmit(title);
    setValue("");
  }

  return (
    <div className={small ? "py-1" : "py-2"}>
      <input
        autoFocus
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape") {
            e.stopPropagation();
            skipBlur.current = true;
            setValue("");
            onClose();
          }
        }}
        onBlur={() => {
          if (skipBlur.current) {
            skipBlur.current = false;
            return;
          }
          submit();
          onClose();
        }}
        className={`w-full border border-line bg-surface px-3 text-ink outline-none placeholder:text-muted focus:border-ink ${text} ${small ? "py-1" : "py-1.5"}`}
      />
    </div>
  );
}
