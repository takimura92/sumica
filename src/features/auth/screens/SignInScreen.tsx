import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { supabase } from '../../../lib/supabase';
import { useAuth } from '../AuthProvider';
import { AuthScreenLayout } from '../components/AuthScreenLayout';

export function SignInScreen() {
  const { isLoading, hasRestoreError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const isDisabled = isLoading || hasRestoreError || isSubmitting;

  async function handleSignIn() {
    if (isDisabled) return;

    setErrorMessage('');
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setErrorMessage('メールアドレスとパスワードを入力してください。');
      return;
    }

    if (!supabase) {
      setErrorMessage('Supabaseの接続設定が見つかりません。');
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (!error) {
        router.replace('/');
      } else if (error.code === 'invalid_credentials') {
        setErrorMessage('メールアドレスかパスワードを確認してください。');
      } else if (error.code === 'email_not_confirmed') {
        setErrorMessage('確認メールからメールアドレスを確認してください。');
      } else {
        setErrorMessage('ログインできませんでした。時間をおいて再試行してください。');
      }
    } catch {
      setErrorMessage('ログインできませんでした。通信状態を確認してください。');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthScreenLayout title="ログイン" alternateHref="/signup" alternateLabel="新規登録へ">
      <View className="gap-4">
        <View className="gap-2">
          <Text className="text-base text-text-primary">メールアドレス</Text>
          <TextInput
            accessibilityLabel="メールアドレス"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            className="min-h-12 rounded-xl border border-slate-300 px-4 text-base text-text-primary"
          />
        </View>

        <View className="gap-2">
          <Text className="text-base text-text-primary">パスワード</Text>
          <TextInput
            accessibilityLabel="パスワード"
            autoCapitalize="none"
            autoComplete="current-password"
            autoCorrect={false}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            className="min-h-12 rounded-xl border border-slate-300 px-4 text-base text-text-primary"
          />
        </View>

        {errorMessage ? (
          <Text accessibilityRole="alert" className="text-base text-red-700">
            {errorMessage}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isDisabled, busy: isSubmitting }}
          disabled={isDisabled}
          onPress={handleSignIn}
          className={`min-h-12 items-center justify-center rounded-xl bg-slate-900 px-4 ${
            isDisabled ? 'opacity-50' : ''
          }`}
        >
          <Text className="text-base font-semibold text-white">
            {isSubmitting ? 'ログイン中…' : 'ログイン'}
          </Text>
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}