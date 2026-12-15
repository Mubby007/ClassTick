import type { InputHTMLAttributes } from "react";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string;
}

export default function TextField({ id, label, error, ...props }: TextFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold text-gray-900">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={
          "h-12 w-full rounded-[10px] border-[1.5px] px-3.5 text-base text-gray-900 " +
          "placeholder:text-gray-500 focus:outline-none focus:ring-2 " +
          (error
            ? "border-red-700 focus:ring-red-700/30"
            : "border-gray-500 focus:border-[#0B5F58] focus:ring-[#0B5F58]/30")
        }
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}