import { useId } from "react";

const inputClass =
  "block min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg outline-none " +
  "transition-colors focus:border-brand disabled:bg-slate-100";

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-[15px] font-medium text-slate-800">
      {children}
    </label>
  );
}

function Hint({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 text-sm text-slate-500">
      {children}
    </p>
  );
}

/** Labelled input with a large touch area. */
export function Field({
  label,
  hint,
  className = "",
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <input id={id} aria-describedby={hint ? id + "-hint" : undefined} className={inputClass} {...input} />
      <Hint id={id + "-hint"}>{hint}</Hint>
    </div>
  );
}

/** Labelled <select>. */
export function SelectField({
  label,
  hint,
  className = "",
  options,
  placeholder,
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <select id={id} aria-describedby={hint ? id + "-hint" : undefined} className={inputClass} {...select}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Hint id={id + "-hint"}>{hint}</Hint>
    </div>
  );
}

/** Large checkbox row. */
export function CheckField({
  label,
  hint,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3 rounded-xl bg-white p-3">
      <input id={id} type="checkbox" className="mt-1 size-6 shrink-0 accent-brand" {...input} />
      <div>
        <label htmlFor={id} className="text-[15px] font-medium text-slate-800">
          {label}
        </label>
        <Hint id={id + "-hint"}>{hint}</Hint>
      </div>
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[15px] font-medium text-red-700">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-[15px] font-medium text-emerald-800">
      {message}
    </p>
  );
}
