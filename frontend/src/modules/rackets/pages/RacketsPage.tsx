import { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Grid,
    InputAdornment,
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
import { racketService, type RacketListDTO } from '../services/racketService';

const PAGE_SIZE = 9;

function RacketImage({ racket }: Readonly<{ racket: RacketListDTO }>) {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return (
            <Box sx={{ display: 'grid', height: 176, placeItems: 'center', bgcolor: '#f0f1f4' }}>
                <Box
                    component="span"
                    sx={{
                        borderRadius: 3,
                        bgcolor: 'white',
                        px: 2.5,
                        py: 1.5,
                        fontSize: 12,
                        fontWeight: 900,
                        textTransform: 'uppercase',
                        letterSpacing: '0.2em',
                        color: '#17191e',
                        boxShadow: '0 2px 8px rgba(17, 19, 24, 0.06)',
                    }}
                >
                    {racket.brand}
                </Box>
            </Box>
        );
    }

    return (
        <Box sx={{ position: 'relative', height: 176, overflow: 'hidden', bgcolor: 'white' }}>
            <Box
                component="img"
                src={`/api/v1/rackets/${racket.id}/image`}
                alt={`${racket.brand} ${racket.name}`}
                loading="lazy"
                onError={() => setFailed(true)}
                sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 1.5 }}
            />
        </Box>
    );
}

