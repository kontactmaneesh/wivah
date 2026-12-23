import { useId } from 'react';

interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  name?: string;
}

/** Labeled, controlled text search field shared by public and member profile lists. */
export function SearchField({ label, value, onChange, placeholder, className = '', maxLength = 100, name }: SearchFieldProps) {
  const id = useId();
  return (
    <label className={className} htmlFor={id}>
      <span>{label}</span>
      <input id={id} name={name} type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} />
    </label>
  );
}
