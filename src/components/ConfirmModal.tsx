import { AlertTriangle } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  colors,
  radius,
  shadowSheet,
  space,
  typography,
} from '../theme/tokens';

export interface ConfirmModalProps {
  /** Controla a exibição do modal de confirmação. */
  visible: boolean;
  /** Título da ação destrutiva (ex.: "Excluir workspace?"). */
  title: string;
  /** Descrição clara do impacto da exclusão. */
  description: string;
  /** Texto do botão destrutivo (ex.: "Excluir livro", "Excluir caderno"). */
  confirmLabel?: string;
  /** Texto do botão seguro de cancelamento. */
  cancelLabel?: string;
  /** Bloqueia interações enquanto a exclusão está em curso. */
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * Modal reutilizável para confirmações destrutivas (exclusão de workspace,
 * caderno ou nota) com ícone de alerta em `#FEE4E2` e ação primária `#B42318`.
 */
export function ConfirmModal({
  visible,
  title,
  description,
  confirmLabel = 'Excluir',
  cancelLabel = 'Cancelar',
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) {
          onCancel();
        }
      }}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!loading) {
              onCancel();
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Fechar confirmação"
        />

        <View
          style={styles.card}
          accessibilityViewIsModal
        >
          <View style={styles.iconBox}>
            <AlertTriangle
              size={22}
              color={colors.statusDanger}
              strokeWidth={2}
            />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>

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
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              style={({ pressed }) => [
                styles.confirmButton,
                pressed && !loading ? styles.confirmButtonPressed : null,
                loading ? styles.buttonDisabled : null,
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.accentOnPrimary} />
              ) : (
                <Text style={styles.confirmLabel}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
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
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: space.xl,
    ...shadowSheet,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.statusDangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  title: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  description: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    marginTop: space.sm,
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
  confirmButton: {
    minHeight: 42,
    minWidth: 96,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.statusDanger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonPressed: {
    opacity: 0.88,
  },
  confirmLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
