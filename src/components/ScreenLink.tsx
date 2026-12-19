import { Link, type LinkProps } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useTutorialAnchor, useTutorialLayoutChange } from '../features/onboarding/tutorial-targets';

type ScreenLinkProps = Pick<LinkProps, 'href' | 'replace' | 'dismissTo'> & {
  label: string;
  disabled?: boolean;
  tutorialTarget?: string;
};

export function ScreenLink({ href, label, replace, dismissTo, disabled, tutorialTarget }: ScreenLinkProps) {
  const anchor = useTutorialAnchor(tutorialTarget);
  const notifyLayout = useTutorialLayoutChange(tutorialTarget);
  if (disabled) {
    return (
      <Pressable
        ref={anchor}
        onLayout={tutorialTarget ? notifyLayout : undefined}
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
        ref={anchor}
        onLayout={tutorialTarget ? notifyLayout : undefined}
        accessibilityRole="link"
        className="min-h-12 items-center justify-center rounded-xl border border-border px-4 py-3"
      >
        <Text className="text-center font-medium text-primary-dark">{label}</Text>
      </Pressable>
    </Link>
  );
}
