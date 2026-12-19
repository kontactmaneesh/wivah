import { useId, type ReactNode } from 'react';

export interface FormControlA11yProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

interface FormFieldProps {
  id: string;
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  children: (controlProps: FormControlA11yProps) => ReactNode;
}

export function FormField({ id, label, help, error, required, children }: FormFieldProps) {
  const generatedId = useId();
  const helpId = help ? `${generatedId}-help` : undefined;
  const errorId = error ? `${generatedId}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="ui-field">
      <label className="ui-field-label" htmlFor={id}>
        {label}{required && <span className="ui-required-mark" aria-hidden="true"> *</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {help && <p className="ui-field-help" id={helpId}>{help}</p>}
      {error && <p className="ui-field-error" id={errorId}>{error}</p>}
    </div>
  );
}
