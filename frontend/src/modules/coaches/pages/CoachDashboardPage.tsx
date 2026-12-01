import { useEffect, useState } from 'react';
import {
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material';
import api from '../../../service/api';
import { authService } from '../../auth/services/authService';
import {
    coachService,
    type CoachBookingItem,
    type CoachBookingSection,
} from '../services/coachService';
import {
    ListSkeleton,
    StaggerGroup,
    StaggerItem,
} from '../../core/components/MotionPrimitives';

const PAGE_SIZE = 10;

const cardSx = {
    borderRadius: 4,
    border: '1px solid #e8e8eb',
    bgcolor: 'white',
    color: 'grey.900',
    boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)',
};

function initials(name: string) {
    return name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
}

function formatDate(value: string) {
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, month - 1, day));
}

function formatTime(value: string) {
    return value.slice(0, 5);
}

function isPending(booking: CoachBookingItem) {
    const today = new Date();
    const todayValue = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
    ].join('-');
    return booking.booking.bookingDate >= todayValue && booking.booking.status === 'PENDING';
}

function hasBookingScore(booking: CoachBookingItem) {
    const score = booking.booking.score;
    return score !== null && score !== undefined && score.trim() !== '';
}

function isPendingEvaluation(booking: CoachBookingItem) {
    return booking.booking.status === 'COMPLETED' && !hasBookingScore(booking);
}

function compareCompletedBookings(a: CoachBookingItem, b: CoachBookingItem) {
    const aPendingEval = isPendingEvaluation(a);
    const bPendingEval = isPendingEvaluation(b);

    if (aPendingEval !== bPendingEval) {
        return aPendingEval ? -1 : 1;
    }

    const dateComparison = b.booking.bookingDate.localeCompare(a.booking.bookingDate);
    if (dateComparison !== 0) {
        return dateComparison;
    }

    return b.booking.startTime.localeCompare(a.booking.startTime);
}

function mergeUniqueBookings(current: CoachBookingItem[], incoming: CoachBookingItem[]) {
    const existingIds = new Set(current.map((item) => item.booking.id));
    return [...current, ...incoming.filter((item) => !existingIds.has(item.booking.id))];
}

const SCORE_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function getScoreDescription(score: number | null): string {
    if (score === null) return 'Selecciona una puntuación del 0 al 10';
    if (score === 0) return 'Nivel muy por debajo del actual';
    if (score < 5) return 'Nivel por debajo del actual';
    if (score === 5) return 'Nivel adecuado';
    if (score < 10) return 'Nivel por encima del actual';
    return 'Nivel muy por encima del actual';
}

