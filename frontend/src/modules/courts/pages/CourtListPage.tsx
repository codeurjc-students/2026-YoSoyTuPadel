import { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Grid,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { AdminCreateDialog } from '../../core/components/AdminCreateDialog';
import { CatalogEntityCard } from '../../core/components/CatalogEntityCard';
import { CatalogPageLayout } from '../../core/components/CatalogPageLayout';
import {
    CardGridSkeleton,
    getCardZoomState,
    StaggerGroup,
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
            await refreshCourts();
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

    const isFormInvalid =
        !createForm.name.trim()
        || createForm.courtPrice === ''
        || Number(createForm.courtPrice) < 0
        || !parsedCreateCoords.isValid;

    return (
        <CatalogPageLayout
            eyebrow="Encuentra tu pista"
            title="Catálogo de Pistas"
            subtitle="Explora las pistas disponibles para tu próximo partido."
            countBadge={!isLoading && !error ? `${totalCourts} ${totalCourts === 1 ? 'pista' : 'pistas'}` : null}
            headerAction={isAdmin ? (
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
            ) : undefined}
            showLoadMore={!isLoading && hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={() => void loadMore()}
        >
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
                            const hasCoordinates = typeof court.latitude === 'number' && typeof court.longitude === 'number'
                                && Number.isFinite(court.latitude) && Number.isFinite(court.longitude);
                            return (
                                <CatalogEntityCard
                                    key={court.id}
                                    isZooming={isZooming}
                                    isDimmed={zoomingCourtId !== null && !isZooming}
                                    media={(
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
                                    )}
                                    title={court.name}
                                    footerLeft={(
                                        <Typography variant="body2" sx={{ color: '#777d89' }}>
                                            Disponibilidad
                                            <Box component="span" sx={{ display: 'block', mt: 0.5, color: court.isAvailable ? '#059669' : '#e60012', fontWeight: 800 }}>
                                                {court.isAvailable ? 'Disponible' : 'No disponible'}
                                            </Box>
                                        </Typography>
                                    )}
                                    isAuthenticated={isAuthenticated}
                                    detailPath={`/courts/${court.id}`}
                                    actionLabel={isAdmin ? 'Ver detalles' : 'Ver disponibilidad'}
                                    actionDisabled={!court.isAvailable && !isAdmin}
                                    onNavigateDetail={(event) => {
                                        event.preventDefault();
                                        setZoomingCourtId(court.id);
                                        void navigate(`/courts/${court.id}`, { state: getCardZoomState(event) });
                                    }}
                                />
                            );
                        })}
                    </Grid>
                </StaggerGroup>
            )}

            <AdminCreateDialog
                open={createOpen}
                title="Añadir nueva pista"
                confirmOpen={confirmCreate}
                confirmTitle="¿Crear esta pista?"
                creating={creating}
                submitDisabled={isFormInvalid}
                successMessage={successMessage}
                onClose={() => setCreateOpen(false)}
                onRequestConfirm={() => setConfirmCreate(true)}
                onCloseConfirm={() => setConfirmCreate(false)}
                onConfirm={() => void handleCreate()}
                onCloseSuccess={() => setSuccessMessage(null)}
            >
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
            </AdminCreateDialog>
        </CatalogPageLayout>
    );
}

export default CourtListPage;