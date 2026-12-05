import { BookOpen, type LucideIcon } from 'lucide-react-native';
import React, { isValidElement, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, space, typography } from '../theme/tokens';

export interface EmptyStateProps {
  /** Ícone Lucide ou elemento visual exibido na caixa de destaque `#E3EFEA`. */
  icon?: LucideIcon | ReactNode;
  /** Título principal do estado vazio. */
  title: string;
  /** Explicação clara em linguagem natural (sem jargões técnicos). */
  description: string;
  /** Rótulo do botão de ação opcional (ex.: "Selecionar PDF no aparelho"). */
  actionLabel?: string;
  /** Callback do botão de ação opcional. */
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Estado vazio reutilizável para biblioteca sem livros, resultados de busca
 * vazios ou caderno recém-criado sem notas.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
}: EmptyStateProps) {
  const renderIcon = () => {
    if (!icon) {
      return <BookOpen size={26} color={colors.accentPrimary} strokeWidth={1.8} />;
    }

    if (isValidElement(icon)) {
      return icon;
    }

    const IconComponent = icon as LucideIcon;
    return <IconComponent size={26} color={colors.accentPrimary} strokeWidth={1.8} />;
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconBox}>{renderIcon()}</View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [
            styles.actionButton,
            pressed ? styles.actionButtonPressed : null,
          ]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xxl,
    paddingVertical: space.xxl,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  title: {
    ...typography.headingLg,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: space.sm,
  },
  description: {
    ...typography.bodyMd,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  actionButton: {
    marginTop: space.xl,
    minHeight: 44,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonPressed: {
    opacity: 0.88,
  },
  actionLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
});
