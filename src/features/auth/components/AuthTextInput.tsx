import { Platform, TextInput, type TextInputProps } from 'react-native';

type Props = TextInputProps & { invalid?: boolean; errorDescriptionId?: string; errorMessage?: string };

export function AuthTextInput({ invalid = false, errorDescriptionId, errorMessage, ...props }: Props) {
  return (
    <TextInput
      {...props}
      {...(Platform.OS === 'web' ? {
        'aria-invalid': invalid || undefined,
        'aria-describedby': invalid ? errorDescriptionId : undefined,
      } : { accessibilityHint: invalid ? errorMessage : props.accessibilityHint })}
      className={invalid
        ? 'min-h-12 rounded-xl border border-danger-dark bg-surface px-4 text-base text-text-primary web:focus:outline-2 web:focus:outline-danger-dark web:focus:outline-offset-0'
        : 'min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary focus:border-primary-dark web:focus:outline-2 web:focus:outline-primary-dark web:focus:outline-offset-0'}
    />
  );
}