function RacketsPage() {
    const { isAuthenticated, user } = useAuth();
    const navigate = useNavigate();
    const isAdmin = user?.role.toUpperCase().replace(/^ROLE_/, '') === 'ADMIN';
    const [rackets, setRackets] = useState<RacketListDTO[]>([]);
    const [totalModels, setTotalModels] = useState(0);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [zoomingRacketId, setZoomingRacketId] = useState<number | null>(null);
    const [createOpen, setCreateOpen] = useState(false);
    const [confirmCreate, setConfirmCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [createForm, setCreateForm] = useState({
        brand: '',
        name: '',
        description: '',
        stock: '',
        price: '',
        image: null as File | null,
    });

    const refreshRackets = async () => {
        const result = await racketService.getRackets(0, PAGE_SIZE);
        setRackets(result.content);
        setTotalModels(result.totalElements);
        setPage(result.number);
        setHasMore(!result.last && result.content.length === PAGE_SIZE);
    };

    const handleCreate = async () => {
        setCreating(true);
        setCreateError(null);
        try {
            const created = await racketService.createRacket({
                brand: createForm.brand.trim(),
                name: createForm.name.trim(),
                description: createForm.description.trim(),
                pricePerDay: Number(createForm.price),
                stock: Number(createForm.stock),
            });
            if (createForm.image) {
                await racketService.uploadRacketImage(created.id, createForm.image);
            }
            await refreshRackets();
            setCreateOpen(false);
            setConfirmCreate(false);
            setCreateForm({ brand: '', name: '', description: '', stock: '', price: '', image: null });
            setSuccessMessage('Pala creada correctamente.');
        } catch {
            setCreateError('No se ha podido crear la pala.');
        } finally {
            setCreating(false);
        }
    };

    useEffect(() => {
        const controller = new AbortController();
        void racketService.getRackets(0, PAGE_SIZE, controller.signal)
            .then((result) => {
                setRackets(result.content);
                setTotalModels(result.totalElements);
                setPage(result.number);
                setHasMore(!result.last && result.content.length === PAGE_SIZE);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setError('No se ha podido conectar con el servidor.');
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            });

        return () => controller.abort();
    }, []);

    const retryInitialLoad = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await refreshRackets();
        } catch {
            setError('No se ha podido conectar con el servidor.');
        } finally {
            setIsLoading(false);
        }
    };

    const loadMore = async () => {
        setIsLoadingMore(true);
        setError(null);
        try {
            const result = await racketService.getRackets(page + 1, PAGE_SIZE);
            setRackets((current) => [...current, ...result.content]);
            setTotalModels(result.totalElements);
            setPage(result.number);
            setHasMore(!result.last && result.content.length === PAGE_SIZE);
        } catch {
            setError('No se han podido cargar más palas. Inténtalo de nuevo.');
        } finally {
            setIsLoadingMore(false);
        }
    };

    const isFormInvalid =
        !createForm.brand.trim()
        || !createForm.name.trim()
        || !createForm.description.trim()
        || createForm.stock === ''
        || Number(createForm.stock) < 0
        || createForm.price === ''
        || Number(createForm.price) < 0;

    return (
        <CatalogPageLayout
            eyebrow="Encuentra tu pala"
            title="Catálogo de Palas"
            subtitle="Explora el material disponible para tu próximo partido o entrenamiento."
            countBadge={!isLoading && !error ? `${totalModels} ${totalModels === 1 ? 'modelo' : 'modelos'}` : null}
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
                    Nueva pala
                </Button>
            ) : undefined}
            showLoadMore={!isLoading && hasMore}
            isLoadingMore={isLoadingMore}
            onLoadMore={() => void loadMore()}
        >
            {isLoading && <CardGridSkeleton cards={6} height={325} ariaLabel="Cargando palas" />}

            {error && (
                <Alert
                    severity="error"
                    sx={{ mb: 3, borderRadius: 2 }}
                    action={isLoadingMore ? <CircularProgress size={18} /> : (
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => void (rackets.length === 0 ? retryInitialLoad() : loadMore())}
                        >
                            Reintentar
                        </Button>
                    )}
                >
                    {error}
                </Alert>
            )}

            {!isLoading && !error && rackets.length === 0 && (
                <Alert severity="info" sx={{ borderRadius: 2 }}>Todavía no hay palas disponibles.</Alert>
            )}

            {rackets.length > 0 && (
                <StaggerGroup>
                    <Grid container spacing={2.5}>
                        {rackets.map((racket) => {
                            const isZooming = zoomingRacketId === racket.id;
                            return (
                                <CatalogEntityCard
                                    key={racket.id}
                                    isZooming={isZooming}
                                    isDimmed={zoomingRacketId !== null && !isZooming}
                                    media={<RacketImage racket={racket} />}
                                    eyebrow={racket.brand}
                                    title={`${racket.brand} - ${racket.name}`}
                                    footerLeft={(
                                        <Typography variant="body2" sx={{ color: '#777d89' }}>
                                            Disponibilidad
                                            <Box component="span" sx={{ display: 'block', mt: 0.5, color: racket.stock && racket.stock > 0 ? '#059669' : '#e60012', fontWeight: 800 }}>
                                                {racket.stock && racket.stock > 0
                                                    ? `${racket.stock} ${racket.stock === 1 ? 'pala disponible' : 'palas disponibles'}`
                                                    : 'Agotada'}
                                            </Box>
                                        </Typography>
                                    )}
                                    isAuthenticated={isAuthenticated}
                                    detailPath={`/rackets/${racket.id}`}
                                    actionLabel="Ver detalles"
                                    actionAriaLabel={`Ver detalles de ${racket.brand} ${racket.name}`}
                                    onNavigateDetail={(event) => {
                                        event.preventDefault();
                                        setZoomingRacketId(racket.id);
                                        void navigate(`/rackets/${racket.id}`, { state: getCardZoomState(event) });
                                    }}
                                />
                            );
                        })}
                    </Grid>
                </StaggerGroup>
            )}

            <AdminCreateDialog
                open={createOpen}
                title="Añadir nueva pala"
                confirmOpen={confirmCreate}
                confirmTitle="¿Crear esta pala?"
                creating={creating}
                submitDisabled={isFormInvalid}
                successMessage={successMessage}
                onClose={() => setCreateOpen(false)}
                onRequestConfirm={() => setConfirmCreate(true)}
                onCloseConfirm={() => setConfirmCreate(false)}
                onConfirm={() => void handleCreate()}
                onCloseSuccess={() => setSuccessMessage(null)}
            >
                <TextField label="Marca" value={createForm.brand} onChange={(event) => setCreateForm((current) => ({ ...current, brand: event.target.value }))} fullWidth />
                <TextField label="Nombre" value={createForm.name} onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))} fullWidth />
                <TextField label="Descripción" value={createForm.description} onChange={(event) => setCreateForm((current) => ({ ...current, description: event.target.value }))} multiline minRows={3} fullWidth />
                <TextField
                    label="Precio para 3 sesiones"
                    type="number"
                    value={createForm.price}
                    onChange={(event) => setCreateForm((current) => ({ ...current, price: event.target.value }))}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start">€</InputAdornment> }, htmlInput: { min: 0, step: 0.01 } }}
                    fullWidth
                />
                <TextField
                    label="Stock inicial"
                    type="number"
                    value={createForm.stock}
                    onChange={(event) => setCreateForm((current) => ({ ...current, stock: event.target.value }))}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start">uds.</InputAdornment> }, htmlInput: { min: 0, step: 1 } }}
                    fullWidth
                />
                <Button
                    component="label"
                    variant="outlined"
                    color="inherit"
                    sx={{
                        justifyContent: 'flex-start',
                        textTransform: 'none',
                        borderRadius: 3,
                        borderColor: 'grey.300',
                        color: 'grey.800',
                        fontWeight: 700,
                        py: 1.1,
                    }}
                >
                    {createForm.image?.name ?? 'Seleccionar imagen (opcional)'}
                    <input hidden type="file" accept="image/*" onChange={(event) => setCreateForm((current) => ({ ...current, image: event.target.files?.[0] ?? null }))} />
                </Button>
                {createError && <Alert severity="error" sx={{ borderRadius: 3 }}>{createError}</Alert>}
            </AdminCreateDialog>
        </CatalogPageLayout>
    );
}

export default RacketsPage;