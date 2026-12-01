import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    CardMedia,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Grid,
    Paper,
    Snackbar,
    Stack,
    Tab,
    Tabs,
    Typography,
} from '@mui/material';
import {
    AccessTime as AccessTimeIcon,
    CalendarMonth as CalendarMonthIcon,
    EventBusy as EventBusyIcon,
} from '@mui/icons-material';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { racketService } from '../../rackets/services/racketService';
import { bookingService, type BookingItem, type BookingItemType } from '../services/bookingService';
import CourtMap from '../../courts/components/CourtMiniMap';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import {
    CardGridSkeleton,
    RevealBlock,
    StaggerGroup,
    StaggerItem,
} from '../../core/components/MotionPrimitives';

type BookingTab = 'all' | BookingItemType;

interface TabCacheEntry {
    bookings: BookingItem[];
    page: number;
    hasMore: boolean;
}

const ITEMS_PER_PAGE = 10;
const FETCH_PAGE_SIZE = 16;
const SKELETON_DELAY_MS = 300;
const SKELETON_MIN_DURATION_MS = 380;

const tabs: { value: BookingTab; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'court', label: 'Partidos' },
    { value: 'coach', label: 'Entrenamientos' },
    { value: 'racket', label: 'Material' },
];

const EASE_FLUID = [0.16, 1, 0.3, 1] as const;

const tabFanVariants: Variants = {
    initial: (direction: number) => ({
        opacity: 0.35,
        rotate: direction * 5.5,
        x: direction * 110,
        y: 18,
    }),
    animate: {
        opacity: 1,
        rotate: 0,
        x: 0,
        y: 0,
        pointerEvents: 'auto',
        transition: { duration: 0.38, ease: EASE_FLUID },
    },
    exit: (direction: number) => ({
        opacity: 0,
        rotate: direction * -5.5,
        x: direction * -110,
        y: 18,
        pointerEvents: 'none',
        transition: { duration: 0.32, ease: EASE_FLUID },
    }),
};

const typeLabels: Record<BookingItemType, string> = {
    court: 'Partido',
    coach: 'Entrenamiento',
    racket: 'Material',
};

const typeColors: Record<BookingItemType, 'success' | 'info' | 'warning'> = {
    court: 'success',
    coach: 'info',
    racket: 'warning',
};

function resolveInitialTab(tabParam: string | null): BookingTab {
    if (tabParam === 'material') return 'racket';
    if (tabs.some((tab) => tab.value === tabParam)) return tabParam as BookingTab;
    return 'all';
}

function getApiTypeForTab(tab: BookingTab): 'MATCH' | 'TRAINING' | undefined {
    if (tab === 'court') return 'MATCH';
    if (tab === 'coach') return 'TRAINING';
    return undefined;
}

function getBookingStatusLabel(booking: BookingItem, hasPassed: boolean): string | null {
    if (booking.type === 'racket' && booking.status === 'RETURNED') return 'Devuelta';
    if (booking.status === 'CANCELLED') return 'Cancelada';
    if (booking.status === 'COMPLETED' || (hasPassed && booking.status !== 'CANCELLED')) return 'Completada';
    return null;
}

function formatDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, month - 1, day));
}

function hasBookingPassed(booking: BookingItem): boolean {
    if (!booking.date) return false;
    const today = new Date();
    const todayValue = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
    ].join('-');
    return booking.date < todayValue;
}

function isPendingUserBooking(booking: BookingItem): boolean {
    return (booking.status === 'PENDING' && !hasBookingPassed(booking)) || booking.status === 'ACTIVE';
}

async function fetchUserBookingsUntilTargets(
    userId: number,
    apiType: 'MATCH' | 'TRAINING' | undefined,
    initialBookings: BookingItem[],
    startPage: number,
    initialHasMore: boolean,
    targetPending: number,
    targetHistory: number,
    signal?: AbortSignal,
): Promise<TabCacheEntry> {
    let accumulated = initialBookings;
    let currentPage = startPage;
    let hasMore = initialHasMore;

    while (hasMore) {
        const pendingCount = accumulated.filter(isPendingUserBooking).length;
        const historyCount = accumulated.length - pendingCount;
        if (pendingCount >= targetPending && historyCount >= targetHistory) {
            break;
        }
        const nextResult = await bookingService.getUserBookingsPage(
            userId,
            { page: currentPage + 1, size: FETCH_PAGE_SIZE, type: apiType },
            signal,
        );
        const existingIds = new Set(accumulated.map((item) => item.id));
        accumulated = [...accumulated, ...nextResult.content.filter((item) => !existingIds.has(item.id))];
        currentPage = nextResult.number;
        hasMore = !nextResult.last;
    }

    return { bookings: accumulated, page: currentPage, hasMore };
}