function CoachBookingCard({
                              item,
                              onCancel,
                              onEvaluate,
                          }: Readonly<{
    item: CoachBookingItem;
    onCancel: () => void;
    onEvaluate: () => void;
}>) {
    const clientName = item.client.name || item.client.nickname || 'Cliente sin nombre';
    const booking = item.booking;
    const hasScore = hasBookingScore(item);

    const statusChipSx = {
        width: 115,
        justifyContent: 'center',
        fontWeight: 800,
    };

    let statusAction = null;

    if (isPending(item)) {
        statusAction = (
            <Button
                variant="contained"
                onClick={onCancel}
                sx={{
                    width: { xs: '100%', sm: 'auto' },
                    bgcolor: '#e60012',
                    color: 'white',
                    fontWeight: 800,
                    textTransform: 'none',
                    borderRadius: 3,
                    px: 2.5,
                    '&:hover': { bgcolor: '#c4000f' },
                }}
            >
                Cancelar
            </Button>
        );
    } else if (booking.status === 'CANCELLED') {
        statusAction = (
            <Chip
                color="error"
                label="Cancelada"
                sx={{ ...statusChipSx, alignSelf: { xs: 'flex-start', sm: 'center' } }}
            />
        );
    } else {
        let evaluationBadge = null;
        if (hasScore) {
            evaluationBadge = (
                <Chip
                    color="success"
                    label={`CALIFICADO (${booking.score}/10)`}
                    sx={{
                        width: { xs: '100%', sm: 200 },
                        justifyContent: 'center',
                        fontWeight: 900,
                        letterSpacing: '0.04em',
                    }}
                />
            );
        } else if (booking.status === 'COMPLETED') {
            evaluationBadge = (
                <Button
                    variant="contained"
                    onClick={onEvaluate}
                    sx={{
                        width: { xs: '100%', sm: 200 },
                        whiteSpace: 'nowrap',
                        bgcolor: '#e60012',
                        color: 'white',
                        fontWeight: 800,
                        borderRadius: 3,
                        px: 2,
                        '&:hover': { bgcolor: '#c4000f' },
                    }}
                >
                    CALIFICAR ALUMNO
                </Button>
            );
        }

        statusAction = (
            <Stack
                direction="row"
                spacing={1.5}
                useFlexGap
                sx={{ alignItems: 'center', alignSelf: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
            >
                {evaluationBadge}
                <Chip color="success" label="Completada" sx={statusChipSx} />
            </Stack>
        );
    }

    return (
        <Card
            elevation={0}
            sx={{
                ...cardSx,
                transition: 'transform 250ms ease, box-shadow 250ms ease',
                '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 16px 36px rgba(17, 19, 24, 0.14)' },
            }}
        >
            <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}>
                    <Avatar
                        src={`/api/v1/users/${item.client.id}/image`}
                        alt={clientName}
                        slotProps={{ img: { loading: 'lazy', decoding: 'async' } }}
                        sx={{ width: 76, height: 76, bgcolor: '#e60012', fontWeight: 900, fontSize: 24 }}
                    >
                        {initials(clientName)}
                    </Avatar>
                    <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: '1.2rem', fontWeight: 900, overflowWrap: 'anywhere' }}>
                            {clientName}
                            {typeof item.client.skillLevel === 'number' && (
                                <Box component="span" sx={{ fontWeight: 800 }}>
                                    {` - Nivel ${item.client.skillLevel.toFixed(2)}`}
                                </Box>
                            )}
                        </Typography>
                        <Typography sx={{ color: 'grey.700', fontWeight: 700 }}>
                            {formatDate(booking.bookingDate)} · {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                        </Typography>
                        <Typography sx={{ color: 'grey.900', fontSize: '1.05rem', fontWeight: 900 }}>
                            {booking.bookingPrice?.toFixed(2) ?? '0.00'} €
                        </Typography>
                    </Stack>
                    {statusAction}
                </Stack>
            </CardContent>
        </Card>
    );
}

