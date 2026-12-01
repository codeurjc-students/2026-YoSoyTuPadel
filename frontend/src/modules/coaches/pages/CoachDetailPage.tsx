import axios from 'axios';
import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CardMedia,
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
  Typography,
} from '@mui/material';
import { AccessTimeRounded as AccessTimeRoundedIcon } from '@mui/icons-material';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { coachService, type CoachDTO } from '../services/coachService';

const coachImage = '/images/coach-training.jpg';
const timeSlots = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'];
const dateLabel = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' });
const weekdayDateLabel = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });

const hoursSlideVariants: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction * 26,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -26,
    transition: {
      duration: 0.16,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

function getCoachLevelAudience(level: CoachDTO['skillLevel']): string {
  switch (level) {
    case 1:
      return 'Para principiantes';
    case 2:
      return 'Para juveniles y junior';
    case 3:
      return 'Avanzado o alto rendimiento';
    default:
      return 'Especialidad no especificada';
  }
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatBookingDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('es-ES').format(new Date(year, month - 1, day));
}

function isPastTimeSlot(date: string, time: string, now = new Date()): boolean {
  return date === formatDate(now) && Number(time.slice(0, 2)) <= now.getHours();
}

function getBookingDays(): Date[] {
  return Array.from({ length: 15 }, (_, offset) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return date;
  });
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string; error?: string; detail?: string }>(error)) {
    if (error.response?.status === 409) return 'El entrenador ya tiene una sesión reservada en esa franja. Elige otra hora.';
    return error.response?.data?.message
      ?? error.response?.data?.error
      ?? error.response?.data?.detail
      ?? 'No se ha podido completar la reserva. Inténtalo de nuevo.';
  }
  return 'No se ha podido completar la reserva. Inténtalo de nuevo.';
}

function CoachDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const coachId = Number(id);
  const isValidCoachId = Number.isSafeInteger(coachId) && coachId > 0;
  const [days] = useState(getBookingDays);
  const [coach, setCoach] = useState<CoachDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(() => formatDate(new Date()));
  const [selectedTime, setSelectedTime] = useState('');
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const selectedDay = days.find((date) => formatDate(date) === selectedDate);

  const handleSelectDate = (nextDate: string) => {
    if (nextDate === selectedDate) return;
    setSlideDirection(nextDate > selectedDate ? 1 : -1);
    setSelectedDate(nextDate);
    setSelectedTime('');
  };

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSuccessDialogOpen, setIsSuccessDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string }>({
    open: false,
    message: '',
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{ date: string; slots: string[] } | null>(null);
  const [availabilityErrorDate, setAvailabilityErrorDate] = useState<string | null>(null);
  const reservedSlots = availability?.date === selectedDate ? availability.slots : [];
  const isLoadingAvailability = Boolean(coach)
    && availability?.date !== selectedDate
    && availabilityErrorDate !== selectedDate;
  const availabilityError = availabilityErrorDate === selectedDate;
  const availableSlots = timeSlots.filter((time) => !reservedSlots.includes(time) && !isPastTimeSlot(selectedDate, time));

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      void navigate('/login', { replace: true, state: { from: `/coaches/${id ?? ''}` } });
    }
  }, [id, isAuthLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (isAuthLoading || !isAuthenticated || !id || !isValidCoachId) return;
    const controller = new AbortController();
    void coachService.getCoachById(coachId, controller.signal)
      .then(setCoach)
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('No se ha podido cargar la información del entrenador.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [coachId, id, isAuthLoading, isAuthenticated, isValidCoachId]);

  useEffect(() => {
    if (!coach) return;
    const controller = new AbortController();
    void coachService.getReservedCoachSlots(coach.id, selectedDate, controller.signal)
      .then((slots) => {
        setAvailability({ date: selectedDate, slots });
        setAvailabilityErrorDate(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAvailabilityErrorDate(selectedDate);
          setSnackbar({ open: true, message: 'No se han podido consultar los horarios. Inténtalo de nuevo.' });
        }
      });
    return () => controller.abort();
  }, [coach, selectedDate]);

  const confirmBooking = async () => {
    if (!coach || !user || !isAuthenticated || !selectedDate || !selectedTime
      || isPastTimeSlot(selectedDate, selectedTime) || reservedSlots.includes(selectedTime)
      || isLoadingAvailability || availabilityError) return;
    setIsSubmitting(true);
    try {
      await coachService.bookCoach(coach.id, user.id, selectedDate, selectedTime);
      setIsDialogOpen(false);
      setIsSuccessDialogOpen(true);
    } catch (error: unknown) {
      setIsDialogOpen(false);
      setSnackbar({ open: true, message: getErrorMessage(error) });
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setAvailability((current) => ({
          date: selectedDate,
          slots: [...new Set([
            ...(current?.date === selectedDate ? current.slots : []),
            selectedTime,
          ])],
        }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthLoading || !isAuthenticated || (isLoading && isValidCoachId)) {
    return (
      <Box role="status" aria-label="Cargando entrenador" sx={{ minHeight: '55vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress color="error" />
      </Box>
    );
  }

  return (
    <Box component="section" sx={{ maxWidth: 950, mx: 'auto', width: '100%', px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 3, sm: 5 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Button component={Link} to="/coaches" color="inherit" sx={{ color: 'rgba(255,255,255,0.75)', textTransform: 'none' }}>
          ← Entrenadores
        </Button>
        <Box sx={{ width: '1px', height: 24, bgcolor: 'rgba(255,255,255,0.25)' }} />
        <Typography component="h1" variant="h5" sx={{ color: 'white', fontWeight: 900, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          {coach?.name ?? 'Entrenador'}
        </Typography>
      </Box>

      {loadError && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>{loadError}</Alert>}
      {!isValidCoachId && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>El entrenador solicitado no es válido.</Alert>}

      {coach && (
        <Grid container spacing={{ xs: 2.5, md: 3 }} sx={{ alignItems: 'stretch' }}>
          <Grid size={{ xs: 12, md: 5 }} sx={{ position: 'relative', minHeight: { xs: 400, md: 'auto' } }}>
            <Box sx={{ position: { xs: 'relative', md: 'absolute' }, top: 0, left: 0, right: 0, bottom: 0, height: '100%' }}>
              <CardMedia
                component="img"
                image={coachService.getCoachImageUrl(coach.id)}
                alt={`Entrenamiento de pádel con ${coach.name}`}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = coachImage;
                }}
                sx={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'top center',
                  borderRadius: 4,
                }}
              />
            </Box>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <Stack spacing={3}>
              <Paper elevation={0} sx={{ p: { xs: 2.25, sm: 3 }, borderRadius: 4, boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)' }}>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', gap: 1.5 }}>
                  <Typography component="h2" variant="h4" sx={{ color: '#111318', fontWeight: 900 }}>
                    {coach.name}
                  </Typography>
                  <Box sx={{ textAlign: { xs: 'left', sm: 'right' }, flexShrink: 0 }}>
                    <Typography variant="h4" sx={{ color: '#111318', fontWeight: 900, lineHeight: 1 }}>
                      {coach.sessionPrice == null ? 'Consultar' : `€${coach.sessionPrice}`}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#626875' }}>por sesión</Typography>
                  </Box>
                </Box>
                <Grid container spacing={1.25} sx={{ mt: 2 }}>
                  <Grid size={{ xs: 12, sm: 5 }}>
                    <Box sx={{ height: '100%', p: 1.5, bgcolor: '#f0f1f4', borderRadius: 3 }}>
                      <Typography variant="caption" sx={{ display: 'block', color: '#626875', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                        Certificación FEP
                      </Typography>
                      <Typography variant="subtitle1" sx={{ mt: 0.4, color: '#17191e', fontWeight: 700, fontSize: '1rem' }}>
                        FEP Nivel {coach.skillLevel ?? '—'}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 7 }}>
                    <Box sx={{ height: '100%', p: 1.5, bgcolor: '#f0f1f4', borderRadius: 3 }}>
                      <Typography variant="caption" sx={{ display: 'block', color: '#626875', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                        Especialidad
                      </Typography>
                      <Typography variant="subtitle1" sx={{ mt: 0.4, color: '#17191e', fontWeight: 700, fontSize: '1rem' }}>
                        {getCoachLevelAudience(coach.skillLevel)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>

              <Paper elevation={0} sx={{ p: { xs: 2.25, sm: 3 }, borderRadius: 4, boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)' }}>
                <Typography variant="overline" sx={{ color: '#16181d', fontWeight: 900, letterSpacing: '0.14em' }}>
                  Seleccionar día
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1, mt: 1.25, pb: 1, overflowX: 'auto', scrollbarWidth: 'thin', '&::-webkit-scrollbar': { height: 5 }, '&::-webkit-scrollbar-thumb': { bgcolor: '#d0d3da', borderRadius: 5 } }}>
                  {days.map((date, index) => {
                    const value = formatDate(date);
                    const label = index === 0 ? `Hoy, ${dateLabel.format(date)}` : weekdayDateLabel.format(date);
                    const selected = selectedDate === value;
                    return (
                        <Button
                            key={value}
                            variant="outlined"
                            color="inherit"
                            aria-pressed={selected}
                            onClick={(event) => {
                              event.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
                              handleSelectDate(value);
                            }}
                            sx={{
                              position: 'relative',
                              overflow: 'hidden',
                              flex: '0 0 auto',
                              px: 1.5,
                              minHeight: 42,
                              borderRadius: 2.5,
                              whiteSpace: 'nowrap',
                              textTransform: 'none',
                              fontWeight: 700,
                              color: selected ? 'white' : '#515866',
                              borderColor: selected ? '#e60012' : '#d8dbe1',
                              bgcolor: '#f0f1f4',
                              transition: 'color 200ms ease, border-color 200ms ease, background-color 200ms ease',
                              '&:hover': {
                                bgcolor: selected ? '#f0f1f4' : '#e5e7eb',
                                borderColor: selected ? '#c4000f' : '#c5c9d2',
                              },
                              '&:hover .day-pill-bg': {
                                bgcolor: '#c4000f',
                              },
                            }}
                        >
                          {selected && (
                              <Box
                                  component={motion.span}
                                  className="day-pill-bg"
                                  layoutId="coach-selected-day-pill"
                                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                  sx={{
                                    position: 'absolute',
                                    inset: 0,
                                    borderRadius: 'inherit',
                                    bgcolor: '#e60012',
                                    zIndex: 0,
                                  }}
                              />
                          )}
                          <Box component="span" sx={{ position: 'relative', zIndex: 1 }}>
                            {label}
                          </Box>
                        </Button>
                    );
                  })}
                </Box>

                <Typography variant="overline" sx={{ display: 'block', mt: 2.5, color: '#16181d', fontWeight: 900, letterSpacing: '0.14em' }}>
                  Horas disponibles
                </Typography>
                {selectedDay && (
                    <Box sx={{ overflow: 'hidden', mb: 1.25 }}>
                      <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                        <Typography
                            component={motion.span}
                            key={selectedDate}
                            custom={slideDirection}
                            variants={hoursSlideVariants}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variant="caption"
                            sx={{ display: 'block', color: '#626875' }}
                        >
                          {weekdayDateLabel.format(selectedDay)}
                        </Typography>
                      </AnimatePresence>
                    </Box>
                )}

                {availabilityError && (
                    <Alert severity="error" sx={{ mt: 1, borderRadius: 3 }}>
                      No se han podido consultar los horarios. Inténtalo de nuevo seleccionando otra fecha.
                    </Alert>
                )}
                <Box sx={{ position: 'relative', mt: 1, overflow: 'hidden' }}>
                  {isLoadingAvailability && (
                      <Box
                          role="status"
                          aria-label="Consultando horarios"
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            display: 'grid',
                            placeItems: 'center',
                            zIndex: 1,
                          }}
                      >
                        <CircularProgress size={24} color="error" />
                      </Box>
                  )}
                  <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                    <motion.div
                        key={selectedDate}
                        custom={slideDirection}
                        variants={hoursSlideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                    >
                      {!isLoadingAvailability && !availabilityError && availableSlots.length === 0 ? (
                          <Box sx={{
                            minHeight: 96,
                            px: 2.5,
                            py: 1.5,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1.75,
                            bgcolor: 'grey.900',
                            borderRadius: 3,
                            border: '1px solid',
                            borderColor: 'grey.800',
                          }}
                          >
                            <AccessTimeRoundedIcon sx={{ color: 'grey.300', fontSize: 28, flexShrink: 0 }} />
                            <Box sx={{ textAlign: 'left' }}>
                              <Typography variant="body2" sx={{ color: 'white', fontWeight: 900, lineHeight: 1.25 }}>
                                No hay horas disponibles
                              </Typography>
                              <Typography variant="caption" sx={{ display: 'block', color: 'grey.400', mt: 0.35, lineHeight: 1.35 }}>
                                Selecciona otra fecha en el calendario para ver las franjas libres.
                              </Typography>
                            </Box>
                          </Box>
                      ) : (
                          <Grid
                              container
                              spacing={1}
                              sx={{
                                opacity: isLoadingAvailability ? 0.45 : 1,
                                transition: 'opacity 0.15s ease',
                              }}
                          >
                            {timeSlots.map((time) => {
                              const selected = selectedTime === time;
                              const isPast = isPastTimeSlot(selectedDate, time);
                              const isReserved = reservedSlots.includes(time);
                              const isUnavailable = isPast || isReserved;
                              return (
                                  <Grid key={time} size={{ xs: 4, sm: 4 }}>
                                    <Button
                                        fullWidth
                                        disabled={isUnavailable || isLoadingAvailability || availabilityError}
                                        variant={selected ? 'contained' : 'outlined'}
                                        color={selected ? 'error' : 'inherit'}
                                        aria-pressed={selected}
                                        aria-label={isReserved ? `${time}, reservada` : isPast ? `${time}, no disponible` : time}
                                        onClick={() => setSelectedTime(time)}
                                        sx={{
                                          minHeight: 44,
                                          borderRadius: 2.5,
                                          color: isUnavailable ? '#858b96' : selected ? 'white' : '#23262d',
                                          borderColor: selected ? '#e60012' : '#d8dbe1',
                                          bgcolor: isUnavailable ? '#e5e7eb' : selected ? '#e60012' : '#f7f7f9',
                                          fontWeight: 800,
                                          '&:hover': { borderColor: '#e60012', bgcolor: selected ? '#c4000f' : '#fff1f2' },
                                          '&.Mui-disabled': { color: '#858b96', borderColor: '#d8dbe1', bgcolor: '#e5e7eb' },
                                        }}
                                    >
                                      {time}
                                    </Button>
                                  </Grid>
                              );
                            })}
                          </Grid>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </Box>
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  color="error"
                  disabled={!selectedDate || !selectedTime || isPastTimeSlot(selectedDate, selectedTime)
                    || reservedSlots.includes(selectedTime) || isLoadingAvailability || availabilityError}
                  onClick={() => setIsDialogOpen(true)}
                  sx={{ mt: 2.5, minHeight: 50, borderRadius: 3, bgcolor: '#e60012', fontWeight: 900, textTransform: 'uppercase', boxShadow: '0 8px 20px rgba(230,0,18,0.22)', '&:hover': { bgcolor: '#c4000f', boxShadow: '0 10px 22px rgba(230,0,18,0.28)' } }}
                >
                  Reservar sesión{selectedTime ? ` · ${selectedTime}` : ''}
                </Button>
              </Paper>
            </Stack>
          </Grid>
        </Grid>
      )}

      <Dialog
        open={isDialogOpen}
        onClose={() => {
          if (!isSubmitting) setIsDialogOpen(false);
        }}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } } } }}
      >
        <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>Confirmar reserva</DialogTitle>
        <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
          <DialogContentText sx={{ color: 'grey.700' }}>
            ¿Confirmar sesión con {coach?.name} para el {formatBookingDate(selectedDate)} a las {selectedTime}?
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
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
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
              onClick={() => void confirmBooking()}
              disabled={isSubmitting}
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
            {isSubmitting ? <CircularProgress size={21} color="inherit" /> : 'Confirmar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={isSuccessDialogOpen}
        onClose={() => setIsSuccessDialogOpen(false)}
        aria-labelledby="booking-success-title"
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: 4, p: { xs: 2.5, sm: 3 }, m: { xs: 2, sm: 4 } } } }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', py: 0.5 }}>
          <Box sx={{ display: 'grid', width: 64, height: 64, placeItems: 'center', borderRadius: 3, bgcolor: '#d1fae5', color: '#059669', fontSize: 38, fontWeight: 700 }}>
            ✓
          </Box>
          <Typography id="booking-success-title" component="h2" variant="h5" sx={{ mt: 2.5, color: '#111318', fontWeight: 900, lineHeight: 1.15 }}>
            ¡Reserva confirmada!
          </Typography>
          <Typography sx={{ mt: 1, color: '#17191e', fontWeight: 800 }}>
            {coach?.name}
          </Typography>
          <Typography sx={{ mt: 0.5, color: '#626875' }}>
            {formatBookingDate(selectedDate)} · <Box component="span" sx={{ color: '#17191e', fontWeight: 800 }}>{selectedTime}</Box>
          </Typography>
          {coach && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, width: '100%', mt: 2.5, p: 1.75, borderRadius: 3, bgcolor: '#f0f1f4', textAlign: 'left' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Typography variant="body2" sx={{ color: '#626875' }}>Duración</Typography>
                <Typography variant="body2" sx={{ color: '#17191e', fontWeight: 800 }}>2 horas</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Typography variant="body2" sx={{ color: '#626875' }}>Tipo</Typography>
                <Typography variant="body2" sx={{ color: '#17191e', fontWeight: 800 }}>Entrenamiento</Typography>
              </Box>
            </Box>
          )}
          <Button
            fullWidth
            variant="contained"
            color="error"
            onClick={() => {
              setIsSuccessDialogOpen(false);
              void navigate('/coaches');
            }}
            sx={{
              mt: 2.5,
              minHeight: 46,
              borderRadius: 3,
              bgcolor: '#e60012',
              boxShadow: '0 8px 20px rgba(230,0,18,.22)',
              '&:hover': { bgcolor: '#c4000f' },
              fontWeight: 800,
              textTransform: 'none',
            }}
          >
            Volver a entrenadores
          </Button>
        </Box>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={7000}
        onClose={() => setSnackbar((current) => ({ ...current, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          severity="error"
          variant="standard"
          onClose={() => setSnackbar((current) => ({ ...current, open: false }))}
          sx={{
            width: { xs: 'calc(100vw - 32px)', sm: 420 },
            borderRadius: 2.5,
            bgcolor: 'white',
            color: '#252830',
            boxShadow: '0 12px 36px rgba(0,0,0,0.22)',
            fontSize: 16,
            '& .MuiAlert-icon': { color: '#e60012', fontSize: 24, alignItems: 'center' },
          }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default CoachDetailPage;