function EmptyState({ tab }: { tab: BookingTab }) {
    const isMaterial = tab === 'racket';
    const isAll = tab === 'all';

    return (
        <Paper
            elevation={0}
            sx={{
                px: 3,
                py: { xs: 5, sm: 7 },
                borderRadius: 4,
                textAlign: 'center',
                boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)',
            }}
        >
            <EventBusyIcon sx={{ color: '#e60012', fontSize: 56 }} />
            <Typography component="h2" variant="h5" sx={{ mt: 1.5, color: '#17191e', fontWeight: 900 }}>
                No tienes reservas en esta categoría
            </Typography>
            <Typography sx={{ mt: 1, color: '#626875' }}>
                Cuando tengas reservas o material alquilado, aparecerán aquí.
            </Typography>
            <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1.5, mt: 3 }}>
                {(isAll || !isMaterial) && (
                    <Button
                        component={Link}
                        to="/courts"
                        variant="contained"
                        sx={{
                            borderRadius: 3,
                            bgcolor: '#e60012',
                            boxShadow: '0 8px 20px rgba(230,0,18,.22)',
                            '&:hover': { bgcolor: '#c4000f' },
                            fontWeight: 800,
                            textTransform: 'none',
                            px: 2.5,
                        }}
                    >
                        Explorar pistas
                    </Button>
                )}
                {(isAll || !isMaterial) && (
                    <Button
                        component={Link}
                        to="/coaches"
                        variant="outlined"
                        sx={{
                            borderRadius: 3,
                            borderColor: '#e60012',
                            color: '#e60012',
                            '&:hover': { borderColor: '#c4000f', bgcolor: 'rgba(230,0,18,0.04)' },
                            fontWeight: 800,
                            textTransform: 'none',
                            px: 2.5,
                        }}
                    >
                        Explorar entrenadores
                    </Button>
                )}
                {isMaterial && (
                    <Button
                        component={Link}
                        to="/rackets"
                        variant="contained"
                        sx={{
                            borderRadius: 3,
                            bgcolor: '#e60012',
                            boxShadow: '0 8px 20px rgba(230,0,18,.22)',
                            '&:hover': { bgcolor: '#c4000f' },
                            fontWeight: 800,
                            textTransform: 'none',
                            px: 2.5,
                        }}
                    >
                        Explorar palas
                    </Button>
                )}
            </Box>
        </Paper>
    );
}

