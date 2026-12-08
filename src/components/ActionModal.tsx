import React, {
  type ComponentRef,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  colors,
  radius,
  shadowSheet,
  space,
  typography,
} from '../theme/tokens';

export interface ActionModalProps {
  /** Controla a exibição do modal. */
  visible: boolean;
  /** Título principal do formulário (ex.: "Novo caderno", "Renomear livro"). */
  title: string;
  /** Orientação opcional exibida abaixo do título. */
  description?: string;
  /** Rótulo opcional acima do campo de texto. */
  label?: string;
  /** Placeholder do campo de entrada. */
  placeholder?: string;
  /** Valor inicial preenchido ao abrir o modal. */
  initialValue?: string;
  /** Texto do botão primário (ex.: "Criar caderno" ou "Salvar"). */
  submitLabel?: string;
  /** Texto do botão secundário de cancelamento. */
  cancelLabel?: string;
  /** Mensagem exibida caso o usuário tente enviar o campo vazio. */
  emptyErrorMessage?: string;
  /** Erro externo opcional (ex.: validação numérica exibida abaixo do campo). */
  externalError?: string | null;
  maxLength?: number;
  /** Bloqueia ações e mostra indicador enquanto salva. */
  loading?: boolean;
  onCancel: () => void;
  onSubmit: (value: string) => void | Promise<void>;
}

/**
 * Modal genérico de criação e renomeação com foco automático,
 * validação de campo vazio e suporte ao botão voltar do Android.
 */
export function ActionModal({
  visible,
  title,
  description,
  label,
  placeholder = 'Digite o nome',
  initialValue = '',
  submitLabel = 'Salvar',
  cancelLabel = 'Cancelar',
  emptyErrorMessage = 'Digite um nome para continuar.',
  externalError = null,
  maxLength = 120,
  loading = false,
  onCancel,
  onSubmit,
}: ActionModalProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleFocus = () => {
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
      setError(null);
      scheduleFocus();
    } else if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }

    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, [visible, initialValue]);

  const handleChangeText = (nextValue: string) => {
    setValue(nextValue);
    if (error && nextValue.trim().length > 0) {
      setError(null);
    }
  };

  const handleSubmit = () => {
    if (loading) {
      return;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      setError(emptyErrorMessage);
      inputRef.current?.focus();
      return;
    }

    onSubmit(trimmed);
  };

  const displayedError = error ?? externalError ?? null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onShow={scheduleFocus}
      onRequestClose={() => {
        if (!loading) {
          onCancel();
        }
      }}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.overlay}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!loading) {
              onCancel();
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Fechar janela"
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
          pointerEvents="box-none"
        >
          <View
            style={styles.card}
            accessibilityViewIsModal
          >
            <Text style={styles.title}>{title}</Text>

            {description ? (
              <Text style={styles.description}>{description}</Text>
            ) : null}

            {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}

            <TextInput
              ref={inputRef}
              value={value}
              onChangeText={handleChangeText}
              placeholder={placeholder}
              placeholderTextColor={colors.textSecondary}
              maxLength={maxLength}
              editable={!loading}
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              accessibilityLabel={label ?? title}
              style={[
                styles.input,
                !label ? styles.inputNoLabelSpacing : null,
                isFocused ? styles.inputFocused : null,
                Boolean(displayedError) ? styles.inputError : null,
              ]}
            />

            {displayedError ? (
              <Text style={styles.errorText} accessibilityLiveRegion="polite">
                {displayedError}
              </Text>
            ) : null}

            <View style={styles.actionsRow}>
              <Pressable
                onPress={onCancel}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={cancelLabel}
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && !loading ? styles.cancelButtonPressed : null,
                  loading ? styles.buttonDisabled : null,
                ]}
              >
                <Text style={styles.cancelLabel}>{cancelLabel}</Text>
              </Pressable>

              <Pressable
                onPress={handleSubmit}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={submitLabel}
                style={({ pressed }) => [
                  styles.submitButton,
                  pressed && !loading ? styles.submitButtonPressed : null,
                  loading ? styles.buttonDisabled : null,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.accentOnPrimary} />
                ) : (
                  <Text style={styles.submitLabel}>{submitLabel}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(22, 27, 24, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  scrollView: {
    width: '100%',
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    paddingVertical: space.lg,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.xl,
    ...shadowSheet,
  },
  title: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  description: {
    ...typography.bodySm,
    color: colors.textSecondary,
    marginTop: space.xs,
  },
  fieldLabel: {
    ...typography.labelSm,
    color: colors.textSecondary,
    marginTop: space.lg,
    marginBottom: space.xs + 2,
  },
  input: {
    ...typography.bodyMd,
    color: colors.textPrimary,
    backgroundColor: colors.bgCanvas,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: space.md,
    height: 44,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  inputNoLabelSpacing: {
    marginTop: space.md,
  },
  inputFocused: {
    borderColor: colors.accentPrimary,
    backgroundColor: colors.bgSurface,
  },
  inputError: {
    borderColor: colors.statusDanger,
  },
  errorText: {
    ...typography.bodySm,
    color: colors.statusDanger,
    marginTop: space.xs,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xl,
  },
  cancelButton: {
    minHeight: 42,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonPressed: {
    opacity: 0.8,
  },
  cancelLabel: {
    ...typography.labelMd,
    color: colors.textPrimary,
  },
  submitButton: {
    minHeight: 42,
    minWidth: 96,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonPressed: {
    opacity: 0.88,
  },
  submitLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
