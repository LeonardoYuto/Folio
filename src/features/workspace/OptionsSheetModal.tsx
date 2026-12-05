import type { LucideIcon } from 'lucide-react-native';
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  colors,
  radius,
  shadowSheet,
  space,
  typography,
} from '../../theme/tokens';

export interface SheetOption {
  /** Identificador único da opção no menu. */
  id: string;
  /** Rótulo visível da ação em português e sentence case. */
  label: string;
  /** Descrição curta opcional exibida abaixo do rótulo. */
  description?: string;
  /** Ícone Lucide opcional à esquerda da ação. */
  icon?: LucideIcon;
  /** Destaca a ação como destrutiva usando `statusDanger` (`#B42318`). */
  destructive?: boolean;
  /** Desabilita temporariamente a ação. */
  disabled?: boolean;
  /** Callback executado ao tocar na opção. */
  onPress: () => void;
}

export interface OptionsSheetModalProps {
  /** Controla a exibição do bottom sheet. */
  visible: boolean;
  /** Título exibido no cabeçalho do sheet (ex.: nome do livro ou do caderno). */
  title: string;
  /** Subtítulo opcional para contextualizar o menu. */
  subtitle?: string;
  /** Lista ordenada de ações contextuais. */
  options: SheetOption[];
  /** Rótulo do botão de cancelamento no rodapé. */
  cancelLabel?: string;
  /** Callback disparado ao fechar pelo fundo, botão voltar ou Cancelar. */
  onClose: () => void;
}

/**
 * Bottom sheet acessível para menus contextuais (`⋯`) do livro e dos cadernos,
 * destacando ações destrutivas em `#B42318`.
 */
export function OptionsSheetModal({
  visible,
  title,
  subtitle,
  options,
  cancelLabel = 'Cancelar',
  onClose,
}: OptionsSheetModalProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, space.lg) + space.sm;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar menu de opções"
        />

        <View
          style={[styles.sheet, { paddingBottom: bottomPadding }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {subtitle?.trim() ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle.trim()}
              </Text>
            ) : null}
          </View>

          <View style={styles.divider} />

          <View style={styles.optionsList}>
            {options.map((option) => {
              const IconComponent = option.icon;
              const isDestructive = Boolean(option.destructive);
              const isDisabled = Boolean(option.disabled);

              return (
                <Pressable
                  key={option.id}
                  onPress={option.onPress}
                  disabled={isDisabled}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ disabled: isDisabled }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    pressed && !isDisabled
                      ? isDestructive
                        ? styles.optionRowDangerPressed
                        : styles.optionRowPressed
                      : null,
                    isDisabled ? styles.optionDisabled : null,
                  ]}
                >
                  {IconComponent ? (
                    <View
                      style={[
                        styles.optionIconBox,
                        isDestructive ? styles.optionIconBoxDanger : null,
                      ]}
                    >
                      <IconComponent
                        size={18}
                        color={
                          isDestructive
                            ? colors.statusDanger
                            : colors.textPrimary
                        }
                        strokeWidth={1.9}
                      />
                    </View>
                  ) : null}

                  <View style={styles.optionTextColumn}>
                    <Text
                      style={[
                        styles.optionLabel,
                        isDestructive ? styles.optionLabelDanger : null,
                      ]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>

                    {option.description?.trim() ? (
                      <Text style={styles.optionDescription} numberOfLines={2}>
                        {option.description.trim()}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            style={({ pressed }) => [
              styles.cancelButton,
              pressed ? styles.cancelButtonPressed : null,
            ]}
          >
            <Text style={styles.cancelLabel}>{cancelLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(22, 27, 24, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: radius.sheetTop,
    borderTopRightRadius: radius.sheetTop,
    borderTopWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    ...shadowSheet,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderSubtle,
    alignSelf: 'center',
    marginBottom: space.md,
  },
  header: {
    gap: 2,
    paddingBottom: space.md,
  },
  title: {
    ...typography.headingMd,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  optionsList: {
    paddingTop: space.sm,
    gap: space.xs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm + 2,
    borderRadius: radius.md,
  },
  optionRowPressed: {
    backgroundColor: colors.bgSubtle,
  },
  optionRowDangerPressed: {
    backgroundColor: colors.statusDangerTint,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconBoxDanger: {
    backgroundColor: colors.statusDangerTint,
  },
  optionTextColumn: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    ...typography.headingSm,
    color: colors.textPrimary,
  },
  optionLabelDanger: {
    color: colors.statusDanger,
  },
  optionDescription: {
    ...typography.bodySm,
    color: colors.textSecondary,
  },
  cancelButton: {
    marginTop: space.md,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonPressed: {
    opacity: 0.82,
  },
  cancelLabel: {
    ...typography.labelMd,
    color: colors.textPrimary,
  },
});
