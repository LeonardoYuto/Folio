import Slider from '@react-native-community/slider';
import { ArrowLeft, BookMarked, SlidersHorizontal } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReaderTheme } from '../../domain/types';
import {
  colors,
  radius,
  shadowCard,
  shadowSheet,
  space,
  typography,
} from '../../theme/tokens';
import { calculateProgressPercent } from '../../utils/formatters';
import { clampReaderPage } from './readerThemeStyles';

export interface ReaderOverlaysProps {
  visible: boolean;
  title: string;
  currentPage: number;
  totalPages: number;
  activeNotebookName: string;
  theme: ReaderTheme;
  onBack: () => void;
  onSelectPage: (page: number) => void;
  onOpenNotebook: () => void;
  onOpenAppearance: () => void;
}

interface OverlayThemeColors {
  panelBg: string;
  controlBg: string;
  borderColor: string;
  inkColor: string;
  secondaryInkColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeInk: string;
  sliderTrackMin: string;
  sliderThumb: string;
}

function getOverlayColors(theme: ReaderTheme): OverlayThemeColors {
  switch (theme) {
    case 'sepia':
      return {
        panelBg: colors.readerSepiaBg,
        controlBg: colors.readerSepiaChrome,
        borderColor: '#D6C8AC',
        inkColor: colors.readerSepiaInk,
        secondaryInkColor: '#6B5A48',
        badgeBg: colors.accentTint,
        badgeBorder: colors.accentBorder,
        badgeInk: colors.accentPrimary,
        sliderTrackMin: colors.accentPrimary,
        sliderThumb: colors.accentPrimary,
      };
    case 'dark':
      return {
        panelBg: colors.readerDarkChrome,
        controlBg: '#27302C',
        borderColor: '#303B36',
        inkColor: colors.readerDarkInk,
        secondaryInkColor: '#A7B4AD',
        badgeBg: '#1D332D',
        badgeBorder: '#2C4F45',
        badgeInk: '#CBE4DA',
        sliderTrackMin: '#7CCDB3',
        sliderThumb: '#7CCDB3',
      };
    case 'light':
    default:
      return {
        panelBg: colors.bgSurface,
        controlBg: colors.bgSubtle,
        borderColor: colors.borderSubtle,
        inkColor: colors.textPrimary,
        secondaryInkColor: colors.textSecondary,
        badgeBg: colors.accentTint,
        badgeBorder: colors.accentBorder,
        badgeInk: colors.accentPrimary,
        sliderTrackMin: colors.accentPrimary,
        sliderThumb: colors.accentPrimary,
      };
  }
}

/**
 * Controles sobrepostos do leitor (Tela 06): barra superior discreta e painel
 * inferior com slider de navegação rápida e acessos para Caderno e Aparência.
 */
