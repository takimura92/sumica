import { Link, type LinkProps } from 'expo-router';
import { Pressable, Text } from 'react-native';

type ScreenLinkProps = Pick<LinkProps, 'href' | 'replace' | 'dismissTo'> & { label: string };

export function ScreenLink({ href, label, replace, dismissTo }: ScreenLinkProps) {
  return (
    <Link href={href} replace={replace} dismissTo={dismissTo} asChild>
      <Pressable
        accessibilityRole="link"
        className="min-h-12 items-center justify-center rounded-xl border border-slate-300 px-4 py-3"
      >
        <Text className="text-center font-medium text-slate-900">{label}</Text>
      </Pressable>
    </Link>
  );
}