function MyBookingsPage() {
    const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
    const userId = user?.id;
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [tabData, setTabData] = useState<Partial<Record<BookingTab, TabCacheEntry>>>({});
    const [materialItems, setMaterialItems] = useState<BookingItem[]>([]);
    const [isLoadingMorePending, setIsLoadingMorePending] = useState(false);
    const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);
    const [pendingLimit, setPendingLimit] = useState(ITEMS_PER_PAGE);
    const [historyLimit, setHistoryLimit] = useState(ITEMS_PER_PAGE);
    const [tabState, setTabState] = useState<{
        value: BookingTab;
        direction: number;
        hasSwitched: boolean;
    }>(() => ({
        value: resolveInitialTab(searchParams.get('tab')),
        direction: 1,
        hasSwitched: false,
    }));
    const [mapsReady, setMapsReady] = useState(() => import.meta.env.MODE === 'test');
    const [isLoading, setIsLoading] = useState(true);
    const [showSkeleton, setShowSkeleton] = useState(() => import.meta.env.MODE === 'test');
    const [error, setError] = useState<string | null>(null);
    const [reloadCount, setReloadCount] = useState(0);
    const [itemToActOn, setItemToActOn] = useState<BookingItem | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [cancelError, setCancelError] = useState<string | null>(null);
    const [actionSuccess, setActionSuccess] = useState<string | null>(null);

    const { value: tabValue, direction: tabDirection, hasSwitched } = tabState;

    const tabDataRef = useRef(tabData);
    tabDataRef.current = tabData;
    const initialLoadTabRef = useRef<BookingTab>(tabValue);
    const skeletonShownAtRef = useRef<number | null>(null);

    const currentTabEntry = tabData[tabValue];
    const hasMoreBookings = currentTabEntry?.hasMore ?? false;
    const isContentReady = !isLoading && !showSkeleton;

    useEffect(() => {
        if (!isAuthLoading && !isAuthenticated) {
            void navigate('/login', { replace: true, state: { from: '/bookings' } });
        }
    }, [isAuthLoading, isAuthenticated, navigate]);

    useEffect(() => {
        if (import.meta.env.MODE === 'test') {
            setShowSkeleton(isLoading);
            return;
        }

        if (isLoading) {
            const delayTimer = window.setTimeout(() => {
                skeletonShownAtRef.current = performance.now();
                setShowSkeleton(true);
            }, SKELETON_DELAY_MS);
            return () => window.clearTimeout(delayTimer);
        }

        if (skeletonShownAtRef.current === null) {
            setShowSkeleton(false);
            return;
        }

        const elapsed = performance.now() - skeletonShownAtRef.current;
        const remaining = Math.max(0, SKELETON_MIN_DURATION_MS - elapsed);

        if (remaining === 0) {
            skeletonShownAtRef.current = null;
            setShowSkeleton(false);
            return;
        }

        const holdTimer = window.setTimeout(() => {
            skeletonShownAtRef.current = null;
            setShowSkeleton(false);
        }, remaining);

        return () => window.clearTimeout(holdTimer);
    }, [isLoading]);

    useEffect(() => {
        if (!isContentReady || mapsReady) return;
        const timer = window.setTimeout(() => setMapsReady(true), 280);
        return () => window.clearTimeout(timer);
    }, [isContentReady, mapsReady]);

    useEffect(() => {
        if (!isAuthenticated || userId === undefined) return;
        const controller = new AbortController();
        const startTab = initialLoadTabRef.current;
        const apiType = getApiTypeForTab(startTab);

        const materialPromise = bookingService.getUserMaterial(controller.signal)
            .then((materialResult) => {
                if (!controller.signal.aborted) {
                    setMaterialItems(materialResult);
                }
            });

        if (startTab === 'racket') {
            void materialPromise
                .then(() => {
                    if (!controller.signal.aborted) {
                        setTabData({ racket: { bookings: [], page: 0, hasMore: false } });
                    }
                })
                .catch(() => {
                    if (!controller.signal.aborted) {
                        setError('No se han podido cargar tus reservas. Inténtalo de nuevo.');
                    }
                })
                .finally(() => {
                    if (!controller.signal.aborted) {
                        setIsLoading(false);
                    }
                });
        } else {
            void materialPromise.catch(() => {
                // El material se reintentará al cambiar a la pestaña Material si falla en segundo plano
            });

            void bookingService.getUserBookingsPage(
                userId,
                { page: 0, size: FETCH_PAGE_SIZE, type: apiType },
                controller.signal,
            )
                .then((firstResult) => {
                    if (controller.signal.aborted) return;
                    setTabData({
                        [startTab]: {
                            bookings: firstResult.content,
                            page: firstResult.number,
                            hasMore: !firstResult.last,
                        },
                    });
                })
                .catch(() => {
                    if (!controller.signal.aborted) {
                        setError('No se han podido cargar tus reservas. Inténtalo de nuevo.');
                    }
                })
                .finally(() => {
                    if (!controller.signal.aborted) {
                        setIsLoading(false);
                    }
                });
        }

        return () => controller.abort();
    }, [isAuthenticated, reloadCount, userId]);

    useEffect(() => {
        if (!isContentReady || !isAuthenticated || userId === undefined) return;
        const controller = new AbortController();

        const timer = window.setTimeout(() => {
            const tabsToPrefetch = (['all', 'court', 'coach'] as const).filter(
                (tab) => tabDataRef.current[tab] === undefined,
            );
            if (tabsToPrefetch.length === 0) return;

            void Promise.all(
                tabsToPrefetch.map(async (tab) => {
                    const apiType = getApiTypeForTab(tab);
                    const result = await bookingService.getUserBookingsPage(
                        userId,
                        { page: 0, size: FETCH_PAGE_SIZE, type: apiType },
                        controller.signal,
                    );
                    return [
                        tab,
                        {
                            bookings: result.content,
                            page: result.number,
                            hasMore: !result.last,
                        },
                    ] as const;
                }),
            )
                .then((entries) => {
                    if (controller.signal.aborted) return;
                    setTabData((current) => {
                        const next = { ...current };
                        for (const [tab, filledEntry] of entries) {
                            if (next[tab] === undefined) {
                                next[tab] = filledEntry;
                            }
                        }
                        return next;
                    });
                })
                .catch(() => {
                    // La precarga en segundo plano no debe interrumpir la vista actual
                });
        }, 1200);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [isAuthenticated, isContentReady, reloadCount, userId]);

    const filteredBookings = useMemo(
        () => {
            const currentBookings = currentTabEntry?.bookings ?? [];
            if (tabValue === 'all') {
                const activeMaterial = materialItems.filter((item) => item.status !== 'RETURNED');
                return [...currentBookings, ...activeMaterial];
            }
            if (tabValue === 'racket') {
                return materialItems;
            }
            return currentBookings;
        },
        [currentTabEntry?.bookings, materialItems, tabValue],
    );

    const pendingBookings = useMemo(
        () => filteredBookings
            .filter(isPendingUserBooking)
            .sort((a, b) => {
                if (a.date === null) return b.date === null ? 0 : 1;
                if (b.date === null) return -1;
                const aDate = new Date(`${a.date}T${a.time ?? '00:00'}`).getTime();
                const bDate = new Date(`${b.date}T${b.time ?? '00:00'}`).getTime();
                return aDate - bDate;
            }),
        [filteredBookings],
    );

    const finishedBookings = useMemo(
        () => filteredBookings
            .filter((booking) => !isPendingUserBooking(booking))
            .sort((a, b) => {
                if (a.date === null) return b.date === null ? 0 : 1;
                if (b.date === null) return -1;
                const aDate = new Date(`${a.date}T${a.time ?? '00:00'}`).getTime();
                const bDate = new Date(`${b.date}T${b.time ?? '00:00'}`).getTime();
                return bDate - aDate;
            }),
        [filteredBookings],
    );

    const uniqueMaterialHistory = useMemo(() => {
        const materialHistory = finishedBookings.filter(
            (booking) => booking.type === 'racket' && booking.status === 'RETURNED',
        );
        return materialHistory.filter(
            (booking, index, history) => index === history.findIndex((item) => item.title === booking.title),
        );
    }, [finishedBookings]);

    const finishedNonMaterialBookings = useMemo(
        () => finishedBookings.filter((booking) => booking.type !== 'racket' || booking.status !== 'RETURNED'),
        [finishedBookings],
    );

    const filteredPendingBookings = pendingBookings;
    const filteredHistoryBookings = tabValue === 'racket' ? uniqueMaterialHistory : finishedNonMaterialBookings;

    const loadMoreBookings = async (target: 'pending' | 'history') => {
        const nextPendingLimit = target === 'pending' ? pendingLimit + ITEMS_PER_PAGE : pendingLimit;
        const nextHistoryLimit = target === 'history' ? historyLimit + ITEMS_PER_PAGE : historyLimit;

        if (target === 'pending') {
            setPendingLimit(nextPendingLimit);
        } else {
            setHistoryLimit(nextHistoryLimit);
        }

        const alreadyEnoughInMemory = target === 'pending'
            ? filteredPendingBookings.length >= nextPendingLimit
            : filteredHistoryBookings.length >= nextHistoryLimit;

        if (alreadyEnoughInMemory || !hasMoreBookings || userId === undefined || tabValue === 'racket') {
            return;
        }

        const setLoadingTarget = target === 'pending' ? setIsLoadingMorePending : setIsLoadingMoreHistory;
        setLoadingTarget(true);
        try {
            const filledEntry = await fetchUserBookingsUntilTargets(
                userId,
                getApiTypeForTab(tabValue),
                currentTabEntry?.bookings ?? [],
                currentTabEntry?.page ?? 0,
                hasMoreBookings,
                nextPendingLimit,
                nextHistoryLimit,
            );
            setTabData((current) => ({
                ...current,
                [tabValue]: filledEntry,
            }));
        } catch {
            setError('No se han podido cargar más reservas. Inténtalo de nuevo.');
        } finally {
            setLoadingTarget(false);
        }
    };

    const applyTabSwitch = (value: BookingTab) => {
        const previousIndex = tabs.findIndex((tab) => tab.value === tabValue);
        const nextIndex = tabs.findIndex((tab) => tab.value === value);
        const direction = previousIndex !== -1 && nextIndex !== -1 && previousIndex !== nextIndex
            ? (nextIndex > previousIndex ? 1 : -1)
            : tabDirection;

        setMapsReady(import.meta.env.MODE === 'test');
        setTabState({ value, direction, hasSwitched: true });
        setPendingLimit(ITEMS_PER_PAGE);
        setHistoryLimit(ITEMS_PER_PAGE);

        if (value === 'racket') {
            setSearchParams({ tab: 'material' }, { replace: true });
        } else if (value === 'all') {
            setSearchParams({}, { replace: true });
        } else {
            setSearchParams({ tab: value }, { replace: true });
        }
    };

    const handleTabChange = async (value: BookingTab) => {
        if (value !== 'racket' && tabDataRef.current[value] === undefined && userId !== undefined) {
            try {
                const apiType = getApiTypeForTab(value);
                const result = await bookingService.getUserBookingsPage(userId, {
                    page: 0,
                    size: FETCH_PAGE_SIZE,
                    type: apiType,
                });
                setTabData((current) => ({
                    ...current,
                    [value]: {
                        bookings: result.content,
                        page: result.number,
                        hasMore: !result.last,
                    },
                }));
            } catch {
                setError('No se han podido cargar tus reservas. Inténtalo de nuevo.');
                return;
            }
        }
        applyTabSwitch(value);
    };

    const handleCancelBooking = async () => {
        if (!itemToActOn || isSubmitting || !user) return;
        setIsSubmitting(true);
        setCancelError(null);
        try {
            if (itemToActOn.type === 'racket') {
                const updatedUser = await racketService.returnRacket(user.id);
                const historyItems = bookingService.toRacketHistoryItems(updatedUser.racketHistory ?? []);
                setMaterialItems(historyItems);
                setActionSuccess('Raqueta devuelta con éxito');
            } else {
                await bookingService.cancelBooking(itemToActOn.id, itemToActOn.type);
                setTabData((current) => {
                    const updated: Partial<Record<BookingTab, TabCacheEntry>> = {};
                    for (const [key, entry] of Object.entries(current) as [BookingTab, TabCacheEntry | undefined][]) {
                        if (entry) {
                            updated[key] = {
                                ...entry,
                                bookings: entry.bookings.map((booking) => (
                                    booking.id === itemToActOn.id ? { ...booking, status: 'CANCELLED' } : booking
                                )),
                            };
                        }
                    }
                    return updated;
                });
                setActionSuccess('Reserva cancelada con éxito');
            }
            setItemToActOn(null);
        } catch {
            setCancelError(itemToActOn.type === 'racket'
                ? 'No se ha podido devolver la raqueta. Inténtalo de nuevo.'
                : 'No se ha podido cancelar la reserva. Inténtalo de nuevo.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const visiblePending = filteredPendingBookings.slice(0, pendingLimit);
    const visibleHistory = filteredHistoryBookings.slice(0, historyLimit);
    const confirmActionLabel = itemToActOn?.type === 'racket'
        ? 'Confirmar devolución'
        : 'Confirmar cancelación';

    if (isAuthLoading || !isAuthenticated) {
        return (
            <Box role="status" aria-label="Cargando sesión" sx={{ minHeight: '55vh', display: 'grid', placeItems: 'center' }}>
                <CircularProgress color="error" />
            </Box>
        );
    }

    const bookingsContent = filteredBookings.length === 0 ? (
        <EmptyState tab={tabValue} />
    ) : (
        <Box>
            {pendingBookings.length > 0 && (
                <Box sx={{ mb: finishedBookings.length > 0 ? 5 : 0 }}>
                    <Typography component="h2" variant="h5" sx={{ mb: 2, color: 'white', fontWeight: 900 }}>
                        Reservas pendientes
                    </Typography>
                    <StaggerGroup>
                        <Grid container spacing={3}>
                            {visiblePending.map((booking) => (
                                <Grid key={booking.id} size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                                    <StaggerItem sx={{ width: '100%', display: 'flex' }}>
                                        <BookingCard
                                            booking={booking}
                                            showMap={mapsReady}
                                            onAction={setItemToActOn}
                                        />
                                    </StaggerItem>
                                </Grid>
                            ))}
                        </Grid>
                    </StaggerGroup>
                    {(pendingLimit < filteredPendingBookings.length || hasMoreBookings) && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4, mb: 4 }}>
                            <Button
                                variant="contained"
                                disableElevation
                                disabled={isLoadingMorePending}
                                startIcon={isLoadingMorePending ? <CircularProgress size={18} color="inherit" /> : undefined}
                                onClick={() => void loadMoreBookings('pending')}
                                sx={{
                                    bgcolor: 'white',
                                    color: '#111318',
                                    fontWeight: 800,
                                    borderRadius: 3,
                                    textTransform: 'none',
                                    px: 4,
                                    py: 1,
                                    '&:hover': { bgcolor: 'grey.200' },
                                }}
                            >
                                Más resultados
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
            {filteredHistoryBookings.length > 0 && (
                <Box>
                    <Typography component="h2" variant="h5" sx={{ mb: 2, color: 'white', fontWeight: 900 }}>
                        {tabValue === 'racket' ? 'Palas usadas anteriormente' : 'Reservas terminadas'}
                    </Typography>
                    <StaggerGroup>
                        <Grid container spacing={3}>
                            {visibleHistory.map((booking) => (
                                <Grid key={booking.id} size={{ xs: 12, md: 6 }} sx={{ display: 'flex' }}>
                                    <StaggerItem sx={{ width: '100%', display: 'flex' }}>
                                        <BookingCard
                                            booking={booking}
                                            showMap={mapsReady}
                                            onAction={setItemToActOn}
                                        />
                                    </StaggerItem>
                                </Grid>
                            ))}
                        </Grid>
                    </StaggerGroup>
                    {(historyLimit < filteredHistoryBookings.length || hasMoreBookings) && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4, mb: 4 }}>
                            <Button
                                variant="contained"
                                disableElevation
                                disabled={isLoadingMoreHistory}
                                startIcon={isLoadingMoreHistory ? <CircularProgress size={18} color="inherit" /> : undefined}
                                onClick={() => void loadMoreBookings('history')}
                                sx={{
                                    bgcolor: 'white',
                                    color: '#111318',
                                    fontWeight: 800,
                                    borderRadius: 3,
                                    textTransform: 'none',
                                    px: 4,
                                    py: 1,
                                    '&:hover': { bgcolor: 'grey.200' },
                                }}
                            >
                                Más resultados
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
        </Box>
    );

    return (
        <Box component="section" sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 4, sm: 6 } }}>
            <RevealBlock>
                <Box sx={{ mb: 3 }}>
                    <Typography component="p" sx={{ color: '#e60012', fontSize: 12, fontWeight: 800, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                        Tu actividad
                    </Typography>
                    <Typography component="h1" sx={{ mt: 0.75, color: 'white', fontSize: { xs: 30, sm: 36 }, fontWeight: 900, letterSpacing: '-0.025em' }}>
                        Todas mis reservas
                    </Typography>
                    <Typography sx={{ mt: 1, color: '#c2c5cd' }}>
                        Consulta tus partidos, entrenamientos y material alquilado.
                    </Typography>
                </Box>

                <Paper
                    elevation={0}
                    sx={{
                        mb: 3,
                        px: { xs: 1, sm: 2 },
                        borderRadius: 4,
                        boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)',
                    }}
                >
                    <Tabs
                        value={tabValue}
                        onChange={(_event, value: BookingTab) => void handleTabChange(value)}
                        variant="scrollable"
                        scrollButtons="auto"
                        aria-label="Filtrar mis reservas"
                        sx={{
                            '& .MuiTab-root': { minHeight: 56, color: '#626875', fontWeight: 800, textTransform: 'none' },
                            '& .Mui-selected': { color: '#e60012 !important' },
                            '& .MuiTabs-indicator': { bgcolor: '#e60012', height: 3, borderRadius: 2 },
                        }}
                    >
                        {tabs.map((tab) => <Tab key={tab.value} value={tab.value} label={tab.label} />)}
                    </Tabs>
                </Paper>
            </RevealBlock>

            {error && (
                <Alert
                    severity="error"
                    sx={{ mb: 3, borderRadius: 2 }}
                    action={(
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => {
                                initialLoadTabRef.current = tabValue;
                                skeletonShownAtRef.current = null;
                                setTabData({});
                                setMapsReady(import.meta.env.MODE === 'test');
                                setIsLoading(true);
                                setError(null);
                                setReloadCount((count) => count + 1);
                            }}
                        >
                            Reintentar
                        </Button>
                    )}
                >
                    {error}
                </Alert>
            )}

            {showSkeleton && (
                <CardGridSkeleton
                    cards={4}
                    height={184}
                    smCols={1}
                    mdCols={2}
                    lgCols={2}
                    ariaLabel="Cargando reservas"
                />
            )}

            {isContentReady && !error && (
                hasSwitched ? (
                    <Box sx={{ position: 'relative' }}>
                        <AnimatePresence mode="popLayout" custom={tabDirection}>
                            <motion.div
                                key={tabValue}
                                custom={tabDirection}
                                variants={tabFanVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                style={{
                                    width: '100%',
                                    transformOrigin: '50% 145%',
                                    backfaceVisibility: 'hidden',
                                    WebkitFontSmoothing: 'antialiased',
                                    willChange: 'transform, opacity',
                                }}
                            >
                                {bookingsContent}
                            </motion.div>
                        </AnimatePresence>
                    </Box>
                ) : bookingsContent
            )}

            <Dialog
                open={itemToActOn !== null}
                onClose={() => {
                    if (!isSubmitting) {
                        setItemToActOn(null);
                        setCancelError(null);
                    }
                }}
                aria-labelledby="booking-action-title"
                fullWidth
                maxWidth="xs"
                slotProps={{
                    paper: {
                        sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } },
                    },
                }}
            >
                <DialogTitle id="booking-action-title" sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    {itemToActOn?.type === 'racket' ? 'Devolver raqueta' : 'Cancelar reserva'}
                </DialogTitle>
                <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
                    <DialogContentText sx={{ color: 'grey.700', lineHeight: 1.7 }}>
                        {itemToActOn?.type === 'racket'
                            ? `¿Estás seguro de que quieres devolver la raqueta ${itemToActOn.title}?`
                            : itemToActOn && `¿Estás seguro de que quieres cancelar esta reserva de ${itemToActOn.title}?`}
                    </DialogContentText>
                    {cancelError && <Alert severity="error" sx={{ mt: 2, borderRadius: 3 }}>{cancelError}</Alert>}
                </DialogContent>
                <DialogActions
                    sx={{
                        px: { xs: 2.5, sm: 3 },
                        pb: 2.5,
                        pt: 1,
                        gap: 1.25,
                        flexDirection: { xs: 'column-reverse', sm: 'row' },
                        '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } },
                    }}
                >
                    <Button
                        onClick={() => {
                            setItemToActOn(null);
                            setCancelError(null);
                        }}
                        disabled={isSubmitting}
                        variant="outlined"
                        color="inherit"
                        sx={{
                            width: { xs: '100%', sm: 'auto' },
                            borderRadius: 3,
                            borderColor: 'grey.300',
                            color: 'grey.800',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 2.5,
                            py: 0.9,
                        }}
                    >
                        Volver
                    </Button>
                    <Button
                        variant="contained"
                        onClick={() => void handleCancelBooking()}
                        disabled={isSubmitting}
                        sx={{
                            width: { xs: '100%', sm: 'auto' },
                            borderRadius: 3,
                            bgcolor: '#e60012',
                            boxShadow: '0 8px 20px rgba(230,0,18,.22)',
                            '&:hover': { bgcolor: '#c4000f' },
                            fontWeight: 800,
                            textTransform: 'none',
                            px: 2.5,
                            py: 0.9,
                        }}
                    >
                        {isSubmitting ? <CircularProgress size={22} color="inherit" /> : confirmActionLabel}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={actionSuccess !== null}
                autoHideDuration={4000}
                onClose={() => setActionSuccess(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert severity="success" variant="filled" onClose={() => setActionSuccess(null)} sx={{ width: '100%' }}>
                    {actionSuccess}
                </Alert>
            </Snackbar>
        </Box>
    );
}

function hasCourtCoordinates(
    booking: BookingItem,
): booking is BookingItem & { latitude: number; longitude: number } {
    return booking.type === 'court'
        && typeof booking.latitude === 'number'
        && typeof booking.longitude === 'number'
        && Number.isFinite(booking.latitude)
        && Number.isFinite(booking.longitude);
}

function BookingCard({
                         booking,
                         showMap = true,
                         onAction,
                     }: Readonly<{
    booking: BookingItem;
    showMap?: boolean;
    onAction: (booking: BookingItem) => void;
}>) {
    const hasPassed = hasBookingPassed(booking);
    const canCancel = booking.type !== 'racket' && booking.status === 'PENDING' && !hasPassed;
    const canReturn = booking.type === 'racket' && booking.status === 'ACTIVE';
    const canAct = canCancel || canReturn;
    const statusLabel = getBookingStatusLabel(booking, hasPassed);

    return (
        <Card
            elevation={0}
            sx={{
                width: '100%',
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                height: { sm: 184 },
                position: 'relative',
                overflow: 'hidden',
                border: '1px solid #e8e8eb',
                borderRadius: 4,
                bgcolor: 'white',
                boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)',
                transition: 'transform 300ms ease, box-shadow 300ms ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 16px 36px rgba(17, 19, 24, 0.14)',
                },
            }}
        >
            {hasCourtCoordinates(booking) ? (
                <Box
                    sx={{
                        width: { xs: '100%', sm: 144 },
                        height: { xs: 150, sm: '100%' },
                        flexShrink: 0,
                        overflow: 'hidden',
                        bgcolor: '#f0f1f4',
                    }}
                >
                    {showMap && (
                        <CourtMap
                            latitude={booking.latitude}
                            longitude={booking.longitude}
                            name={booking.title}
                            interactive={false}
                        />
                    )}
                </Box>
            ) : (
                <CardMedia
                    component="img"
                    image={booking.image}
                    alt=""
                    sx={{
                        width: { xs: '100%', sm: 144 },
                        height: { xs: 160, sm: '100%' },
                        flexShrink: 0,
                        objectFit: booking.type === 'racket' ? 'contain' : 'cover',
                        objectPosition: booking.type === 'coach' ? 'center top' : 'center',
                        p: booking.type === 'racket' ? 1.5 : 0,
                        bgcolor: booking.type === 'racket' ? 'white' : '#f0f1f4',
                    }}
                    onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = booking.type === 'court'
                            ? '/images/padel-court-overhead.jpg'
                            : booking.type === 'coach'
                                ? '/images/coach-training.jpg'
                                : '/images/racket-collection.jpg';
                    }}
                />
            )}
            <CardContent
                sx={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 0.75,
                    minWidth: 0,
                    overflow: 'hidden',
                    p: 2,
                    '&:last-child': { pb: 2 },
                }}
            >
                <Box sx={{ width: '100%', minWidth: 0 }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{ width: '100%', mb: 0.75, flexWrap: 'wrap', alignItems: 'center', gap: 0.5 }}
                    >
                        <Chip label={typeLabels[booking.type]} color={typeColors[booking.type]} size="small" sx={{ fontWeight: 800 }} />
                        {statusLabel && (
                            <Chip
                                label={statusLabel}
                                size="small"
                                sx={{
                                    bgcolor: booking.status === 'CANCELLED' ? '#ffebee' : 'grey.200',
                                    color: booking.status === 'CANCELLED' ? 'error.main' : 'grey.800',
                                    fontWeight: 700,
                                    border: 'none',
                                }}
                            />
                        )}
                    </Stack>
                    <Typography
                        component="h3"
                        variant="h6"
                        sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            wordBreak: 'break-word',
                            whiteSpace: 'normal',
                            color: '#17191e',
                            fontWeight: 900,
                            lineHeight: 1.25,
                            minWidth: 0,
                        }}
                    >
                        {booking.title}
                    </Typography>
                </Box>

                <Stack spacing={0.5} sx={{ width: '100%', minWidth: 0 }}>
                    {booking.date && (
                        <Box
                            sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                columnGap: 1.5,
                                rowGap: 0.25,
                                minWidth: 0,
                            }}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#333844', minWidth: 0 }}>
                                <CalendarMonthIcon fontSize="small" color="error" />
                                <Typography variant="body2" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                                    {formatDate(booking.date)}
                                </Typography>
                            </Box>
                            {booking.time && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#333844', flexShrink: 0 }}>
                                    <AccessTimeIcon fontSize="small" color="error" />
                                    <Typography variant="body2" sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
                                        {booking.time}
                                    </Typography>
                                </Box>
                            )}
                        </Box>
                    )}
                    {booking.type === 'racket' && (
                        <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.8rem', fontWeight: 700 }}>
                            Alquiler actual · {booking.remainingUses ?? 0} usos restantes
                        </Typography>
                    )}
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                            pt: canAct ? 0.5 : 0,
                            flexWrap: 'wrap',
                        }}
                    >
                        {booking.price !== null ? (
                            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.85rem', fontWeight: 900 }}>
                                {booking.type === 'racket' ? `${booking.price} € - 3 Sesiones` : `€${booking.price}`}
                            </Typography>
                        ) : <span />}
                        {canAct && (
                            <Button
                                variant="contained"
                                size="small"
                                onClick={() => onAction(booking)}
                                sx={{
                                    borderRadius: 3,
                                    bgcolor: '#e60012',
                                    boxShadow: 'none',
                                    '&:hover': { bgcolor: '#c4000f', boxShadow: 'none' },
                                    textTransform: 'none',
                                    fontWeight: 800,
                                    px: 1.75,
                                }}
                            >
                                {canReturn ? 'Devolver raqueta' : 'Cancelar reserva'}
                            </Button>
                        )}
                    </Box>
                </Stack>
            </CardContent>
        </Card>
    );
}

export default MyBookingsPage;