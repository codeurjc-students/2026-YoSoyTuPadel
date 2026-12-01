import { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Grid,
    MenuItem,
    Snackbar,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import {
    CardGridSkeleton,
    getCardZoomState,
    RevealBlock,
    StaggerGroup,
    StaggerItem,
} from '../../core/components/MotionPrimitives';
import { courtService, parseCoordinates, type PreCourtDTO } from '../services/courtService';
import CourtMap from '../components/CourtMiniMap';

const PAGE_SIZE = 9;

function CourtListPage() {
    const { isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const isAdmin = user?.role.toUpperCase().replace(/^ROLE_/, '') === 'ADMIN';
    const [courts, setCourts] = useState<PreCourtDTO[]>([]);
    const [totalCourts, setTotalCourts] = useState(0);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [showSkeleton, setShowSkeleton] = useState(() => import.meta.env.MODE === 'test');
    const [mapsReady, setMapsReady] = useState(() => import.meta.env.MODE === 'test');
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [zoomingCourtId, setZoomingCourtId] = useState<number | null>(null);
    const [createOpen, setCreateOpen] = useState(false);
    const [confirmCreate, setConfirmCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createForm, setCreateForm] = useState({
        name: '',
        courtPrice: '',
        type: 'INDOOR',
        surface: 'GLASS',
        latitude: '',
        longitude: '',
    });
    const parsedCreateCoords = parseCoordinates(createForm.latitude, createForm.longitude);

    const refreshCourts = async () => {
        const result = await courtService.getCourts(0, PAGE_SIZE);
        setCourts(result.content);
        setTotalCourts(result.totalElements);
        setPage(result.number);
        setHasMore(!result.last && result.content.length === PAGE_SIZE);
    };

    const handleCreate = async () => {
        setCreating(true);
        setCreateError(null);
        try {
            await courtService.createCourt({
                name: createForm.name.trim(),
                courtPrice: Number(createForm.courtPrice),
                type: createForm.type,
                surface: createForm.surface,
                latitude: parsedCreateCoords.latitude,
                longitude: parsedCreateCoords.longitude,
            });
            await refreshCourts();
            setCreateOpen(false);
            setConfirmCreate(false);
            setCreateForm({ name: '', courtPrice: '', type: 'INDOOR', surface: 'GLASS', latitude: '', longitude: '' });
            setSuccessMessage('Pista creada correctamente.');
        } catch {
            setCreateError('No se ha podido crear la pista.');
        } finally {
            setCreating(false);
        }
    };

    useEffect(() => {
        if (!isLoading) {
            setShowSkeleton(false);
            return;
        }
        const timer = window.setTimeout(() => setShowSkeleton(true), 320);
        return () => window.clearTimeout(timer);
    }, [isLoading]);

    useEffect(() => {
        if (isLoading || mapsReady) return;
        const timer = window.setTimeout(() => setMapsReady(true), 280);
        return () => window.clearTimeout(timer);
    }, [isLoading, mapsReady]);

    useEffect(() => {
        const controller = new AbortController();
        void courtService.getCourts(0, PAGE_SIZE, controller.signal)
            .then((result) => {
                setCourts(result.content);
                setTotalCourts(result.totalElements);
                setPage(result.number);
                setHasMore(!result.last && result.content.length === PAGE_SIZE);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError('No se han podido cargar las pistas.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setIsLoading(false);
            });

        return () => controller.abort();
    }, []);

    const retryInitialLoad = async () => {
        setIsLoading(true);
        setMapsReady(import.meta.env.MODE === 'test');
        setError(null);
        try {
            const result = await courtService.getCourts(0, PAGE_SIZE);
            setCourts(result.content);
            setTotalCourts(result.totalElements);
            setPage(result.number);
            setHasMore(!result.last && result.content.length === PAGE_SIZE);
        } catch {
            setError('No se han podido cargar las pistas.');
        } finally {
            setIsLoading(false);
        }
    };

    const loadMore = async () => {
        setIsLoadingMore(true);
        setError(null);
        try {
            const result = await courtService.getCourts(page + 1, PAGE_SIZE);
            setCourts((current) => [...current, ...result.content]);
            setTotalCourts(result.totalElements);
            setPage(result.number);
            setHasMore(!result.last && result.content.length === PAGE_SIZE);
        } catch {
            setError('No se han podido cargar más pistas. Inténtalo de nuevo.');
        } finally {
            setIsLoadingMore(false);
        }
    };

    return (
        <Box component="section" sx={{ maxWidth: 1280, mx: 'auto', px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 4, sm: 6 } }}>
            <RevealBlock>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'end' }, gap: 2, mb: 4 }}>
                    <Box>
                        <Button
                            component={Link}
                            to="/"
                            color="inherit"
                            sx={{ mb: 1.5, px: 0, minWidth: 0, color: '#cbd5e1', fontSize: 14, fontWeight: 600, textTransform: 'none', '&:hover': { color: 'white', bgcolor: 'transparent' } }}
                        >
                            ← Volver al inicio
                        </Button>
                        <Typography component="p" sx={{ color: '#e60012', fontSize: 12, fontWeight: 700, lineHeight: '16px', letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                            Encuentra tu pista
                        </Typography>
                        <Typography component="h1" sx={{ mt: 1, color: 'white', fontSize: { xs: '30px', sm: '36px' }, lineHeight: { xs: '36px', sm: '40px' }, fontWeight: 900, letterSpacing: '-0.025em', fontFamily: 'inherit' }}>
                            Catálogo de Pistas
                        </Typography>
                        <Typography component="p" sx={{ mt: 1, color: '#94a3b8', fontSize: 14, lineHeight: '20px' }}>
                            Explora las pistas disponibles para tu próximo partido.
                        </Typography>
                    </Box>
                    {!isLoading && !error && (
                        <Box component="span" sx={{ width: 'fit-content', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 99, bgcolor: 'rgba(255,255,255,0.08)', px: 2, py: 1, color: '#e2e8f0', fontSize: 14, fontWeight: 700, boxShadow: 1, backdropFilter: 'blur(8px)' }}>
                            {totalCourts} {totalCourts === 1 ? 'pista' : 'pistas'}
                        </Box>
                    )}
                    {isAdmin && (
                        <Button
                            variant="contained"
                            startIcon={<AddRoundedIcon />}
                            onClick={() => setCreateOpen(true)}
                            sx={{
                                bgcolor: '#e60012',
                                boxShadow: '0 8px 20px rgba(230,0,18,.22)',
                                '&:hover': { bgcolor: '#c4000f' },
                                fontWeight: 800,
                                textTransform: 'none',
                                borderRadius: 3,
                                px: 2.5,
                            }}
                        >
                            Nueva pista
                        </Button>
                    )}
                </Box>
            </RevealBlock>

            {isLoading && showSkeleton && (
                <CardGridSkeleton cards={6} height={310} ariaLabel="Cargando pistas" />
            )}

            {error && (
                <Alert
                    severity="error"
                    sx={{ mb: 3, borderRadius: 2 }}
                    action={isLoadingMore ? <CircularProgress size={18} /> : (
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => void (courts.length === 0 ? retryInitialLoad() : loadMore())}
                        >
                            Reintentar
                        </Button>
                    )}
                >
                    {error}
                </Alert>
            )}

            {!isLoading && !error && courts.length === 0 && (
                <Alert severity="info" sx={{ borderRadius: 2 }}>No hay pistas disponibles en estos momentos.</Alert>
            )}

            {!isLoading && courts.length > 0 && (
                <StaggerGroup>
                    <Grid container spacing={2.5}>
                        {courts.map((court) => {
                            const isZooming = zoomingCourtId === court.id;
                            const isDimmed = zoomingCourtId !== null && !isZooming;
                            const hasCoordinates = typeof court.latitude === 'number' && typeof court.longitude === 'number'
                                && Number.isFinite(court.latitude) && Number.isFinite(court.longitude);
                            return (
                                <Grid key={court.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                                    <StaggerItem sx={{ height: '100%' }}>
                                        <Card
                                            data-zoom-card
                                            elevation={0}
                                            sx={{
                                                position: 'relative',
                                                zIndex: isZooming ? 2 : 1,
                                                height: '100%',
                                                overflow: 'hidden',
                                                border: '1px solid',
                                                borderColor: isZooming ? '#e60012' : '#e8e8eb',
                                                borderRadius: 4,
                                                bgcolor: 'white',
                                                opacity: isDimmed ? 0.45 : 1,
                                                transform: isZooming ? 'scale(1.04)' : isDimmed ? 'scale(0.97)' : undefined,
                                                boxShadow: isZooming
                                                    ? '0 24px 54px rgba(230, 0, 18, 0.36)'
                                                    : '0 12px 32px rgba(17, 19, 24, 0.08)',
                                                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, box-shadow 300ms ease, border-color 200ms ease',
                                                '&:hover': {
                                                    transform: isZooming ? 'scale(1.04)' : 'translateY(-4px)',
                                                    boxShadow: isZooming
                                                        ? '0 24px 54px rgba(230, 0, 18, 0.36)'
                                                        : '0 16px 36px rgba(17, 19, 24, 0.14)',
                                                },
                                            }}
                                        >
                                            <Box sx={{ height: 176, overflow: 'hidden', borderBottom: '1px solid #e8e8eb', bgcolor: '#f0f1f4' }}>
                                                {hasCoordinates ? (
                                                    mapsReady && (
                                                        <CourtMap
                                                            latitude={court.latitude!}
                                                            longitude={court.longitude!}
                                                            name={court.name}
                                                            interactive={false}
                                                        />
                                                    )
                                                ) : (
                                                    <Box
                                                        component="img"
                                                        src="/images/padel-court-overhead.jpg"
                                                        alt=""
                                                        loading="lazy"
                                                        sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                                    />
                                                )}
                                            </Box>
                                            <CardContent sx={{ p: 2.5 }}>
                                                <Typography component="h2" variant="h6" sx={{ color: '#17191e', fontSize: 20, lineHeight: 1.35, fontWeight: 900 }}>
                                                    {court.name}
                                                </Typography>
                                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 2.5, borderTop: '1px solid #e8e8eb', pt: 2 }}>
                                                    <Typography variant="body2" sx={{ color: '#777d89' }}>
                                                        Disponibilidad
                                                        <Box component="span" sx={{ display: 'block', mt: 0.5, color: court.isAvailable ? '#059669' : '#e60012', fontWeight: 800 }}>
                                                            {court.isAvailable ? 'Disponible' : 'No disponible'}
                                                        </Box>
                                                    </Typography>
                                                    {isAuthenticated ? (
                                                        <Button
                                                            component={Link}
                                                            to={`/courts/${court.id}`}
                                                            onClick={(event) => {
                                                                event.preventDefault();
                                                                setZoomingCourtId(court.id);
                                                                void navigate(`/courts/${court.id}`, { state: getCardZoomState(event) });
                                                            }}
                                                            variant="contained"
                                                            disabled={!court.isAvailable && !isAdmin}
                                                            sx={{
                                                                minHeight: 40,
                                                                borderRadius: 3,
                                                                px: 2,
                                                                bgcolor: '#e60012',
                                                                fontWeight: 800,
                                                                fontSize: 12,
                                                                textTransform: 'none',
                                                                whiteSpace: 'nowrap',
                                                                boxShadow: 'none',
                                                                '&:hover': { bgcolor: '#c4000f', boxShadow: 'none' },
                                                            }}
                                                        >
                                                            {isAdmin ? 'Ver detalles' : 'Ver disponibilidad'}
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            component={Link}
                                                            to="/login"
                                                            variant="contained"
                                                            sx={{
                                                                minHeight: 40,
                                                                borderRadius: 3,
                                                                px: 2,
                                                                bgcolor: '#e60012',
                                                                color: 'white',
                                                                fontWeight: 800,
                                                                fontSize: 12,
                                                                textTransform: 'none',
                                                                whiteSpace: 'nowrap',
                                                                boxShadow: 'none',
                                                                '&:hover': { bgcolor: '#c4000f', boxShadow: 'none' },
                                                            }}
                                                        >
                                                            Inicia sesión para reservar
                                                        </Button>
                                                    )}
                                                </Box>
                                            </CardContent>
                                        </Card>
                                    </StaggerItem>
                                </Grid>
                            );
                        })}
                    </Grid>
                </StaggerGroup>
            )}

            {!isLoading && hasMore && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                    <Button
                        variant="outlined"
                        onClick={() => void loadMore()}
                        disabled={isLoadingMore}
                        startIcon={isLoadingMore ? <CircularProgress size={18} color="inherit" /> : undefined}
                        sx={{
                            px: 3,
                            minHeight: 44,
                            bgcolor: 'white',
                            color: '#111318',
                            borderColor: 'white',
                            borderRadius: 3,
                            fontWeight: 700,
                            textTransform: 'none',
                            '&:hover': { bgcolor: 'grey.100', borderColor: 'grey.100' },
                        }}
                    >
                        Más resultados
                    </Button>
                </Box>
            )}

            <Dialog
                open={createOpen}
                onClose={() => !creating && setCreateOpen(false)}
                fullWidth
                maxWidth="sm"
                slotProps={{
                    paper: {
                        sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } },
                    },
                }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    Añadir nueva pista
                </DialogTitle>
                <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        <TextField label="Nombre" value={createForm.name} onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))} fullWidth />
                        <TextField label="Precio por hora" type="number" value={createForm.courtPrice} onChange={(event) => setCreateForm((current) => ({ ...current, courtPrice: event.target.value }))} slotProps={{ htmlInput: { min: 0, step: 0.01 } }} fullWidth />
                        <TextField select label="Tipo" value={createForm.type} onChange={(event) => setCreateForm((current) => ({ ...current, type: event.target.value }))} fullWidth>
                            <MenuItem value="INDOOR">INDOOR</MenuItem>
                            <MenuItem value="OUTDOOR">OUTDOOR</MenuItem>
                        </TextField>
                        <TextField select label="Superficie" value={createForm.surface} onChange={(event) => setCreateForm((current) => ({ ...current, surface: event.target.value }))} fullWidth>
                            <MenuItem value="GLASS">GLASS</MenuItem>
                            <MenuItem value="WALL">WALL</MenuItem>
                        </TextField>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <TextField
                                label="Latitud (opcional)"
                                type="number"
                                placeholder="Ej. 40.3358"
                                value={createForm.latitude}
                                onChange={(event) => setCreateForm((current) => ({ ...current, latitude: event.target.value }))}
                                slotProps={{ htmlInput: { min: -90, max: 90, step: 'any' } }}
                                fullWidth
                            />
                            <TextField
                                label="Longitud (opcional)"
                                type="number"
                                placeholder="Ej. -3.8767"
                                value={createForm.longitude}
                                onChange={(event) => setCreateForm((current) => ({ ...current, longitude: event.target.value }))}
                                slotProps={{ htmlInput: { min: -180, max: 180, step: 'any' } }}
                                fullWidth
                            />
                        </Stack>
                        {parsedCreateCoords.error && (
                            <Typography variant="caption" color="error" sx={{ fontWeight: 600 }}>
                                {parsedCreateCoords.error}
                            </Typography>
                        )}
                        {createError && <Alert severity="error">{createError}</Alert>}
                    </Stack>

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
                        onClick={() => setCreateOpen(false)}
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
                        variant="contained"
                        disabled={
                            !createForm.name.trim()
                            || createForm.courtPrice === ''
                            || Number(createForm.courtPrice) < 0
                            || !parsedCreateCoords.isValid
                        }
                        onClick={() => setConfirmCreate(true)}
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
                        Continuar
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={confirmCreate}
                onClose={() => !creating && setConfirmCreate(false)}
                fullWidth
                maxWidth="xs"
                slotProps={{
                    paper: {
                        sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } },
                    },
                }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    ¿Crear esta pista?
                </DialogTitle>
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
                        onClick={() => setConfirmCreate(false)}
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
                        disabled={creating}
                        onClick={() => void handleCreate()}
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
                        {creating ? 'Creando...' : 'Confirmar'}
                    </Button>
                </DialogActions>
            </Dialog>
            <Snackbar open={successMessage !== null} autoHideDuration={4000} onClose={() => setSuccessMessage(null)}>
                <Alert severity="success" variant="filled" onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
            </Snackbar>
        </Box>
    );
}

export default CourtListPage;