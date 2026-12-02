import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  CardMedia,
  Chip,
  Grid,
  Typography,
} from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { CatalogEntityCard } from '../../core/components/CatalogEntityCard';
import { CatalogPageLayout } from '../../core/components/CatalogPageLayout';
import {
  CardGridSkeleton,
  getCardZoomState,
  RevealBlock,
  StaggerGroup,
} from '../../core/components/MotionPrimitives';
import { coachService, type PreCoachDTO } from '../services/coachService';
import { courtService } from '../../courts/services/courtService';

const PAGE_SIZE = 9;
const coachImage = '/images/coach-training.jpg';
const GoalCoachId = 1;

function CoachListPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [coaches, setCoaches] = useState<PreCoachDTO[]>([]);
  const [totalCoaches, setTotalCoaches] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(() => import.meta.env.MODE === 'test');
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [goalCourtName, setGoalCourtName] = useState<string | null>(null);
  const [zoomingCoachId, setZoomingCoachId] = useState<number | null>(null);

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }
    const timer = window.setTimeout(() => setShowSkeleton(true), 320);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => {
    const controller = new AbortController();
    void coachService.getCoaches(0, PAGE_SIZE, controller.signal)
        .then((result) => {
          setCoaches(result.content);
          setTotalCoaches(result.totalElements);
          setPage(result.number);
          setHasMore(!result.last && result.content.length === PAGE_SIZE);
        })
        .catch(() => {
          if (!controller.signal.aborted) setError('No se han podido cargar los entrenadores.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsLoading(false);
        });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setGoalCourtName(null);
      return;
    }

    const controller = new AbortController();
    void courtService.getCourtById(GoalCoachId, controller.signal)
        .then((targetCourt) => {
          setGoalCourtName(targetCourt.name);
        })
        .catch(() => {
          // If the query for the featured track fails, the default name is retained.
        });

    return () => controller.abort();
  }, [isAuthenticated]);

  const loadMore = async () => {
    setIsLoadingMore(true);
    setError(null);
    try {
      const result = await coachService.getCoaches(page + 1, PAGE_SIZE);
      setCoaches((current) => [...current, ...result.content]);
      setTotalCoaches(result.totalElements);
      setPage(result.number);
      setHasMore(!result.last && result.content.length === PAGE_SIZE);
    } catch {
      setError('No se han podido cargar más entrenadores. Inténtalo de nuevo.');
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
      <CatalogPageLayout
          eyebrow="Mejora tu juego"
          title="Nuestros Entrenadores"
          subtitle="Encuentra un profesional que te ayude a llevar tu juego al siguiente nivel."
          countBadge={!isLoading && !error ? `${totalCoaches} ${totalCoaches === 1 ? 'entrenador disponible' : 'entrenadores disponibles'}` : null}
          showLoadMore={!isLoading && !error && coaches.length > 0 && hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={() => void loadMore()}
      >
        {isLoading && showSkeleton && (
            <CardGridSkeleton cards={6} height={415} ariaLabel="Cargando entrenadores" />
        )}

        {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
              {error}
            </Alert>
        )}

        {!isLoading && !error && coaches.length === 0 && (
            <Alert severity="info" sx={{ borderRadius: 3 }}>No hay entrenadores disponibles en estos momentos.</Alert>
        )}

        {!isLoading && !error && coaches.length > 0 && (
            <RevealBlock delay={0.04}>
              <Box sx={{ mb: 3, p: { xs: 2.5, sm: 3 }, border: '1px solid #fff', borderRadius: 4, bgcolor: 'white', boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)', display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 2 }}>
                <Box>
                  <Typography component="h2" sx={{ color: '#111318', fontSize: { xs: 18, sm: 20 }, fontWeight: 900, letterSpacing: '0.04em' }}>
                    CERTIFICADOS POR LA FEP
                  </Typography>
                  <Typography sx={{ mt: 0.75, color: '#333844', fontSize: 14, lineHeight: 1.6 }}>
                    Todos nuestros entrenadores cuentan con certificación oficial de la Federación Española de Pádel
                  </Typography>
                  <Typography sx={{ mt: 0.5, color: '#333844', fontSize: 14, lineHeight: 1.6 }}>
                    Todos ellos dan sus clases en nuestra pista de{' '}
                    {isAuthenticated ? (
                        <Box
                            component={Link}
                            to={`/courts/${GoalCoachId}`}
                            sx={{
                              color: '#e60012',
                              fontWeight: 800,
                              textDecoration: 'underline',
                              textUnderlineOffset: '3px',
                              '&:hover': { color: '#b8000e' },
                            }}
                        >
                          {goalCourtName ?? 'Chamberí'}
                        </Box>
                    ) : (
                        <Box component="span" sx={{ mt: 0.75, color: '#333844', fontSize: 14, lineHeight: 1.6 }}>
                          {goalCourtName ?? 'Chamberí'}
                        </Box>
                    )}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'flex-start', sm: 'flex-end' }, flexWrap: 'wrap', gap: 0.75, flexShrink: 0 }}>
                  {[1, 2, 3].map((level) => (
                      <Chip
                          key={level}
                          label={`Nivel ${level}`}
                          size="small"
                          sx={{ bgcolor: '#e60012', color: 'white', fontSize: 12, fontWeight: 800, '& .MuiChip-label': { px: 1.25 } }}
                      />
                  ))}
                </Box>
              </Box>
            </RevealBlock>
        )}

        {!isLoading && coaches.length > 0 && (
            <StaggerGroup>
              <Grid container spacing={2.5}>
                {coaches.map((coach) => {
                  const isZooming = zoomingCoachId === coach.id;
                  return (
                      <CatalogEntityCard
                          key={coach.id}
                          isZooming={isZooming}
                          isDimmed={zoomingCoachId !== null && !isZooming}
                          media={(
                              <CardMedia
                                  component="img"
                                  image={coachService.getCoachImageUrl(coach.id)}
                                  alt={`Entrenamiento de pádel con ${coach.name}`}
                                  onError={(event) => {
                                    event.currentTarget.onerror = null;
                                    event.currentTarget.src = coachImage;
                                  }}
                                  sx={{ height: 300, objectFit: 'cover', objectPosition: 'top' }}
                              />
                          )}
                          title={coach.name}
                          footerLeft={(
                              <Chip
                                  icon={<Box component="span" sx={{ display: 'grid', placeItems: 'center', width: 18, height: 18, border: '1px solid currentColor', borderRadius: '50%', fontSize: 11, fontWeight: 900 }}>✓</Box>}
                                  label={`FEP Nivel ${coach.skillLevel ?? '—'}`}
                                  size="small"
                                  sx={{ bgcolor: '#f0f1f4', color: '#333844', fontWeight: 800, flexShrink: 0, '& .MuiChip-icon': { color: '#e60012', ml: 1 } }}
                              />
                          )}
                          isAuthenticated={isAuthenticated}
                          detailPath={`/coaches/${coach.id}`}
                          actionLabel="Ver detalles"
                          onNavigateDetail={(event) => {
                            event.preventDefault();
                            setZoomingCoachId(coach.id);
                            void navigate(`/coaches/${coach.id}`, { state: getCardZoomState(event) });
                          }}
                      />
                  );
                })}
              </Grid>
            </StaggerGroup>
        )}
      </CatalogPageLayout>
  );
}

export default CoachListPage;