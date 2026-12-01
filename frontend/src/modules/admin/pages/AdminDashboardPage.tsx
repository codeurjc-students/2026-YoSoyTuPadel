import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Divider,
  InputAdornment,
  MenuItem,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  DeleteOutlineRounded as DeleteOutlineRoundedIcon,
  EditOutlined as EditOutlinedIcon,
  EventAvailableRounded as EventAvailableRoundedIcon,
  PersonOutlineRounded as PersonOutlineRoundedIcon,
} from '@mui/icons-material';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import {
  ListSkeleton,
  StaggerGroup,
  StaggerItem,
} from '../../core/components/MotionPrimitives';
import api from '../../../service/api';
import { authService, type AuthUser } from '../../auth/services/authService';
import { coachService, type CoachDTO } from '../../coaches/services/coachService';
import CreateCoachDialog from '../components/CreateCoachDialog';
import { courtService, type CourtDTO } from '../../courts/services/courtService';
import toast from 'react-hot-toast';

type MainTab = 'users' | 'bookings';
type UserFilter = 'clients' | 'coaches';
type UserRole = 'USER' | 'COACH' | 'ADMIN';

const PAGE_SIZE = 10;
const EASE_FLUID = [0.16, 1, 0.3, 1] as const;

const mainTabFanVariants: Variants = {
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
    transition: { duration: 0.38, ease: EASE_FLUID },
  },
  exit: (direction: number) => ({
    transformOrigin: '50% 145%',
    opacity: 0,
    rotate: direction * -5.5,
    x: direction * -110,
    y: 18,
    pointerEvents: 'none',
    transition: {
      duration: 0.32,
      ease: EASE_FLUID,
      transformOrigin: { duration: 0 },
    },
  }),
};

const userFilterSlideVariants: Variants = {
  enter: (direction: number) => ({
    opacity: direction === 0 ? 1 : 0,
    x: direction * 36,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -36,
    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
  }),
};

interface AdminUser {
  id: number;
  name: string;
  nickname: string | null;
  email: string;
  role: UserRole;
  sessionPrice: number | null;
  skillLevel: number | null;
}

interface BookingDTO {
  id: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  bookingPrice: number | null;
  type: 'MATCH' | 'TRAINING';
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  userId: number;
  courtId: number | null;
  coachId: number | null;
}

interface BookingPage {
  content: BookingDTO[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

interface AdminBooking extends BookingDTO {
  user: AdminUser | null;
  resourceName: string;
  image: string;
}

type Confirmation =
    | { kind: 'save-user'; user: AdminUser }
    | { kind: 'delete-user-image'; user: AdminUser }
    | { kind: 'cancel-booking'; booking: AdminBooking }
    | { kind: 'delete-user'; user: AdminUser }
    | { kind: 'delete-booking'; booking: AdminBooking };

const cardSx = {
  borderRadius: 4,
  border: '1px solid #e8e8eb',
  bgcolor: 'white',
  color: 'grey.900',
  boxShadow: '0 12px 32px rgba(17, 19, 24, 0.08)',
  transition: 'transform 300ms ease, box-shadow 300ms ease',
  '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 16px 36px rgba(17, 19, 24, 0.14)' },
};

function normalizeRole(role: string): UserRole {
  const normalized = role.toUpperCase().replace(/^ROLE_/, '');
  return normalized === 'COACH' || normalized === 'ADMIN' ? normalized : 'USER';
}

function toAdminUser(user: AuthUser): AdminUser {
  return {
    id: user.id,
    name: user.name ?? user.nickname ?? 'Usuario sin nombre',
    nickname: user.nickname,
    email: user.email,
    role: normalizeRole(user.role),
    sessionPrice: user.sessionPrice ?? null,
    skillLevel: user.skillLevel ?? null,
  };
}

function mergeUniqueById<T extends { id: number }>(current: T[], incoming: T[]): T[] {
  const existingIds = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !existingIds.has(item.id))];
}

function roleLabel(role: UserRole): string {
  if (role === 'COACH') return 'Entrenador';
  if (role === 'ADMIN') return 'Administrador';
  return 'Cliente';
}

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

function isPendingBooking(booking: AdminBooking) {
  const [year, month, day] = booking.bookingDate.split('-').map(Number);
  const [hour, minute] = booking.startTime.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime() >= Date.now()
      && booking.status !== 'CANCELLED';
}

