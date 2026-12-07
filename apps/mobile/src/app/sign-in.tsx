/**
 * S02 Sign-in. Phone in assignment mode, email in production — chosen by the server.
 */
import { IDENTIFIER_MESSAGES, normalizeEmail, normalizePhone } from '@miniledger/shared';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { InlineNotice } from '@/components/InlineNotice';
import { Screen } from '@/components/Screen';
import { SkeletonBlock } from '@/components/Skeleton';
import { TextField } from '@/components/TextField';
import { Wordmark } from '@/components/Wordmark';
import { requestOtp, useAuthConfig } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { useWelcome } from '@/features/onboarding/welcome-state';
import { PRIVACY_URL } from '@/lib/config';
import { errorCopy } from '@/lib/error-copy';
import { space } from '@/theme/tokens';

export default function SignInScreen() {
  const router = useRouter();
  const { welcomed } = useWelcome();
  const config = useAuthConfig();
  const { notice } = useSession();
  const [value, setValue] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Never show a variant until the server says which one (no mock-OTP UI in production).
  const mode = config.data?.identifierType ?? null;
  const isPhone = mode === 'PHONE';

  const submit = async () => {
    if (sending || !mode) return;
    const normalized = isPhone ? normalizePhone(value) : normalizeEmail(value);
    if (!normalized) {
      setFieldError(isPhone ? IDENTIFIER_MESSAGES.phone : IDENTIFIER_MESSAGES.email);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const challenge = await requestOtp(normalized);
      router.push({ pathname: '/verify-otp', params: { ...challenge, identifier: normalized } });
    } catch (e) {
      setError(errorCopy(e));
    } finally {
      setSending(false);
    }
  };

  // First launch: the welcome pages come first (design.md S00).
  if (!welcomed) return <Redirect href="/welcome" />;

  return (
    <Screen
      scroll
      contentStyle={styles.content}
      footer={
        <Button
          label={mode === 'EMAIL' ? 'Continue with email' : 'Send code'}
          loadingLabel="Sending…"
          loading={sending}
          disabled={!config.data || value.trim() === ''}
          onPress={() => void submit()}
        />
      }
    >
      <View style={styles.brand}>
        <Wordmark />
        <AppText variant="title" accessibilityRole="header">
          Sign in
        </AppText>
        <AppText color="textSecondary">Use a one-time code to open your ledger.</AppText>
      </View>

      {notice ? <InlineNotice message={notice} /> : null}

      {config.isError ? (
        <InlineNotice
          tone="offline"
          message={errorCopy(config.error)}
          actionLabel="Retry"
          onAction={() => void config.refetch()}
        />
      ) : null}

      {mode === null ? (
        config.isError ? null : (
          <View style={styles.pending} accessibilityLabel="Loading">
            <SkeletonBlock height={20} width="40%" />
            <SkeletonBlock height={56} />
          </View>
        )
      ) : isPhone ? (
        <TextField
          label="Mobile number"
          value={value}
          onChangeText={(text) => {
            setValue(text.replace(/\D/g, '').slice(0, 10));
            setFieldError(undefined);
          }}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={10}
          placeholder="98765 43210"
          error={fieldError}
          prefix={
            <AppText color="textSecondary" tabular>
              +91
            </AppText>
          }
          onSubmitEditing={() => void submit()}
        />
      ) : (
        <TextField
          label="Email address"
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setFieldError(undefined);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          placeholder="you@example.com"
          error={fieldError}
          onSubmitEditing={() => void submit()}
        />
      )}

      {mode ? (
        <AppText variant="secondary" color="textSecondary">
          {isPhone
            ? 'Assignment mode: find your code in the local server logs.'
            : "We'll send you a one-time code. No password needed."}
        </AppText>
      ) : null}

      {error ? <InlineNotice tone="danger" message={error} /> : null}

      <Button
        variant="ghost"
        compact
        label="Privacy policy"
        onPress={() => void Linking.openURL(PRIVACY_URL)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.s6, gap: space.s5 },
  pending: { gap: space.s2 },
  brand: { gap: space.s3, marginBottom: space.s4 },
});
