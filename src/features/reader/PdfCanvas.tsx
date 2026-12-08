import { AlertCircle, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, {
  Component,
  type ComponentType,
  type ReactNode,
  type RefAttributes,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  NativeModules,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TurboModuleRegistry,
  UIManager,
  View,
} from 'react-native';
import type { PdfProps, PdfRef } from 'react-native-pdf';
import type { ReaderTheme, ReadingNavigationMode } from '../../domain/types';
import { colors, radius, shadowCard, space, typography } from '../../theme/tokens';
import { clampReaderPage, getReaderThemePalette } from './readerThemeStyles';

type NativePdfComponent = ComponentType<PdfProps & RefAttributes<PdfRef>>;

export interface PdfCanvasProps {
  fileUri: string;
  page: number;
  totalPages: number;
  theme: ReaderTheme;
  navigationMode: ReadingNavigationMode;
  controlsVisible: boolean;
  fileExists?: boolean;
  onLoadComplete?: (totalPages: number) => void;
  onPageChanged?: (page: number, totalPages: number) => void;
  onPageSingleTap?: () => void;
  onError?: (error: Error) => void;
  onBack: () => void;
}

interface PdfErrorBoundaryProps {
  children: ReactNode;
  onError: (error: Error) => void;
}

interface PdfErrorBoundaryState {
  hasError: boolean;
}

class PdfErrorBoundary extends Component<PdfErrorBoundaryProps, PdfErrorBoundaryState> {
  state: PdfErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PdfErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError(error);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

/**
 * Resolve `react-native-pdf` somente quando os módulos nativos exigidos
 * (`RNPDFPdfView` e `ReactNativeBlobUtil`) estão registrados no runtime atual.
 * Evita crashes no Expo Go padrão ou em ambientes de teste sem build nativo.
 */
function resolveNativePdfComponent(): NativePdfComponent | null {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios' && Platform.OS !== 'windows') {
    return null;
  }

  try {
    const hasPdfView =
      typeof UIManager?.hasViewManagerConfig === 'function'
        ? UIManager.hasViewManagerConfig('RNPDFPdfView')
        : false;

    const hasBlobUtil =
      typeof TurboModuleRegistry?.get === 'function'
        ? TurboModuleRegistry.get('ReactNativeBlobUtil') != null
        : Boolean(NativeModules?.ReactNativeBlobUtil);

    if (!hasPdfView || !hasBlobUtil) {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('react-native-pdf') as { default?: NativePdfComponent } | NativePdfComponent;
    const component =
      typeof loaded === 'function'
        ? loaded
        : typeof loaded?.default === 'function'
          ? loaded.default
          : null;

    return component;
  } catch {
    return null;
  }
}

export function PdfCanvas({
  fileUri,
  page,
  totalPages,
  theme,
  navigationMode,
  controlsVisible,
  fileExists = true,
  onLoadComplete,
  onPageChanged,
  onPageSingleTap,
  onError,
  onBack,
}: PdfCanvasProps) {
  const palette = useMemo(() => getReaderThemePalette(theme), [theme]);
  const PdfComponent = useMemo(() => resolveNativePdfComponent(), []);
  const pdfRef = useRef<PdfRef>(null);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPdfLoaded, setIsPdfLoaded] = useState(false);

  // Mantém a página inicial estável por instância de <Pdf> para que onPageChanged não
  // atualize a prop `page` durante a rolagem e dispare recarregamento nativo em drawPdf().
  const [mountConfig, setMountConfig] = useState<{
    key: string;
    initialPage: number;
  }>(() => ({
    key: `${fileUri}:${navigationMode}`,
    initialPage: clampReaderPage(page, totalPages),
  }));

  const isLoadedRef = useRef(false);
  const lastReportedPageRef = useRef<number>(mountConfig.initialPage);
  const pendingJumpPageRef = useRef<number | null>(null);
  const latestPageRef = useRef(page);
  latestPageRef.current = page;

  const latestTotalPagesRef = useRef(totalPages);
  latestTotalPagesRef.current = totalPages;

  useEffect(() => {
    const nextKey = `${fileUri}:${navigationMode}`;
    setMountConfig((prev) => {
      if (prev.key === nextKey) {
        return prev;
      }
      const nextInitialPage = clampReaderPage(latestPageRef.current, latestTotalPagesRef.current);
      isLoadedRef.current = false;
      pendingJumpPageRef.current = null;
      lastReportedPageRef.current = nextInitialPage;
      setLoadError(null);
      return {
        key: nextKey,
        initialPage: nextInitialPage,
      };
    });
  }, [fileUri, navigationMode]);

  useEffect(() => {
    setLoadError(null);
  }, [fileUri]);

  useEffect(() => {
    setIsPdfLoaded(false);
  }, [mountConfig.key, fileUri]);

  useEffect(() => {
    const targetPage = clampReaderPage(page, totalPages);
    if (lastReportedPageRef.current === targetPage) {
      return;
    }

    lastReportedPageRef.current = targetPage;
    if (isLoadedRef.current && pdfRef.current) {
      pdfRef.current.setPage(targetPage);
    } else {
      pendingJumpPageRef.current = targetPage;
    }
  }, [page, totalPages]);

  const pdfSource = useMemo(() => ({ uri: fileUri, cache: false }), [fileUri]);

  const handleLoadComplete = useCallback(
    (loadedPages: number) => {
      isLoadedRef.current = true;
      setIsPdfLoaded(true);
      setLoadError(null);
      onLoadComplete?.(loadedPages);

      if (pendingJumpPageRef.current !== null) {
        const target = clampReaderPage(pendingJumpPageRef.current, loadedPages);
        pendingJumpPageRef.current = null;
        lastReportedPageRef.current = target;
        pdfRef.current?.setPage(target);
      }
    },
    [onLoadComplete],
  );

  const handlePageChanged = useCallback(
    (nextPage: number, nextTotalPages: number) => {
      const effectiveTotal = nextTotalPages > 0 ? nextTotalPages : latestTotalPagesRef.current;
      const clamped = clampReaderPage(nextPage, effectiveTotal);
      lastReportedPageRef.current = clamped;
      onPageChanged?.(clamped, effectiveTotal);
    },
    [onPageChanged],
  );

  const handleSingleTap = useCallback(() => {
    onPageSingleTap?.();
  }, [onPageSingleTap]);

  const handleError = useCallback(
    (error: unknown) => {
      const normalizedError =
        error instanceof Error
          ? error
          : new Error('Não foi possível renderizar este arquivo PDF.');
      setIsPdfLoaded(true);
      setLoadError(normalizedError.message);
      onError?.(normalizedError);
    },
    [onError],
  );

  const handleStepPage = useCallback(
    (delta: -1 | 1) => {
      const effectiveTotal = latestTotalPagesRef.current;
      const target = clampReaderPage(latestPageRef.current + delta, effectiveTotal);
      if (target === latestPageRef.current) {
        return;
      }
      lastReportedPageRef.current = target;
      pdfRef.current?.setPage(target);
      onPageChanged?.(target, effectiveTotal);
    },
    [onPageChanged],
  );

  const canStepPrev = page > 1;
  const canStepNext = totalPages <= 0 || page < totalPages;
  const showHorizontalTabs =
    navigationMode === 'horizontal' &&
    !controlsVisible &&
    fileExists &&
    PdfComponent !== null &&
    loadError === null;

  const renderFallbackState = (
    title: string,
    description: string,
    allowTapToggle: boolean,
    isError = false,
  ) => {
    const surfaceBg = theme === 'light' ? colors.bgCanvas : palette.surfaceColor;
    const borderColor =
      theme === 'dark'
        ? '#2C3530'
        : theme === 'sepia'
          ? '#D8CCB4'
          : colors.borderSubtle;
    const secondaryInk =
      theme === 'dark'
        ? '#A7B4AD'
        : theme === 'sepia'
          ? '#6B5A48'
          : colors.textSecondary;

    return (
      <Pressable
        onPress={allowTapToggle ? handleSingleTap : undefined}
        disabled={!allowTapToggle}
        style={[styles.fallbackContainer, { backgroundColor: palette.backgroundColor }]}
      >
        <View
          style={[
            styles.fallbackCard,
            { backgroundColor: surfaceBg, borderColor },
          ]}
        >
          <View
            style={[
              styles.fallbackIconBox,
              isError ? styles.fallbackIconError : styles.fallbackIconNormal,
            ]}
          >
            {isError ? (
              <AlertCircle size={24} color={colors.statusDanger} strokeWidth={2} />
            ) : (
              <BookOpen size={24} color={colors.accentPrimary} strokeWidth={2} />
            )}
          </View>

          <Text style={[styles.fallbackTitle, { color: palette.inkColor }]}>
            {title}
          </Text>
          <Text style={[styles.fallbackDescription, { color: secondaryInk }]}>
            {description}
          </Text>

          <Pressable
            onPress={(event) => {
              event.stopPropagation?.();
              onBack();
            }}
            accessibilityRole="button"
            accessibilityLabel="Voltar para o workspace do livro"
            style={({ pressed }) => [
              styles.fallbackButton,
              pressed ? styles.fallbackButtonPressed : null,
            ]}
          >
            <Text style={styles.fallbackButtonLabel}>Voltar</Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  if (!fileExists) {
    return renderFallbackState(
      'Arquivo do livro não encontrado',
      'A cópia local deste PDF não foi encontrada no aparelho. Volte ao workspace ou importe o livro novamente pela biblioteca.',
      false,
      true,
    );
  }

  if (PdfComponent === null) {
    return renderFallbackState(
      'Leitor de PDF indisponível aqui',
      'A leitura nativa de páginas em PDF funciona na versão instalada do aplicativo no aparelho. Seus cadernos e anotações continuam disponíveis normalmente.',
      true,
      false,
    );
  }

  if (loadError !== null) {
    return renderFallbackState(
      'Não foi possível abrir este PDF',
      'O arquivo pode estar protegido por senha ou danificado no armazenamento. Volte ao workspace para verificar o livro.',
      false,
      true,
    );
  }

  const tabBorderColor =
    theme === 'dark'
      ? '#2F3934'
      : theme === 'sepia'
        ? '#D6C8AC'
        : colors.borderSubtle;

  return (
    <View style={[styles.root, { backgroundColor: palette.backgroundColor }]}>
      <View style={[styles.pdfWrapper, palette.pdfWrapperStyle]}>
        <PdfErrorBoundary onError={handleError}>
          <PdfComponent
            key={mountConfig.key}
            ref={pdfRef}
            source={pdfSource}
            page={mountConfig.initialPage}
            horizontal={navigationMode === 'horizontal'}
            enablePaging={navigationMode === 'horizontal'}
            fitPolicy={0}
            enableAntialiasing
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            spacing={navigationMode === 'horizontal' ? 0 : 12}
            style={styles.pdfFill}
            progressContainerStyle={[
              styles.progressContainer,
              { backgroundColor: palette.backgroundColor },
            ]}
            renderActivityIndicator={() => <></>}
            onLoadComplete={(numberOfPages) => handleLoadComplete(numberOfPages)}
            onPageChanged={handlePageChanged}
            onPageSingleTap={handleSingleTap}
            onError={handleError}
          />
        </PdfErrorBoundary>
      </View>

      {palette.overlayStyle ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, palette.overlayStyle]}
        />
      ) : null}

      {!isPdfLoaded && loadError === null ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.loadingState,
            { backgroundColor: palette.backgroundColor },
          ]}
        >
          <ActivityIndicator
            size="large"
            color={theme === 'dark' ? '#7CCDB3' : colors.accentPrimary}
          />
          <Text style={[styles.loadingLabel, { color: palette.inkColor }]}>
            Abrindo páginas do livro...
          </Text>
        </View>
      ) : null}

      {showHorizontalTabs ? (
        <View pointerEvents="box-none" style={styles.tabsLayer}>
          <Pressable
            onPress={() => handleStepPage(-1)}
            disabled={!canStepPrev}
            hitSlop={{ top: 12, bottom: 12, right: 12, left: 0 }}
            accessibilityRole="button"
            accessibilityLabel="Página anterior"
            style={({ pressed }) => [
              styles.pageTurnTab,
              styles.pageTurnTabLeft,
              {
                backgroundColor: palette.surfaceColor,
                borderColor: tabBorderColor,
              },
              !canStepPrev ? styles.pageTurnTabDisabled : null,
              pressed && canStepPrev ? styles.pageTurnTabPressed : null,
            ]}
          >
            <ChevronLeft size={18} color={palette.inkColor} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            onPress={() => handleStepPage(1)}
            disabled={!canStepNext}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 0 }}
            accessibilityRole="button"
            accessibilityLabel="Próxima página"
            style={({ pressed }) => [
              styles.pageTurnTab,
              styles.pageTurnTabRight,
              {
                backgroundColor: palette.surfaceColor,
                borderColor: tabBorderColor,
              },
              !canStepNext ? styles.pageTurnTabDisabled : null,
              pressed && canStepNext ? styles.pageTurnTabPressed : null,
            ]}
          >
            <ChevronRight size={18} color={palette.inkColor} strokeWidth={2.2} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pdfWrapper: {
    flex: 1,
  },
  pdfFill: {
    flex: 1,
    backgroundColor: colors.bgSurface,
  },
  progressContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
  loadingLabel: {
    ...typography.bodyMd,
  },
  tabsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTurnTab: {
    width: 30,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    opacity: 0.88,
    ...shadowCard,
  },
  pageTurnTabLeft: {
    borderLeftWidth: 0,
    borderTopRightRadius: radius.md,
    borderBottomRightRadius: radius.md,
  },
  pageTurnTabRight: {
    borderRightWidth: 0,
    borderTopLeftRadius: radius.md,
    borderBottomLeftRadius: radius.md,
  },
  pageTurnTabDisabled: {
    opacity: 0.25,
  },
  pageTurnTabPressed: {
    opacity: 1,
  },
  fallbackContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  fallbackCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: space.xxl,
    alignItems: 'center',
    gap: space.md,
    ...shadowCard,
  },
  fallbackIconBox: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  fallbackIconNormal: {
    backgroundColor: colors.accentTint,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  fallbackIconError: {
    backgroundColor: colors.statusDangerTint,
  },
  fallbackTitle: {
    ...typography.headingLg,
    textAlign: 'center',
  },
  fallbackDescription: {
    ...typography.bodyMd,
    textAlign: 'center',
  },
  fallbackButton: {
    marginTop: space.sm,
    minHeight: 44,
    paddingHorizontal: space.xxl,
    borderRadius: radius.pill,
    backgroundColor: colors.accentPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackButtonPressed: {
    opacity: 0.88,
  },
  fallbackButtonLabel: {
    ...typography.labelMd,
    color: colors.accentOnPrimary,
  },
});