function BookingCard({
                       booking,
                       onCancel,
                       onDelete,
                     }: Readonly<{
  booking: AdminBooking;
  onCancel: () => void;
  onDelete: () => void;
}>) {
  const userName = booking.user?.name || booking.user?.nickname || 'Usuario desconocido';
  const canCancel = isPendingBooking(booking);
  const finalStatus = booking.status === 'CANCELLED' ? 'Cancelada' : 'Terminada';

  return (
      <Card elevation={0} sx={cardSx}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} sx={{ alignItems: { xs: 'stretch', md: 'center' } }}>
            <Box
                component="img"
                src={booking.image}
                alt={booking.resourceName}
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = booking.type === 'TRAINING'
                      ? '/images/coach-training.jpg'
                      : '/images/padel-court-overhead.jpg';
                }}
                sx={{ width: { xs: '100%', md: 140 }, height: 110, objectFit: 'cover', objectPosition: 'top', borderRadius: 3, bgcolor: 'grey.100' }}
            />
            <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip
                    variant="filled"
                    color="error"
                    label={booking.type === 'MATCH' ? 'Partido' : 'Entrenamiento'}
                    size="small"
                    sx={{ bgcolor: '#424242', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', height: 26, borderRadius: 1.5, color: 'white' }}
                />
              </Stack>
              <Typography sx={{ color: 'grey.900', fontSize: '1.2rem', fontWeight: 900 }}>
                {booking.type === 'TRAINING' ? 'Entrenador' : 'Pista'}: {booking.resourceName}
              </Typography>
              <Typography sx={{ color: 'grey.900', fontWeight: 700 }}>Usuario: {userName}</Typography>
              <Typography sx={{ color: 'grey.800', fontWeight: 600 }}>
                {formatDate(booking.bookingDate)} · {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
              </Typography>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', pt: 0.5 }}>
                {booking.bookingPrice !== null && (
                    <Typography sx={{ color: 'grey.900', fontSize: '1.05rem', fontWeight: 900 }}>
                      {booking.bookingPrice.toFixed(2)} €
                    </Typography>
                )}
                {!canCancel && (
                    <Chip
                        size="small"
                        color={booking.status === 'CANCELLED' ? 'error' : 'success'}
                        label={finalStatus}
                        sx={{ fontWeight: 800 }}
                    />
                )}
              </Stack>
            </Stack>
            <Stack direction={{ xs: 'row', md: 'column' }} spacing={1.2} sx={{ minWidth: { md: 145 } }}>
              {canCancel ? (
                  <Button
                      fullWidth
                      variant="outlined"
                      onClick={onCancel}
                      sx={{ borderColor: 'grey.800', color: 'grey.900', borderWidth: 2, fontWeight: 'bold', textTransform: 'none', borderRadius: 3, '&:hover': { borderWidth: 2, bgcolor: 'grey.100' } }}
                  >
                    Cancelar
                  </Button>
              ) : null}
              <Button fullWidth variant="contained" onClick={onDelete} sx={{ bgcolor: '#e60012', '&:hover': { bgcolor: '#c4000f' }, fontWeight: 800, textTransform: 'none', borderRadius: 3 }}>
                Eliminar
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
  );
}

function AdminDashboardPage() {
  const [mainTab, setMainTab] = useState<MainTab>('users');
  const [mainTabDirection, setMainTabDirection] = useState<1 | -1>(1);
  const [userFilter, setUserFilter] = useState<UserFilter>('clients');
  const [userFilterDirection, setUserFilterDirection] = useState<number>(0);

  const [clients, setClients] = useState<AdminUser[]>([]);
  const [clientsPage, setClientsPage] = useState(0);
  const [totalClients, setTotalClients] = useState(0);
  const [hasMoreClients, setHasMoreClients] = useState(false);
  const [isLoadingMoreClients, setIsLoadingMoreClients] = useState(false);

  const [coaches, setCoaches] = useState<AdminUser[]>([]);
  const [coachesPage, setCoachesPage] = useState(0);
  const [totalCoaches, setTotalCoaches] = useState(0);
  const [hasMoreCoaches, setHasMoreCoaches] = useState(false);
  const [isLoadingMoreCoaches, setIsLoadingMoreCoaches] = useState(false);

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [bookingsPage, setBookingsPage] = useState(0);
  const [hasMoreBookings, setHasMoreBookings] = useState(false);
  const [pendingLimit, setPendingLimit] = useState(PAGE_SIZE);
  const [completedLimit, setCompletedLimit] = useState(PAGE_SIZE);
  const [isLoadingMorePending, setIsLoadingMorePending] = useState(false);
  const [isLoadingMoreCompleted, setIsLoadingMoreCompleted] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isBookingsLoading, setIsBookingsLoading] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(() => import.meta.env.MODE === 'test');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [originalEditingUser, setOriginalEditingUser] = useState<AdminUser | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isCreateCoachOpen, setIsCreateCoachOpen] = useState(false);
  const [imageVersions, setImageVersions] = useState<Record<number, number>>({});

  const userCacheRef = useRef(new Map<number, Promise<AdminUser | null>>());
  const coachCacheRef = useRef(new Map<number, Promise<CoachDTO>>());
  const courtCacheRef = useRef(new Map<number, Promise<CourtDTO>>());

  const hasChanges = Boolean(editingUser && originalEditingUser && (
      editingUser.name !== originalEditingUser.name
      || editingUser.nickname !== originalEditingUser.nickname
      || editingUser.email !== originalEditingUser.email
      || editingUser.sessionPrice !== originalEditingUser.sessionPrice
      || editingUser.skillLevel !== originalEditingUser.skillLevel
  ));

  const getCachedUser = useCallback((userId: number, signal?: AbortSignal): Promise<AdminUser | null> => {
    let promise = userCacheRef.current.get(userId);
    if (!promise) {
      promise = authService.getUserById(userId, signal)
          .then(toAdminUser)
          .catch(() => null);
      userCacheRef.current.set(userId, promise);
    }
    return promise;
  }, []);

  const getCachedCoach = useCallback((coachId: number, signal?: AbortSignal): Promise<CoachDTO> => {
    let promise = coachCacheRef.current.get(coachId);
    if (!promise) {
      promise = coachService.getCoachById(coachId, signal);
      coachCacheRef.current.set(coachId, promise);
    }
    return promise;
  }, []);

  const getCachedCourt = useCallback((courtId: number, signal?: AbortSignal): Promise<CourtDTO> => {
    let promise = courtCacheRef.current.get(courtId);
    if (!promise) {
      promise = courtService.getCourtById(courtId, signal);
      courtCacheRef.current.set(courtId, promise);
    }
    return promise;
  }, []);

  const fetchBookingsPage = useCallback(async (
      pageToLoad: number,
      signal?: AbortSignal,
  ): Promise<{ items: AdminBooking[]; pageNumber: number; hasMore: boolean }> => {
    const { data } = await api.get<BookingPage>('/api/v1/bookings', {
      params: { page: pageToLoad, size: PAGE_SIZE },
      signal,
    });

    const items = await Promise.all(
        data.content.map(async (booking) => {
          const resolvedUser = await getCachedUser(booking.userId, signal);

          if (booking.type === 'TRAINING' && booking.coachId !== null) {
            const coach = await getCachedCoach(booking.coachId, signal);
            return {
              ...booking,
              user: resolvedUser,
              resourceName: coach.name,
              image: coachService.getCoachImageUrl(booking.coachId),
            };
          }

          if (booking.courtId !== null) {
            const court = await getCachedCourt(booking.courtId, signal);
            return {
              ...booking,
              user: resolvedUser,
              resourceName: court.name,
              image: '/images/padel-court-overhead.jpg',
            };
          }

          return {
            ...booking,
            user: resolvedUser,
            resourceName: 'Reserva',
            image: '/images/padel-court-overhead.jpg',
          };
        }),
    );

    return {
      items,
      pageNumber: data.number,
      hasMore: !data.last,
    };
  }, [getCachedCoach, getCachedCourt, getCachedUser]);

  const fetchBookingsUntilTargets = useCallback(async (
      initialItems: AdminBooking[],
      startPage: number,
      initialHasMore: boolean,
      targetPending: number,
      targetCompleted: number,
      signal?: AbortSignal,
  ) => {
    let accumulated = initialItems;
    let currentPage = startPage;
    let hasMore = initialHasMore;

    while (hasMore) {
      const pendingCount = accumulated.filter(isPendingBooking).length;
      const completedCount = accumulated.length - pendingCount;
      if (pendingCount >= targetPending && completedCount >= targetCompleted) {
        break;
      }
      const next = await fetchBookingsPage(currentPage + 1, signal);
      accumulated = mergeUniqueById(accumulated, next.items);
      currentPage = next.pageNumber;
      hasMore = next.hasMore;
    }

    return { items: accumulated, pageNumber: currentPage, hasMore };
  }, [fetchBookingsPage]);

  const handleMainTabChange = (_: unknown, nextTab: MainTab) => {
    if (nextTab === mainTab) return;
    setMainTabDirection(nextTab === 'bookings' ? 1 : -1);
    setUserFilterDirection(0);
    setMainTab(nextTab);
  };

  const handleUserFilterChange = (_: unknown, nextFilter: UserFilter) => {
    if (nextFilter === userFilter) return;
    setUserFilterDirection(nextFilter === 'coaches' ? 1 : -1);
    setUserFilter(nextFilter);
  };

  useEffect(() => {
    const activeLoading = mainTab === 'users' ? isLoading : isBookingsLoading;
    if (!activeLoading) {
      setShowSkeleton(false);
      return;
    }
    const timer = window.setTimeout(() => setShowSkeleton(true), 400);
    return () => window.clearTimeout(timer);
  }, [isBookingsLoading, isLoading, mainTab]);

  useEffect(() => {
    const controller = new AbortController();

    void Promise.all([
      authService.getUsersPage(0, PAGE_SIZE, 'USER', controller.signal),
      authService.getUsersPage(0, PAGE_SIZE, 'COACH', controller.signal),
    ])
        .then(([clientsResult, coachesResult]) => {
          const mappedClients = clientsResult.content.map(toAdminUser);
          const mappedCoaches = coachesResult.content.map(toAdminUser);
          for (const mappedUser of [...mappedClients, ...mappedCoaches]) {
            userCacheRef.current.set(mappedUser.id, Promise.resolve(mappedUser));
          }

          setClients(mappedClients);
          setClientsPage(clientsResult.number);
          setTotalClients(clientsResult.totalElements);
          setHasMoreClients(!clientsResult.last);

          setCoaches(mappedCoaches);
          setCoachesPage(coachesResult.number);
          setTotalCoaches(coachesResult.totalElements);
          setHasMoreCoaches(!coachesResult.last);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setLoadError(authService.getErrorMessage(error));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsLoading(false);
        });

    void fetchBookingsPage(0, controller.signal)
        .then((firstPage) => fetchBookingsUntilTargets(
            firstPage.items,
            firstPage.pageNumber,
            firstPage.hasMore,
            PAGE_SIZE,
            PAGE_SIZE,
            controller.signal,
        ))
        .then((result) => {
          setBookings(result.items);
          setBookingsPage(result.pageNumber);
          setHasMoreBookings(result.hasMore);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setLoadError(authService.getErrorMessage(error));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setIsBookingsLoading(false);
        });

    return () => controller.abort();
  }, [fetchBookingsPage, fetchBookingsUntilTargets]);

  const loadMoreClients = async () => {
    if (isLoadingMoreClients || !hasMoreClients) return;
    setIsLoadingMoreClients(true);
    setLoadError(null);
    try {
      const result = await authService.getUsersPage(clientsPage + 1, PAGE_SIZE, 'USER');
      const mappedClients = result.content.map(toAdminUser);
      for (const mappedUser of mappedClients) {
        userCacheRef.current.set(mappedUser.id, Promise.resolve(mappedUser));
      }
      setClients((current) => mergeUniqueById(current, mappedClients));
      setClientsPage(result.number);
      setTotalClients(result.totalElements);
      setHasMoreClients(!result.last);
    } catch (error: unknown) {
      setLoadError(authService.getErrorMessage(error));
    } finally {
      setIsLoadingMoreClients(false);
    }
  };

  const loadMoreCoaches = async () => {
    if (isLoadingMoreCoaches || !hasMoreCoaches) return;
    setIsLoadingMoreCoaches(true);
    setLoadError(null);
    try {
      const result = await authService.getUsersPage(coachesPage + 1, PAGE_SIZE, 'COACH');
      const mappedCoaches = result.content.map(toAdminUser);
      for (const mappedUser of mappedCoaches) {
        userCacheRef.current.set(mappedUser.id, Promise.resolve(mappedUser));
      }
      setCoaches((current) => mergeUniqueById(current, mappedCoaches));
      setCoachesPage(result.number);
      setTotalCoaches(result.totalElements);
      setHasMoreCoaches(!result.last);
    } catch (error: unknown) {
      setLoadError(authService.getErrorMessage(error));
    } finally {
      setIsLoadingMoreCoaches(false);
    }
  };

  const pendingBookings = useMemo(() => bookings.filter(isPendingBooking), [bookings]);
  const completedBookings = useMemo(() => bookings.filter((booking) => !isPendingBooking(booking)), [bookings]);

  const visiblePendingBookings = useMemo(
      () => pendingBookings.slice(0, pendingLimit),
      [pendingBookings, pendingLimit],
  );
  const visibleCompletedBookings = useMemo(
      () => completedBookings.slice(0, completedLimit),
      [completedBookings, completedLimit],
  );

  const loadMoreBookingSection = async (section: 'pending' | 'completed') => {
    const nextPendingLimit = section === 'pending' ? pendingLimit + PAGE_SIZE : pendingLimit;
    const nextCompletedLimit = section === 'completed' ? completedLimit + PAGE_SIZE : completedLimit;

    if (section === 'pending') {
      setPendingLimit(nextPendingLimit);
    } else {
      setCompletedLimit(nextCompletedLimit);
    }

    const alreadyEnoughInMemory = section === 'pending'
        ? pendingBookings.length >= nextPendingLimit
        : completedBookings.length >= nextCompletedLimit;

    if (alreadyEnoughInMemory || !hasMoreBookings) {
      return;
    }

    const setLoadingSection = section === 'pending' ? setIsLoadingMorePending : setIsLoadingMoreCompleted;
    setLoadingSection(true);
    setLoadError(null);
    try {
      const result = await fetchBookingsUntilTargets(
          bookings,
          bookingsPage,
          hasMoreBookings,
          nextPendingLimit,
          nextCompletedLimit,
      );
      setBookings(result.items);
      setBookingsPage(result.pageNumber);
      setHasMoreBookings(result.hasMore);
    } catch (error: unknown) {
      setLoadError(authService.getErrorMessage(error));
    } finally {
      setLoadingSection(false);
    }
  };

  const displayedUsers = userFilter === 'clients' ? clients : coaches;
  const hasMoreActiveUsers = userFilter === 'clients' ? hasMoreClients : hasMoreCoaches;
  const isLoadingMoreActiveUsers = userFilter === 'clients' ? isLoadingMoreClients : isLoadingMoreCoaches;

  const handleCoachCreated = (coach: AuthUser) => {
    const createdUser: AdminUser = {
      id: coach.id,
      name: coach.name ?? coach.nickname ?? 'Entrenador sin nombre',
      nickname: coach.nickname,
      email: coach.email,
      role: 'COACH',
      sessionPrice: coach.sessionPrice ?? null,
      skillLevel: coach.skillLevel ?? null,
    };
    userCacheRef.current.set(createdUser.id, Promise.resolve(createdUser));
    setCoaches((current) => mergeUniqueById(current, [createdUser]));
    setTotalCoaches((count) => count + 1);
  };

  const handleDeleteUserImage = async (user: AdminUser) => {
    try {
      await authService.deleteUserImage(user.id);
      setImageVersions((current) => ({ ...current, [user.id]: (current[user.id] ?? 0) + 1 }));
      toast.success('Foto eliminada correctamente.');
    } catch (error: unknown) {
      toast.error(authService.getErrorMessage(error));
    }
  };

  const confirmAction = async () => {
    if (!confirmation) return;
    try {
      if (confirmation.kind === 'save-user') {
        await authService.updateUser(confirmation.user.id, {
          name: confirmation.user.name.trim(),
          email: confirmation.user.email.trim(),
          sessionPrice: confirmation.user.sessionPrice,
          ...(confirmation.user.role === 'USER' && confirmation.user.nickname
              ? { nickname: confirmation.user.nickname.trim() }
              : {}),
          ...(confirmation.user.role === 'COACH' && confirmation.user.skillLevel !== null
              ? { skillLevel: confirmation.user.skillLevel }
              : {}),
        });
        userCacheRef.current.set(confirmation.user.id, Promise.resolve(confirmation.user));
        if (confirmation.user.role === 'COACH') {
          setCoaches((current) => current.map((user) => user.id === confirmation.user.id ? confirmation.user : user));
        } else {
          setClients((current) => current.map((user) => user.id === confirmation.user.id ? confirmation.user : user));
        }
        setBookings((current) => current.map((booking) => (
            booking.userId === confirmation.user.id ? { ...booking, user: confirmation.user } : booking
        )));
        setEditingUser(null);
        setOriginalEditingUser(null);
        setSuccessMessage('Usuario modificado con éxito.');
      } else if (confirmation.kind === 'delete-user-image') {
        await handleDeleteUserImage(confirmation.user);
      } else if (confirmation.kind === 'cancel-booking') {
        await api.patch(`/api/v1/bookings/${confirmation.booking.id}`);
        setBookings((current) => current.map((booking) => booking.id === confirmation.booking.id ? { ...booking, status: 'CANCELLED' } : booking));
        setSuccessMessage('Reserva cancelada con éxito.');
      } else if (confirmation.kind === 'delete-user') {
        await api.delete(`/api/v1/users/${confirmation.user.id}`);
        userCacheRef.current.delete(confirmation.user.id);
        if (confirmation.user.role === 'COACH') {
          setCoaches((current) => current.filter((user) => user.id !== confirmation.user.id));
          setTotalCoaches((count) => Math.max(0, count - 1));
        } else {
          setClients((current) => current.filter((user) => user.id !== confirmation.user.id));
          setTotalClients((count) => Math.max(0, count - 1));
        }
        setSuccessMessage('Usuario eliminado con éxito.');
      } else {
        await api.delete(`/api/v1/bookings/${confirmation.booking.id}`);
        setBookings((current) => current.filter((booking) => booking.id !== confirmation.booking.id));
        setSuccessMessage('Reserva eliminada con éxito.');
      }
      setConfirmation(null);
    } catch (error: unknown) {
      setLoadError(authService.getErrorMessage(error));
    }
  };

  return (
      <Box component="section" sx={{ maxWidth: 1220, mx: 'auto', px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 4, sm: 7 } }}>
        <Typography component="h1" align="center" sx={{ color: 'white', fontSize: { xs: 24, sm: 30 }, fontWeight: 900, letterSpacing: '0.16em', mb: 4 }}>
          PANEL DE ADMINISTRACIÓN
        </Typography>

        <Box sx={{ borderBottom: '1px solid rgba(255,255,255,0.12)', mb: 4 }}>
          <Tabs
              value={mainTab}
              onChange={handleMainTabChange}
              centered
              textColor="inherit"
              sx={{
                '& .MuiTabs-indicator': { bgcolor: '#e60012', height: 3 },
                '& .MuiTab-root': { color: 'grey.400', fontWeight: 800, textTransform: 'none', minWidth: 150 },
                '& .Mui-selected': { color: 'white' },
              }}
          >
            <Tab value="users" label="Usuarios" icon={<PersonOutlineRoundedIcon />} iconPosition="start" />
            <Tab value="bookings" label="Reservas" icon={<EventAvailableRoundedIcon />} iconPosition="start" />
          </Tabs>
        </Box>

        {loadError && <Alert severity="error" sx={{ mb: 3 }}>{loadError}</Alert>}
        {!loadError && (
            <Box sx={{ position: 'relative' }}>
              <AnimatePresence mode="popLayout" initial={false} custom={mainTabDirection}>
                {mainTab === 'users' ? (
                    <motion.div
                        key="main-tab-users"
                        custom={mainTabDirection}
                        variants={mainTabFanVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        style={{
                          width: '100%',
                          transformOrigin: '50% 145%',
                          backfaceVisibility: 'hidden',
                          willChange: 'transform, opacity',
                        }}
                    >
                      {isLoading && showSkeleton && <ListSkeleton rows={5} height={132} />}
                      {!isLoading && (
                          <>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
                              <Tabs
                                  value={userFilter}
                                  onChange={handleUserFilterChange}
                                  sx={{
                                    '& .MuiTab-root': { color: 'grey.400', fontWeight: 700, textTransform: 'none' },
                                    '& .Mui-selected': { color: '#fff' },
                                    '& .MuiTabs-indicator': { bgcolor: '#e60012' },
                                  }}
                              >
                                <Tab value="clients" label={`Clientes (${totalClients})`} />
                                <Tab value="coaches" label={`Entrenadores (${totalCoaches})`} />
                              </Tabs>
                              <AnimatePresence initial={false}>
                                {userFilter === 'coaches' && (
                                    <motion.div
                                        key="add-coach-btn"
                                        initial={{ opacity: 0, x: 16 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 16 }}
                                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                    >
                                      <Button
                                          variant="contained"
                                          onClick={() => setIsCreateCoachOpen(true)}
                                          sx={{ bgcolor: '#e60012', boxShadow: '0 8px 20px rgba(230,0,18,.22)', '&:hover': { bgcolor: '#c4000f' }, fontWeight: 900, textTransform: 'uppercase', borderRadius: 3 }}
                                      >
                                        AÑADIR ENTRENADOR
                                      </Button>
                                    </motion.div>
                                )}
                              </AnimatePresence>
                            </Box>

                            <Box sx={{ overflow: 'hidden' }}>
                              <AnimatePresence mode="wait" custom={userFilterDirection}>
                                <motion.div
                                    key={userFilter}
                                    custom={userFilterDirection}
                                    variants={userFilterSlideVariants}
                                    initial="enter"
                                    animate="center"
                                    exit="exit"
                                    style={{ willChange: 'transform, opacity' }}
                                >
                                  <StaggerGroup key={userFilter}>
                                    <Stack spacing={2}>
                                      {displayedUsers.map((user) => (
                                          <StaggerItem key={user.id}>
                                            <Card elevation={0} sx={{ ...cardSx, display: 'flex', flexDirection: { xs: 'column', sm: 'row' } }}>
                                              <Box sx={{ p: 2.5, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                                                <Avatar
                                                    src={`/api/v1/users/${user.id}/image?v=${imageVersions[user.id] ?? 0}`}
                                                    alt={user.name}
                                                    slotProps={{ img: { loading: 'lazy', decoding: 'async' } }}
                                                    sx={{ width: 100, height: 100, objectFit: 'cover', bgcolor: '#e60012', fontWeight: 900, fontSize: 28 }}
                                                >
                                                  {initials(user.name)}
                                                </Avatar>
                                              </Box>
                                              <CardContent sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', p: 2.5, '&:last-child': { pb: 2.5 } }}>
                                                <Typography sx={{ fontSize: 18, fontWeight: 900, overflowWrap: 'anywhere' }}>{user.name}</Typography>
                                                <Typography sx={{ mt: 0.5, color: 'grey.600', overflowWrap: 'anywhere' }}>{user.email}</Typography>
                                                <Chip label={roleLabel(user.role)} size="small" sx={{ mt: 1.5, alignSelf: 'flex-start', bgcolor: '#fbe5e7', color: '#b0000d', fontWeight: 800 }} />
                                              </CardContent>
                                              <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />
                                              <Stack direction={{ xs: 'row', sm: 'column' }} spacing={1.2} sx={{ p: 2.5, justifyContent: 'center', minWidth: { sm: 165 } }}>
                                                <Button fullWidth variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => { setEditingUser({ ...user }); setOriginalEditingUser({ ...user }); }} sx={{ borderColor: 'grey.800', color: 'grey.900', borderWidth: 2, fontWeight: 'bold', textTransform: 'none', borderRadius: 3, '&:hover': { borderWidth: 2, bgcolor: 'grey.100' } }}>Modificar</Button>
                                                <Button fullWidth variant="contained" startIcon={<DeleteOutlineRoundedIcon />} onClick={() => setConfirmation({ kind: 'delete-user', user })} sx={{ bgcolor: '#e60012', '&:hover': { bgcolor: '#c4000f' }, fontWeight: 800, textTransform: 'none', borderRadius: 3 }}>Eliminar</Button>
                                              </Stack>
                                            </Card>
                                          </StaggerItem>
                                      ))}
                                      {displayedUsers.length === 0 && (
                                          <Typography sx={{ color: 'grey.400' }}>No hay usuarios en esta sección.</Typography>
                                      )}
                                    </Stack>
                                  </StaggerGroup>

                                  {hasMoreActiveUsers && (
                                      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                                        <Button
                                            variant="outlined"
                                            disabled={isLoadingMoreActiveUsers}
                                            startIcon={isLoadingMoreActiveUsers ? <CircularProgress size={18} color="inherit" /> : undefined}
                                            onClick={() => void (userFilter === 'clients' ? loadMoreClients() : loadMoreCoaches())}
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
                                </motion.div>
                              </AnimatePresence>
                            </Box>
                          </>
                      )}
                    </motion.div>
                ) : (
                    <motion.div
                        key="main-tab-bookings"
                        custom={mainTabDirection}
                        variants={mainTabFanVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        style={{
                          width: '100%',
                          transformOrigin: '50% 145%',
                          backfaceVisibility: 'hidden',
                          willChange: 'transform, opacity',
                        }}
                    >
                      {isBookingsLoading && showSkeleton && <ListSkeleton rows={4} height={132} />}
                      {!isBookingsLoading && (
                          <Stack spacing={4}>
                            {[
                              {
                                key: 'pending' as const,
                                title: 'Reservas pendientes',
                                items: visiblePendingBookings,
                                showLoadMore: pendingLimit < pendingBookings.length || hasMoreBookings,
                                isLoadingSection: isLoadingMorePending,
                              },
                              {
                                key: 'completed' as const,
                                title: 'Reservas completadas',
                                items: visibleCompletedBookings,
                                showLoadMore: completedLimit < completedBookings.length || hasMoreBookings,
                                isLoadingSection: isLoadingMoreCompleted,
                              },
                            ].map(({ key, title, items, showLoadMore, isLoadingSection }) => (
                                <Box key={key}>
                                  <Typography sx={{ color: 'white', fontSize: 20, fontWeight: 900, mb: 2 }}>{title}</Typography>
                                  <StaggerGroup>
                                    <Stack spacing={2}>
                                      {items.map((booking) => (
                                          <StaggerItem key={booking.id}>
                                            <BookingCard
                                                booking={booking}
                                                onCancel={() => setConfirmation({ kind: 'cancel-booking', booking })}
                                                onDelete={() => setConfirmation({ kind: 'delete-booking', booking })}
                                            />
                                          </StaggerItem>
                                      ))}
                                      {items.length === 0 && <Typography sx={{ color: 'grey.400' }}>No hay reservas en esta sección.</Typography>}
                                      {showLoadMore && (
                                          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4, mb: 4 }}>
                                            <Button
                                                variant="contained"
                                                disableElevation
                                                disabled={isLoadingSection}
                                                startIcon={isLoadingSection ? <CircularProgress size={18} color="inherit" /> : undefined}
                                                onClick={() => void loadMoreBookingSection(key)}
                                                sx={{ bgcolor: 'white', color: 'grey.900', fontWeight: 'bold', borderRadius: 3, textTransform: 'none', px: 4, py: 1, '&:hover': { bgcolor: 'grey.200' } }}
                                            >
                                              Más resultados
                                            </Button>
                                          </Box>
                                      )}
                                    </Stack>
                                  </StaggerGroup>
                                </Box>
                            ))}
                          </Stack>
                      )}
                    </motion.div>
                )}
              </AnimatePresence>
            </Box>
        )}

        <Dialog open={editingUser !== null} onClose={() => { setEditingUser(null); setOriginalEditingUser(null); }} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { bgcolor: 'white', borderRadius: 3 } } }}>
          <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, color: 'grey.900', fontWeight: 900 }}>Modificar usuario</DialogTitle>
          <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField label="Nombre" value={editingUser?.name ?? ''} onChange={(event) => setEditingUser((current) => current ? { ...current, name: event.target.value } : current)} fullWidth />
              {editingUser?.role === 'USER' && (
                  <TextField
                      label="Nickname"
                      value={editingUser.nickname ?? ''}
                      onChange={(event) => setEditingUser((current) => current ? { ...current, nickname: event.target.value } : current)}
                      fullWidth
                  />
              )}
              {editingUser?.role === 'COACH' && (
                  <>
                    <TextField
                        label="Precio por sesión"
                        type="number"
                        value={editingUser.sessionPrice ?? ''}
                        onChange={(event) => setEditingUser((current) => {
                          if (!current) return current;
                          const value = event.target.value;
                          return { ...current, sessionPrice: value === '' ? null : Number(value) };
                        })}
                        slotProps={{
                          input: { startAdornment: <InputAdornment position="start">€</InputAdornment> },
                          htmlInput: { min: 0, step: 0.01 },
                        }}
                        fullWidth
                    />
                    <TextField
                        select
                        required
                        label="Nivel de certificación"
                        value={editingUser.skillLevel ?? ''}
                        onChange={(event) => setEditingUser((current) => current
                            ? { ...current, skillLevel: Number(event.target.value) }
                            : current)}
                        fullWidth
                    >
                      {[1, 2, 3].map((level) => (
                          <MenuItem key={level} value={level}>Nivel {level}</MenuItem>
                      ))}
                    </TextField>
                  </>
              )}
              <TextField label="Email" type="email" value={editingUser?.email ?? ''} onChange={(event) => setEditingUser((current) => current ? { ...current, email: event.target.value } : current)} fullWidth />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1, gap: 1.25, flexDirection: { xs: 'column-reverse', sm: 'row' }, '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } } }}>
            <Button onClick={() => { setEditingUser(null); setOriginalEditingUser(null); }} variant="outlined" color="inherit" sx={{ width: { xs: '100%', sm: 'auto' }, borderRadius: 3, borderColor: 'grey.300', color: 'grey.800', textTransform: 'none', fontWeight: 700, px: 2.5, py: 0.9 }}>Volver</Button>
            <Button
                variant="outlined"
                color="error"
                onClick={() => editingUser && setConfirmation({ kind: 'delete-user-image', user: editingUser })}
                sx={{ width: { xs: '100%', sm: 'auto' }, borderRadius: 3, fontWeight: 800, px: 2.5, py: 0.9 }}
            >
              ELIMINAR FOTO
            </Button>
            <Button variant="contained" disabled={!hasChanges || !editingUser?.name.trim() || !editingUser?.email.trim()} onClick={() => editingUser && setConfirmation({ kind: 'save-user', user: editingUser })} sx={{ width: { xs: '100%', sm: 'auto' }, borderRadius: 3, bgcolor: '#e60012', boxShadow: '0 8px 20px rgba(230,0,18,.22)', '&:hover': { bgcolor: '#c4000f' }, fontWeight: 800, textTransform: 'none', px: 2.5, py: 0.9 }}>Guardar</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={confirmation !== null} onClose={() => setConfirmation(null)} fullWidth maxWidth="xs" slotProps={{ paper: { sx: { bgcolor: 'white', borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } } } }}>
          <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, color: 'grey.900', fontWeight: 900 }}>¿Estás seguro?</DialogTitle>
          <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
            <DialogContentText sx={{ color: 'grey.700' }}>
              {confirmation?.kind === 'save-user' && 'Se guardarán los cambios del usuario.'}
              {confirmation?.kind === 'delete-user-image' && 'Se eliminará la foto de perfil del usuario.'}
              {confirmation?.kind === 'cancel-booking' && 'La reserva quedará cancelada.'}
              {(confirmation?.kind === 'delete-user' || confirmation?.kind === 'delete-booking') && 'Esta acción no se puede deshacer.'}
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, pb: 2.5, pt: 1, gap: 1.25, flexDirection: { xs: 'column-reverse', sm: 'row' }, '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } } }}>
            <Button onClick={() => setConfirmation(null)} variant="outlined" color="inherit" sx={{ width: { xs: '100%', sm: 'auto' }, borderRadius: 3, borderColor: 'grey.300', color: 'grey.800', textTransform: 'none', fontWeight: 700, px: 2.5, py: 0.9 }}>Volver</Button>
            <Button variant="contained" onClick={() => void confirmAction()} sx={{ width: { xs: '100%', sm: 'auto' }, borderRadius: 3, bgcolor: '#e60012', boxShadow: '0 8px 20px rgba(230,0,18,.22)', '&:hover': { bgcolor: '#c4000f' }, fontWeight: 800, textTransform: 'none', px: 2.5, py: 0.9 }}>Confirmar</Button>
          </DialogActions>
        </Dialog>

        <CreateCoachDialog
            open={isCreateCoachOpen}
            onClose={() => setIsCreateCoachOpen(false)}
            onCreated={handleCoachCreated}
        />

        <Snackbar open={successMessage !== null} autoHideDuration={4000} onClose={() => setSuccessMessage(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
          <Alert severity="success" variant="filled" onClose={() => setSuccessMessage(null)} sx={{ width: '100%' }}>{successMessage}</Alert>
        </Snackbar>
      </Box>
  );
}

export default AdminDashboardPage;