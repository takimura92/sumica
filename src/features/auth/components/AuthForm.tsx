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
  onSubmit: (credentials: Credentials) => void;
};

export function AuthForm({
  passwordAutoComplete, submitLabel, submittingLabel, errorMessage, onSubmit,
}: AuthFormProps) {
  const { hasRestoreError, isSubmitting } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const trimmedEmail = email.trim();
  const isDisabled = hasRestoreError || isSubmitting || !trimmedEmail || !password;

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
          onChangeText={setEmail}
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
          onChangeText={setPassword}
          className="min-h-12 rounded-xl border border-border bg-surface px-4 text-base text-text-primary"
        />
      </View>
      {!!errorMessage && (
        <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">
          {errorMessage}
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
