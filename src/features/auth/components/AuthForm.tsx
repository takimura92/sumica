import { useId, useState } from 'react';
import { Text, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { useAuth } from '../AuthProvider';
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../auth-validation';
import { AuthTextInput } from './AuthTextInput';

export type Credentials = { email: string; password: string };

type AuthFormProps = {
  passwordAutoComplete: 'current-password' | 'new-password';
  submitLabel: string;
  errorMessage: string;
  onClearError: () => void;
  onSubmit: (credentials: Credentials) => void;
};

export function AuthForm({
  passwordAutoComplete, submitLabel, errorMessage, onClearError, onSubmit,
}: AuthFormProps) {
  const { hasRestoreError, isSubmitting } = useAuth();
  const errorId = useId();
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [password, setPassword] = useState('');
  const trimmedEmail = email.trim();
  const emailValid = isValidEmail(trimmedEmail);
  const emailInvalid = emailTouched && !!trimmedEmail && !emailValid;
  const requiresNewPassword = passwordAutoComplete === 'new-password';
  const shortPassword = requiresNewPassword && password.length < MIN_PASSWORD_LENGTH;
  const isDisabled = hasRestoreError || isSubmitting || !emailValid || !password || shortPassword;

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="text-base text-text-primary">メールアドレス</Text>
        <AuthTextInput
          accessibilityLabel="メールアドレス"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          editable={!isSubmitting}
          keyboardType="email-address"
          value={email}
          onBlur={() => setEmailTouched(true)}
          onChangeText={value => {
            setEmail(value);
            onClearError();
          }}
          invalid={emailInvalid}
          errorDescriptionId={errorId + '-email'}
          errorMessage="正しいメールアドレスを入力してください。"
        />
        {emailInvalid && <Text nativeID={errorId + '-email'} accessibilityRole="alert" className="text-sm text-danger-dark">正しいメールアドレスを入力してください。</Text>}
      </View>
      <View className="gap-2">
        <Text className="text-base text-text-primary">パスワード{requiresNewPassword ? `（${MIN_PASSWORD_LENGTH}文字以上）` : ''}</Text>
        <AuthTextInput
          accessibilityLabel="パスワード"
          autoCapitalize="none"
          autoComplete={passwordAutoComplete}
          autoCorrect={false}
          editable={!isSubmitting}
          secureTextEntry
          value={password}
          onBlur={() => setPasswordTouched(true)}
          onChangeText={value => {
            setPassword(value);
            onClearError();
          }}
          invalid={passwordTouched && !!password && shortPassword}
          errorDescriptionId={errorId + '-password'}
          errorMessage={`パスワードは${MIN_PASSWORD_LENGTH}文字以上にしてください。`}
        />
      </View>
      {passwordTouched && !!password && shortPassword && (
        <Text nativeID={errorId + '-password'} accessibilityRole="alert" className="text-sm text-danger-dark">パスワードは{MIN_PASSWORD_LENGTH}文字以上にしてください。</Text>
      )}
      {!!errorMessage && (
        <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">
          {errorMessage}
        </Text>
      )}
      <PrimaryButton
        label={submitLabel}
        disabled={isDisabled}
        busy={isSubmitting}
        onPress={() => onSubmit({ email: trimmedEmail, password })}
      />
    </View>
  );
}
