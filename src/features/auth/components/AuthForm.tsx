import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { useAuth } from '../AuthProvider';

export type Credentials = { email: string; password: string };

type AuthFormProps = {
  passwordAutoComplete: 'current-password' | 'new-password';
  submitLabel: string;
  submittingLabel: string;
  errorMessage: string;
  onClearError: () => void;
  onSubmit: (credentials: Credentials) => void;
};

export function AuthForm({
  passwordAutoComplete, submitLabel, submittingLabel, errorMessage, onClearError, onSubmit,
}: AuthFormProps) {
  const { hasRestoreError, isSubmitting } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const trimmedEmail = email.trim();
  const missingFields = [
    !trimmedEmail && 'メールアドレス',
    !password && 'パスワード',
  ].filter(Boolean);
  const isDisabled = hasRestoreError || isSubmitting || missingFields.length > 0;

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="text-base text-text-primary">メールアドレス</Text>
        <TextInput
          accessibilityLabel="メールアドレス"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          editable={!isSubmitting}
          keyboardType="email-address"
          value={email}
          onChangeText={value => {
            setEmail(value);
            onClearError();
          }}
          className="min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary"
        />
      </View>
      <View className="gap-2">
        <Text className="text-base text-text-primary">パスワード</Text>
        <TextInput
          accessibilityLabel="パスワード"
          autoCapitalize="none"
          autoComplete={passwordAutoComplete}
          autoCorrect={false}
          editable={!isSubmitting}
          secureTextEntry
          value={password}
          onChangeText={value => {
            setPassword(value);
            onClearError();
          }}
          className="min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary"
        />
      </View>
      {!!errorMessage && (
        <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">
          {errorMessage}
        </Text>
      )}
      {missingFields.length > 0 && (
        <Text accessibilityLiveRegion="polite" className="text-base text-text-primary">
          {missingFields.join('と')}を入力してください。
        </Text>
      )}
      <PrimaryButton
        label={isSubmitting ? submittingLabel : submitLabel}
        disabled={isDisabled}
        busy={isSubmitting}
        onPress={() => onSubmit({ email: trimmedEmail, password })}
      />
    </View>
  );
}
