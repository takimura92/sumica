import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useId, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { PrimaryButton } from '../../../components/PrimaryButton';
import { createRecoveryClient, supabase } from '../../../lib/supabase';
import { useAuth } from '../AuthProvider';
import { isRecoverySessionMissing, isValidEmail, MIN_PASSWORD_LENGTH, passwordUpdateErrorMessage, shouldSignOutAfterRecovery } from '../auth-validation';
import { AuthScreenLayout } from '../components/AuthScreenLayout';
import { AuthTextInput } from '../components/AuthTextInput';

type Step = 'email' | 'code' | 'password' | 'done' | 'checking';

export function ResetPasswordScreen() {
  const { recoveryRevision } = useAuth();
  return <ResetPasswordForm key={recoveryRevision} />;
}

function ResetPasswordForm() {
  const { runAuthAction, isSubmitting, recoveryLink, recoveryRevision, isCurrentRecovery, clearRecoveryLink, session } = useAuth();
  const client = useRef<ReturnType<typeof createRecoveryClient>>(null);
  const linkVerification = useRef<Promise<Session> | null>(null);
  const [step, setStep] = useState<Step>(recoveryLink ? 'checking' : 'email');
  const errorId = useId();
  const [recoveredUserId, setRecoveredUserId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState<'code' | 'password' | null>(null);
  const passwordTooShort = passwordTouched && !!password && password.length < MIN_PASSWORD_LENGTH;
  const codeRejected = !!error && errorField === 'code';
  const passwordRejected = !!error && errorField === 'password';
  const trimmedEmail = email.trim();

  const emailValid = isValidEmail(trimmedEmail);
  const emailInvalid = emailTouched && !!trimmedEmail && !emailValid;

  useEffect(() => {
    if (!recoveryLink) return;
    let active = true;
    const link = recoveryLink;
    // A recovery token can be used only once, even if React re-runs the effect.
    if (!linkVerification.current) {
      const recovery = createRecoveryClient();
      client.current = recovery;
      linkVerification.current = (async () => {
        if (!recovery || link.kind === 'invalid') throw new Error('Invalid recovery link');
        const result = link.kind === 'session'
          ? await recovery.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
          : await recovery.auth.verifyOtp({ token_hash: link.tokenHash, type: 'recovery' });
        if (result.error) throw result.error;
        if (!result.data.session) throw new Error('Invalid recovery session');
        return result.data.session;
      })();
    }

    void linkVerification.current.then(verifiedSession => {
      if (!active) return;
      setRecoveredUserId(verifiedSession.user.id);
      setEmail(verifiedSession.user.email ?? '');
      setStep('password');
    }).catch(error => {
      if (!active) return;
      client.current = null;
      setError(isAuthRetryableFetchError(error)
        ? '通信できませんでした。接続を確認し、再設定メールをもう一度送信してください。'
        : '再設定リンクが無効か、有効期限が切れています。メールをもう一度送信してください。');
      setStep('email');
    });
    return () => { active = false; };
  }, [recoveryLink]);

  useEffect(() => {
    if (exiting && !recoveryLink && !session) router.replace('/signin');
  }, [exiting, recoveryLink, session]);

  function exitRecovery() {
    if (!recoveryLink) return;
    void runAuthAction(async () => {
      try {
        if (shouldSignOutAfterRecovery(step === 'done', recoveredUserId, session?.user.id) && supabase) {
          const current = await supabase.auth.getSession();
          if (current.error) throw current.error;
          if (!isCurrentRecovery(recoveryRevision)) return;
          // A different account may have signed in while the recovery form was open.
          if (current.data.session?.user.id === recoveredUserId) {
            try {
              const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
              if (signOutError) throw signOutError;
            } catch (error) {
              // Supabase can remove the local session even if remote revocation fails.
              const local = await supabase.auth.getSession();
              if (local.error || local.data.session?.user.id === recoveredUserId) throw error;
            }
          }
        }
        if (clearRecoveryLink(recoveryRevision)) setExiting(true);
      } catch {
        setError('ログイン画面に戻れませんでした。もう一度お試しください。');
      }
    });
  }

  function sendCode() {
    if (!emailValid) { setEmailTouched(true); return; }
    void runAuthAction(async () => {
      setError('');
      setErrorField(null);
      client.current ??= createRecoveryClient();
      if (!client.current) {
        setError('現在パスワード再設定を利用できません。');
        return;
      }
      try {
        const { error: sendError } = await client.current.auth.resetPasswordForEmail(trimmedEmail, Platform.OS === 'web'
          ? { redirectTo: Linking.createURL('reset-password') } : undefined);
        if (sendError && sendError.code !== 'user_not_found') {
          setError(sendError.code === 'over_email_send_rate_limit'
            ? '時間をおいてから再送してください。'
            : 'メールを送信できませんでした。入力内容と接続を確認してください。');
          return;
        }
        setCode('');
        setStep('code');
      } catch {
        setError('接続を確認して、もう一度お試しください。');
      }
    });
  }

  function verifyCode() {
    void runAuthAction(async () => {
      setError('');
      setErrorField(null);
      try {
        const recovery = client.current;
        if (!recovery) throw new Error('Recovery client unavailable');
        const { data, error: verifyError } = await recovery.auth.verifyOtp({
          email: trimmedEmail, token: code, type: 'recovery',
        });
        if (verifyError || !data.session) {
          if (!isAuthRetryableFetchError(verifyError)) setErrorField('code');
          setError(isAuthRetryableFetchError(verifyError)
            ? '接続を確認して、もう一度お試しください。'
            : '確認コードが正しくないか、有効期限が切れています。');
          return;
        }
        setRecoveredUserId(data.session.user.id);
        setCode('');
        setStep('password');
      } catch {
        setError('接続を確認して、もう一度お試しください。');
      }
    });
  }

  function changePassword() {
    void runAuthAction(async () => {
      setError('');
      setErrorField(null);
      if (password !== confirmation || password.length < MIN_PASSWORD_LENGTH) return;
      try {
        const recovery = client.current;
        if (!recovery) throw new Error('Recovery client unavailable');
        const { error: updateError } = await recovery.auth.updateUser({ password });
        if (updateError) {
          if (isRecoverySessionMissing(updateError)) {
            client.current = null;
            setRecoveredUserId(null);
            setStep('email');
            setPassword('');
            setConfirmation('');
            setError('確認の有効期限が切れました。コードをもう一度送信してください。');
          } else {
            if (updateError.code === 'same_password' || updateError.code === 'weak_password') setErrorField('password');
            setError(isAuthRetryableFetchError(updateError)
              ? '接続を確認して、もう一度お試しください。'
              : passwordUpdateErrorMessage(updateError.code));
          }
          return;
        }
        setPassword('');
        setConfirmation('');
        setStep('done');
        client.current = null;
        await recovery.auth.signOut({ scope: 'local' }).catch(() => undefined);
      } catch {
        setError('接続を確認して、もう一度お試しください。');
      }
    });
  }

  function restart() {
    client.current = null;
    setRecoveredUserId(null);
    setCode('');
    setPassword('');
    setConfirmation('');
    setError('');
    setStep('email');
  }

  return (
    <AuthScreenLayout title="パスワード再設定" alternateHref="/signin" alternateLabel={session && !shouldSignOutAfterRecovery(step === 'done', recoveredUserId, session.user.id) ? '元の画面へ戻る' : 'ログインへ'}
      onAlternatePress={recoveryLink ? exitRecovery : undefined} alternateDisabled={step === 'checking'}>
      <View className="gap-4">
        {step === 'checking' && <Text accessibilityLiveRegion="polite" className="text-sm text-text-secondary">再設定リンクを確認しています…</Text>}
        {step === 'email' && (
          <View className="gap-2">
            <Text className="text-base text-text-primary">メールアドレス</Text>
            <AuthTextInput accessibilityLabel="メールアドレス" autoCapitalize="none" autoCorrect={false}
              autoComplete="email" keyboardType="email-address" editable={!isSubmitting} value={email} onBlur={() => setEmailTouched(true)}
              onChangeText={value => { setEmail(value); setError(''); }} invalid={emailInvalid}
              errorDescriptionId={errorId + '-email'} errorMessage="正しいメールアドレスを入力してください。" />
            {emailInvalid && <Text nativeID={errorId + '-email'} accessibilityRole="alert" className="text-sm text-danger-dark">正しいメールアドレスを入力してください。</Text>}
          </View>
        )}
        {step === 'code' && (
          <>
            <Text accessibilityLiveRegion="polite" className="text-sm text-text-secondary">
              {Platform.OS === 'web' ? 'メールの再設定リンクを開くか、確認コードを入力してください。' : 'メールに届いた確認コードを入力してください。'}
            </Text>
            <Text className="text-sm text-text-secondary">{trimmedEmail}</Text>
            <View className="gap-2">
              <Text className="text-base text-text-primary">確認コード（6桁）</Text>
              <AuthTextInput accessibilityLabel="確認コード" keyboardType="number-pad" autoComplete="one-time-code"
                maxLength={6} editable={!isSubmitting} value={code}
                onChangeText={value => { setCode(value.replace(/[^0-9]/g, '')); setError(''); }}
                invalid={codeRejected} errorDescriptionId={errorId + '-server'} errorMessage={error} />
            </View>
          </>
        )}
        {step === 'password' && (
          <>
            <View className="gap-2">
              <Text className="text-base text-text-primary">新しいパスワード（{MIN_PASSWORD_LENGTH}文字以上）</Text>
              <AuthTextInput accessibilityLabel="新しいパスワード" autoCapitalize="none" autoCorrect={false}
                autoComplete="new-password" secureTextEntry editable={!isSubmitting} value={password} invalid={passwordTooShort || passwordRejected}
                errorDescriptionId={errorId + (passwordTooShort ? '-password' : '-server')}
                errorMessage={passwordTooShort ? `パスワードは${MIN_PASSWORD_LENGTH}文字以上にしてください。` : error} onBlur={() => setPasswordTouched(true)}
                onChangeText={value => { setPassword(value); setError(''); }} />
            </View>
            {passwordTooShort && (
              <Text nativeID={errorId + '-password'} accessibilityRole="alert" className="text-sm text-danger-dark">パスワードは{MIN_PASSWORD_LENGTH}文字以上にしてください。</Text>
            )}
            <View className="gap-2">
              <Text className="text-base text-text-primary">新しいパスワード（確認）</Text>
              <AuthTextInput accessibilityLabel="新しいパスワード（確認）" autoCapitalize="none" autoCorrect={false}
                autoComplete="new-password" secureTextEntry editable={!isSubmitting} value={confirmation} invalid={!!confirmation && password !== confirmation}
                errorDescriptionId={errorId + '-confirmation'} errorMessage="パスワードが一致していません。"
                onChangeText={value => { setConfirmation(value); setError(''); }} />
              {!!confirmation && password !== confirmation && (
                <Text nativeID={errorId + '-confirmation'} accessibilityLiveRegion="polite" className="text-sm text-danger-dark">パスワードが一致していません。</Text>
              )}
            </View>
          </>
        )}
        {!!error && <Text nativeID={errorId + '-server'} accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-text-primary">{error}</Text>}
        {step === 'email' && <PrimaryButton label="再設定メールを送信" disabled={!emailValid} busy={isSubmitting} onPress={sendCode} />}
        {step === 'code' && (
          <>
            <PrimaryButton label="確認" disabled={code.length !== 6} busy={isSubmitting} onPress={verifyCode} />
            <PrimaryButton label="メールを再送" disabled={isSubmitting} onPress={sendCode} compact />
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSubmitting }} disabled={isSubmitting}
              onPress={restart} className="min-h-11 items-center justify-center rounded-xl active:bg-primary-light">
              <Text className="text-sm font-medium text-primary-dark">メールアドレスを変更</Text>
            </Pressable>
          </>
        )}
        {step === 'password' && <PrimaryButton label="パスワードを変更" disabled={password.length < MIN_PASSWORD_LENGTH || password !== confirmation} busy={isSubmitting} onPress={changePassword} />}
        {step === 'done' && <Text accessibilityLiveRegion="polite" className="text-base text-text-primary">パスワードを変更しました。{session && session.user.id !== recoveredUserId ? '' : '新しいパスワードでログインしてください。'}</Text>}
      </View>
    </AuthScreenLayout>
  );
}