function CoachDashboardPage() {
    const [pendingBookings, setPendingBookings] = useState<CoachBookingItem[]>([]);
    const [pendingPage, setPendingPage] = useState(0);
    const [hasMorePending, setHasMorePending] = useState(false);
    const [isLoadingMorePending, setIsLoadingMorePending] = useState(false);

    const [completedBookings, setCompletedBookings] = useState<CoachBookingItem[]>([]);
    const [completedPage, setCompletedPage] = useState(0);
    const [hasMoreCompleted, setHasMoreCompleted] = useState(false);
    const [isLoadingMoreCompleted, setIsLoadingMoreCompleted] = useState(false);

    const [isLoading, setIsLoading] = useState(true);
    const [showSkeleton, setShowSkeleton] = useState(() => import.meta.env.MODE === 'test');
    const [loadError, setLoadError] = useState<string | null>(null);
    const [bookingToCancel, setBookingToCancel] = useState<CoachBookingItem | null>(null);
    const [bookingToEvaluate, setBookingToEvaluate] = useState<CoachBookingItem | null>(null);
    const [selectedScore, setSelectedScore] = useState<number | null>(null);
    const [isEvaluating, setIsEvaluating] = useState(false);

    useEffect(() => {
        if (!isLoading) {
            setShowSkeleton(false);
            return;
        }
        const timer = window.setTimeout(() => setShowSkeleton(true), 400);
        return () => window.clearTimeout(timer);
    }, [isLoading]);

    useEffect(() => {
        const controller = new AbortController();
        setLoadError(null);

        void Promise.all([
            coachService.getCoachBookings('pending', 0, PAGE_SIZE, controller.signal),
            coachService.getCoachBookings('completed', 0, PAGE_SIZE, controller.signal),
        ])
            .then(([pendingResult, completedResult]) => {
                setPendingBookings(pendingResult.content);
                setPendingPage(pendingResult.number);
                setHasMorePending(!pendingResult.last);

                setCompletedBookings(completedResult.content);
                setCompletedPage(completedResult.number);
                setHasMoreCompleted(!completedResult.last);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setLoadError(authService.getErrorMessage(error));
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            });

        return () => controller.abort();
    }, []);

    const loadMoreSection = async (section: CoachBookingSection) => {
        const isPendingSection = section === 'pending';
        const nextPage = (isPendingSection ? pendingPage : completedPage) + 1;

        if (isPendingSection) {
            setIsLoadingMorePending(true);
        } else {
            setIsLoadingMoreCompleted(true);
        }
        setLoadError(null);

        try {
            const result = await coachService.getCoachBookings(section, nextPage, PAGE_SIZE);
            if (isPendingSection) {
                setPendingBookings((current) => mergeUniqueBookings(current, result.content));
                setPendingPage(result.number);
                setHasMorePending(!result.last);
            } else {
                setCompletedBookings((current) => mergeUniqueBookings(current, result.content));
                setCompletedPage(result.number);
                setHasMoreCompleted(!result.last);
            }
        } catch (error: unknown) {
            setLoadError(authService.getErrorMessage(error));
        } finally {
            if (isPendingSection) {
                setIsLoadingMorePending(false);
            } else {
                setIsLoadingMoreCompleted(false);
            }
        }
    };

    const cancelBooking = async () => {
        if (!bookingToCancel) return;
        try {
            await api.patch(`/api/v1/bookings/${bookingToCancel.booking.id}`);
            const cancelledItem: CoachBookingItem = {
                ...bookingToCancel,
                booking: { ...bookingToCancel.booking, status: 'CANCELLED' },
            };

            setPendingBookings((current) =>
                current.filter((item) => item.booking.id !== bookingToCancel.booking.id),
            );
            setCompletedBookings((current) =>
                [cancelledItem, ...current.filter((item) => item.booking.id !== cancelledItem.booking.id)]
                    .sort(compareCompletedBookings),
            );
            setBookingToCancel(null);
        } catch (error: unknown) {
            setLoadError(authService.getErrorMessage(error));
        }
    };

    const openEvaluateDialog = (item: CoachBookingItem) => {
        setSelectedScore(null);
        setBookingToEvaluate(item);
    };

    const handleEvaluate = async () => {
        if (!bookingToEvaluate || selectedScore === null) return;
        setIsEvaluating(true);
        try {
            const updated = await coachService.evaluateTraining(bookingToEvaluate.booking.id, selectedScore);
            const targetClientId = updated.client.id ?? bookingToEvaluate.client.id;
            const updatedSkillLevel = updated.client.skillLevel;

            const updateClientSkill = (item: CoachBookingItem): CoachBookingItem => {
                if (item.client.id !== targetClientId || typeof updatedSkillLevel !== 'number') {
                    return item;
                }
                return {
                    ...item,
                    client: { ...item.client, skillLevel: updatedSkillLevel },
                };
            };

            setPendingBookings((current) => current.map(updateClientSkill));
            setCompletedBookings((current) =>
                current
                    .map((item) => {
                        const withSkill = updateClientSkill(item);
                        if (withSkill.booking.id !== updated.booking.id) {
                            return withSkill;
                        }
                        return {
                            ...withSkill,
                            booking: {
                                ...withSkill.booking,
                                status: updated.booking.status,
                                score: updated.booking.score,
                            },
                        };
                    })
                    .sort(compareCompletedBookings),
            );
            setBookingToEvaluate(null);
        } catch (error: unknown) {
            setLoadError(authService.getErrorMessage(error));
            setBookingToEvaluate(null);
        } finally {
            setIsEvaluating(false);
        }
    };

    const studentToEvaluateName = bookingToEvaluate?.client.name
        || bookingToEvaluate?.client.nickname
        || 'el alumno';

    let descriptionColor = 'grey.900';
    if (selectedScore === null) {
        descriptionColor = 'text.secondary';
    } else if (selectedScore < 5) {
        descriptionColor = 'error.main';
    } else if (selectedScore > 5) {
        descriptionColor = 'success.main';
    }

    const hasAnyBookings = pendingBookings.length > 0 || completedBookings.length > 0;

    return (
        <Box
            component="section"
            sx={{
                maxWidth: 1220,
                minHeight: '100vh',
                mx: 'auto',
                px: { xs: 2, sm: 3, lg: 4 },
                py: { xs: 4, sm: 7 },
            }}
        >
            <Typography
                component="h1"
                align="center"
                sx={{ color: 'white', fontSize: { xs: 24, sm: 30 }, fontWeight: 900, letterSpacing: '0.16em', mb: 4 }}
            >
                PANEL DE ENTRENADOR
            </Typography>

            {isLoading && showSkeleton && (
                <Box role="progressbar" aria-label="Cargando reservas">
                    <ListSkeleton rows={4} height={116} />
                </Box>
            )}

            {!isLoading && loadError && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>{loadError}</Alert>
            )}

            {!isLoading && (!loadError || hasAnyBookings) && (
                <Stack spacing={4}>
                    {[
                        {
                            key: 'pending' as const,
                            title: 'Reservas pendientes',
                            items: pendingBookings,
                            hasMore: hasMorePending,
                            isLoadingMore: isLoadingMorePending,
                        },
                        {
                            key: 'completed' as const,
                            title: 'Reservas terminadas',
                            items: completedBookings,
                            hasMore: hasMoreCompleted,
                            isLoadingMore: isLoadingMoreCompleted,
                        },
                    ].map(({ key, title, items, hasMore, isLoadingMore }) => (
                        <Box key={title}>
                            <Typography sx={{ color: 'white', fontSize: 20, fontWeight: 900, mb: 2 }}>{title}</Typography>
                            {items.length > 0 && (
                                <StaggerGroup>
                                    <Stack spacing={2}>
                                        {items.map((item) => (
                                            <StaggerItem key={item.booking.id}>
                                                <CoachBookingCard
                                                    item={item}
                                                    onCancel={() => setBookingToCancel(item)}
                                                    onEvaluate={() => openEvaluateDialog(item)}
                                                />
                                            </StaggerItem>
                                        ))}
                                    </Stack>
                                </StaggerGroup>
                            )}
                            {items.length === 0 && (
                                <Typography sx={{ color: 'grey.400' }}>No hay reservas en esta sección.</Typography>
                            )}
                            {hasMore && (
                                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
                                    <Button
                                        variant="contained"
                                        disableElevation
                                        disabled={isLoadingMore}
                                        startIcon={isLoadingMore ? <CircularProgress size={18} color="inherit" /> : undefined}
                                        onClick={() => void loadMoreSection(key)}
                                        sx={{
                                            bgcolor: 'white',
                                            color: 'grey.900',
                                            fontWeight: 'bold',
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
                    ))}
                </Stack>
            )}

            <Dialog
                open={bookingToCancel !== null}
                onClose={() => setBookingToCancel(null)}
                fullWidth
                maxWidth="xs"
                slotProps={{
                    paper: {
                        sx: { borderRadius: 4, p: 0.5, overflow: 'hidden', m: { xs: 2, sm: 4 } },
                    },
                }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>Cancelar sesión</DialogTitle>
                <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
                    <DialogContentText sx={{ color: 'grey.700' }}>
                        ¿Estás seguro de cancelar esta sesión?
                    </DialogContentText>
                </DialogContent>
                <DialogActions sx={{
                    px: { xs: 2.5, sm: 3 },
                    pb: 2.5,
                    pt: 1,
                    gap: 1.25,
                    flexDirection: { xs: 'column-reverse', sm: 'row' },
                    '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } },
                }}>
                    <Button
                        onClick={() => setBookingToCancel(null)}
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
                        onClick={() => void cancelBooking()}
                        variant="contained"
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
                        Sí, cancelar
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={bookingToEvaluate !== null}
                onClose={() => !isEvaluating && setBookingToEvaluate(null)}
                fullWidth
                maxWidth="sm"
                slotProps={{
                    paper: {
                        sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } },
                    },
                }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    Calificar a {studentToEvaluateName}
                </DialogTitle>
                <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1 }}>
                    <DialogContentText sx={{ mb: 3, color: 'grey.700' }}>
                        Evalúa su rendimiento en el entrenamiento en relación a su nivel
                        {typeof bookingToEvaluate?.client.skillLevel === 'number'
                            ? ` (${bookingToEvaluate.client.skillLevel.toFixed(2)})`
                            : ''}
                    </DialogContentText>

                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: 'error.main', fontSize: { xs: 11, sm: 12 } }}>
                            0: Muy por debajo
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: 'grey.800', textAlign: 'center', fontSize: { xs: 11, sm: 12 } }}>
                            5: Nivel adecuado
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 800, color: 'success.main', textAlign: 'right', fontSize: { xs: 11, sm: 12 } }}>
                            10: Muy por encima
                        </Typography>
                    </Stack>

                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: { xs: 'repeat(6, minmax(0, 1fr))', sm: 'repeat(11, minmax(0, 1fr))' },
                            gap: 0.75,
                            my: 2,
                        }}
                    >
                        {SCORE_OPTIONS.map((score) => {
                            const isSelected = selectedScore === score;

                            return (
                                <Button
                                    key={score}
                                    variant={isSelected ? 'contained' : 'outlined'}
                                    onClick={() => setSelectedScore(score)}
                                    sx={{
                                        minWidth: 0,
                                        px: 0,
                                        py: 1,
                                        fontWeight: 900,
                                        borderRadius: 2.5,
                                        borderWidth: 1,
                                        borderColor: isSelected ? '#e60012' : 'grey.300',
                                        bgcolor: isSelected ? '#e60012' : 'transparent',
                                        color: isSelected ? 'white' : 'grey.900',
                                        '&:hover': {
                                            bgcolor: isSelected ? '#c4000f' : 'grey.100',
                                            borderColor: isSelected ? '#c4000f' : 'grey.900',
                                        },
                                    }}
                                >
                                    {score}
                                </Button>
                            );
                        })}
                    </Box>

                    <Box sx={{ py: 1.5, px: 2, borderRadius: 3, textAlign: 'center' }}>
                        <Typography
                            variant="body2"
                            sx={{ fontWeight: 800, color: descriptionColor }}
                        >
                            {getScoreDescription(selectedScore)}
                        </Typography>
                    </Box>
                </DialogContent>
                <DialogActions
                    sx={{
                        px: { xs: 2.5, sm: 3 },
                        pb: 2.5,
                        pt: 1.5,
                        gap: 1.25,
                        flexDirection: { xs: 'column-reverse', sm: 'row' },
                        '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } },
                    }}
                >
                    <Button
                        onClick={() => setBookingToEvaluate(null)}
                        disabled={isEvaluating}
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
                        Cancelar
                    </Button>
                    <Button
                        onClick={() => void handleEvaluate()}
                        disabled={isEvaluating || selectedScore === null}
                        variant="contained"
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
                        {isEvaluating ? 'Guardando...' : 'Confirmar calificación'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}

export default CoachDashboardPage;