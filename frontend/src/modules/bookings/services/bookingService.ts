import api from '../../../service/api';
import { coachService, type CoachDTO } from '../../coaches/services/coachService';
import { courtService, type CourtDTO } from '../../courts/services/courtService';
import { racketService } from '../../rackets/services/racketService';
import type { RacketDTO } from '../../rackets/services/racketService';

interface BookingDTO {
  id: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  bookingPrice: number | null;
  type: 'MATCH' | 'TRAINING';
  status: string;
  courtId: number | null;
  coachId: number | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface BookingDTOPage {
  content: BookingDTO[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

interface UserBookingsDTO {
  racketId: number | null;
  racketUsages: number;
  racketHistory: RacketDTO[];
}

export type BookingItemType = 'court' | 'coach' | 'racket';

export interface BookingItem {
  id: string;
  type: BookingItemType;
  title: string;
  date: string | null;
  time: string | null;
  price: number | null;
  image: string;
  status: string;
  remainingUses?: number;
  latitude?: number;
  longitude?: number;
}

export interface UserBookingsPage {
  content: BookingItem[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

function formatTime(value: string): string {
  return value.slice(0, 5);
}

function toRacketHistoryItems(rackets: RacketDTO[]): BookingItem[] {
  return rackets.map((racket, index) => ({
    id: `racket-history-${index}-${racket.id}`,
    type: 'racket',
    title: `${racket.brand} ${racket.name}`,
    date: null,
    time: null,
    price: racket.pricePerDay,
    image: `/api/v1/rackets/${racket.id}/image`,
    status: 'RETURNED',
  }));
}

async function mapBookingDTO(
    booking: BookingDTO,
    getCourt: (courtId: number) => Promise<CourtDTO>,
    getCoach: (coachId: number) => Promise<CoachDTO>,
): Promise<BookingItem> {
  if (booking.type === 'MATCH' && booking.courtId !== null) {
    const court = await getCourt(booking.courtId);
    return {
      id: `booking-${booking.id}`,
      type: 'court',
      title: court.name,
      date: booking.bookingDate,
      time: formatTime(booking.startTime),
      price: booking.bookingPrice ?? court.courtPrice,
      image: '/images/padel-court-overhead.jpg',
      status: booking.status,
      latitude: booking.latitude ?? court.latitude ?? undefined,
      longitude: booking.longitude ?? court.longitude ?? undefined,
    };
  }

  if (booking.type === 'TRAINING' && booking.coachId !== null) {
    const coach = await getCoach(booking.coachId);
    return {
      id: `booking-${booking.id}`,
      type: 'coach',
      title: coach.name,
      date: booking.bookingDate,
      time: formatTime(booking.startTime),
      price: booking.bookingPrice ?? coach.sessionPrice,
      image: coachService.getCoachImageUrl(coach.id),
      status: booking.status,
    };
  }

  throw new Error(`La reserva ${booking.id} no tiene un recurso asociado válido.`);
}

export const bookingService = {
  toRacketHistoryItems,

  async cancelBooking(bookingId: string, type: BookingItemType): Promise<void> {
    const match = /^booking-(\d+)$/.exec(bookingId);
    if (type === 'racket' || !match) {
      throw new Error('Solo se pueden cancelar reservas de pistas o entrenadores.');
    }

    await api.patch(`/api/v1/bookings/${match[1]}`);
  },

  async getUserBookingsPage(
      userId: number,
      options: { page?: number; size?: number; type?: 'MATCH' | 'TRAINING' } = {},
      signal?: AbortSignal,
  ): Promise<UserBookingsPage> {
    const { page = 0, size = 10, type } = options;
    const { data } = await api.get<BookingDTOPage>(`/api/v1/users/${userId}/bookings`, {
      params: {
        page,
        size,
        ...(type ? { type } : {}),
      },
      signal,
    });

    const courtPromises = new Map<number, Promise<CourtDTO>>();
    const coachPromises = new Map<number, Promise<CoachDTO>>();

    const getCourt = (courtId: number) => {
      let promise = courtPromises.get(courtId);
      if (!promise) {
        promise = courtService.getCourtById(courtId, signal);
        courtPromises.set(courtId, promise);
      }
      return promise;
    };

    const getCoach = (coachId: number) => {
      let promise = coachPromises.get(coachId);
      if (!promise) {
        promise = coachService.getCoachById(coachId, signal);
        coachPromises.set(coachId, promise);
      }
      return promise;
    };

    const content = await Promise.all(
        data.content.map((booking) => mapBookingDTO(booking, getCourt, getCoach)),
    );

    return {
      content,
      number: data.number,
      size: data.size,
      totalElements: data.totalElements,
      totalPages: data.totalPages,
      last: data.last,
    };
  },

  async getUserMaterial(signal?: AbortSignal): Promise<BookingItem[]> {
    const { data: user } = await api.get<UserBookingsDTO>('/api/v1/users/me', { signal });
    const currentUserRacketId = user.racketId ?? null;

    const materialItems: BookingItem[] = currentUserRacketId === null
        ? []
        : await racketService.getRacketById(currentUserRacketId, signal).then((racket) => [{
          id: `racket-${racket.id}`,
          type: 'racket',
          title: `${racket.brand} ${racket.name}`,
          date: null,
          time: null,
          price: racket.pricePerDay,
          image: `/api/v1/rackets/${racket.id}/image`,
          status: 'ACTIVE',
          remainingUses: Math.max(0, 3 - user.racketUsages),
        }]);

    return [...materialItems, ...toRacketHistoryItems(user.racketHistory ?? [])];
  },
};