export function ReaderOverlays({
  visible,
  title,
  currentPage,
  totalPages,
  activeNotebookName,
  theme,
  onBack,
  onSelectPage,
  onOpenNotebook,
  onOpenAppearance,
}: ReaderOverlaysProps) {
  const insets = useSafeAreaInsets();
  const [slidingPage, setSlidingPage] = useState<number | null>(null);
  const anim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const overlayColors = useMemo(() => getOverlayColors(theme), [theme]);

  useEffect(() => {
    if (!visible) {
      setSlidingPage(null);
    }

    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [visible, anim]);

  const safeCurrentPage = clampReaderPage(currentPage, totalPages);
  const displayPage = slidingPage ?? safeCurrentPage;
  const sliderMax = Math.max(1, totalPages);
  const progressPercent = calculateProgressPercent(displayPage, totalPages);

  const topBarTranslateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 0],
  });

  const bottomPanelTranslateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });

  const pageBadgeText =
    totalPages > 0 ? `Pág. ${displayPage} / ${totalPages}` : `Pág. ${displayPage}`;

  return (
    <View
      pointerEvents={visible ? 'box-none' : 'none'}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!visible}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, space.md) + space.sm,
            backgroundColor: overlayColors.panelBg,
            borderBottomColor: overlayColors.borderColor,
            opacity: anim,
            transform: [{ translateY: topBarTranslateY }],
          },
        ]}
      >
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Voltar para o workspace do livro"
          style={({ pressed }) => [
            styles.backButton,
            { backgroundColor: overlayColors.controlBg },
            pressed ? styles.buttonPressed : null,
          ]}
        >
          <ArrowLeft size={20} color={overlayColors.inkColor} strokeWidth={2.1} />
        </Pressable>

        <Text
          style={[styles.bookTitle, { color: overlayColors.inkColor }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {title}
        </Text>

        <View
          style={[
            styles.pageBadge,
            {
              backgroundColor: overlayColors.badgeBg,
              borderColor: overlayColors.badgeBorder,
            },
          ]}
        >
          <Text style={[styles.pageBadgeText, { color: overlayColors.badgeInk }]}>
            {pageBadgeText}
          </Text>
        </View>
      </Animated.View>

      <View pointerEvents="box-none" style={styles.spacer} />

      <Animated.View
        style={[
          styles.bottomPanel,
          {
            paddingBottom: Math.max(insets.bottom, space.lg) + space.xs,
            backgroundColor: overlayColors.panelBg,
            borderTopColor: overlayColors.borderColor,
            opacity: anim,
            transform: [{ translateY: bottomPanelTranslateY }],
          },
        ]}
      >
        <View style={styles.sliderHeader}>
          <Text style={[styles.sliderPageLabel, { color: overlayColors.inkColor }]}>
            Página {displayPage}
          </Text>
          <Text
            style={[
              styles.sliderMetaLabel,
              { color: overlayColors.secondaryInkColor },
            ]}
          >
            {totalPages > 0
              ? `${progressPercent}% de ${totalPages} páginas`
              : 'Carregando total de páginas'}
          </Text>
        </View>

        <Slider
          style={styles.slider}
          minimumValue={1}
          maximumValue={sliderMax}
          step={1}
          value={safeCurrentPage}
          disabled={totalPages <= 1}
          minimumTrackTintColor={overlayColors.sliderTrackMin}
          maximumTrackTintColor={overlayColors.borderColor}
          thumbTintColor={overlayColors.sliderThumb}
          accessibilityLabel="Selecionar página do livro"
          onValueChange={(value) => {
            const rounded = clampReaderPage(Math.round(value), totalPages);
            setSlidingPage(rounded);
          }}
          onSlidingComplete={(value) => {
            const target = clampReaderPage(Math.round(value), totalPages);
            setSlidingPage(null);
            onSelectPage(target);
          }}
        />

        <View style={styles.actionsRow}>
          <Pressable
            onPress={onOpenNotebook}
            accessibilityRole="button"
            accessibilityLabel={`Abrir painel do caderno ${activeNotebookName}`}
            style={({ pressed }) => [
              styles.primaryAction,
              pressed ? styles.buttonPressed : null,
            ]}
          >
            <BookMarked size={18} color={colors.accentOnPrimary} strokeWidth={2} />
            <Text
              style={styles.primaryActionLabel}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Caderno ({activeNotebookName})
            </Text>
          </Pressable>

          <Pressable
            onPress={onOpenAppearance}
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações de aparência da leitura"
            style={({ pressed }) => [
              styles.secondaryAction,
              {
                backgroundColor: overlayColors.controlBg,
                borderColor: overlayColors.borderColor,
              },
              pressed ? styles.buttonPressed : null,
            ]}
          >
            <SlidersHorizontal
              size={17}
              color={overlayColors.inkColor}
              strokeWidth={2}
            />
            <Text
              style={[styles.secondaryActionLabel, { color: overlayColors.inkColor }]}
            >
              Aparência
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    ...shadowCard,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookTitle: {
    ...typography.headingSm,
    flex: 1,
  },
  pageBadge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 1,
  },
  pageBadgeText: {
    ...typography.labelSm,
    fontVariant: ['tabular-nums'],
  },
  spacer: {
    flex: 1,
  },
  bottomPanel: {
    borderTopWidth: 1,
    borderTopLeftRadius: radius.sheetTop,
    borderTopRightRadius: radius.sheetTop,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    gap: space.sm,
    ...shadowSheet,
  },
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  sliderPageLabel: {
    ...typography.labelMd,
    fontVariant: ['tabular-nums'],
  },
  sliderMetaLabel: {
    ...typography.bodySm,
    fontVariant: ['tabular-nums'],
  },
  slider: {
    width: '100%',
    height: 36,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginTop: space.xs,
  },
  primaryAction: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primaryActionLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
    flexShrink: 1,
  },
  secondaryAction: {
    minHeight: 46,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  secondaryActionLabel: {
    ...typography.labelMd,
  },
  buttonPressed: {
    opacity: 0.84,
  },
});
