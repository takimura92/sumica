import { Link, type LinkProps } from 'expo-router';
import { Pressable, Text } from 'react-native';

type ScreenLinkProps = Pick<LinkProps, 'href' | 'replace' | 'dismissTo'> & {
  label: string;
  disabled?: boolean;
};

export function ScreenLink({ href, label, replace, dismissTo, disabled }: ScreenLinkProps) {
  if (disabled) {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ disabled: true }}
        disabled
        className="min-h-12 items-center justify-center rounded-xl bg-button-disabled px-4 py-3"
      >
        <Text className="text-center font-medium text-text-disabled">{label}</Text>
      </Pressable>
    );
  }

  return (
    <Link href={href} replace={replace} dismissTo={dismissTo} asChild>
      <Pressable
        accessibilityRole="link"
        className="min-h-12 items-center justify-center rounded-xl border border-border px-4 py-3"
      >
        <Text className="text-center font-medium text-primary-dark">{label}</Text>
      </Pressable>
    </Link>
  );
}
