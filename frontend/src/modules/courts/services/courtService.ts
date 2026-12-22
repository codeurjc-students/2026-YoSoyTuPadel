import api from '../../../service/api';

export interface PreCourtDTO {
  id: number;
  name: string;
  isAvailable: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CourtDTO {
  id: number;
  name: string;
  courtPrice: number;
  type: string;
  surface: string;
  isAvailable: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CourtPage {
  content: PreCourtDTO[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface BookingDTO {
  id: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  bookingPrice: number;
  userId: number;
  courtId: number;
}

export interface ParsedCoordinates {
  latitude: number | null;
  longitude: number | null;
  isValid: boolean;
  error: string | null;
}

export interface ExtractedCoordinates {
  latitude: string;
  longitude: string;
}

export function parseGoogleMapsUrl(input: string): ExtractedCoordinates | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ];

  for (const pattern of patterns) {
    const match = decoded.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          lat >= -90 &&
          lat <= 90 &&
          lng >= -180 &&
          lng <= 180
      ) {
        return {
          latitude: lat.toFixed(6),
          longitude: lng.toFixed(6),
        };
      }
    }
  }

  return null;
}

export function parseCoordinates(latInput: string, lngInput: string): ParsedCoordinates {
  const latTrimmed = latInput.trim();
  const lngTrimmed = lngInput.trim();

  if (latTrimmed === '' && lngTrimmed === '') {
    return { latitude: null, longitude: null, isValid: true, error: null };
  }

  if (latTrimmed === '' || lngTrimmed === '') {
    return {
      latitude: null,
      longitude: null,
      isValid: false,
      error: 'Introduce tanto la latitud como la longitud, o deja ambas vacías.',
    };
  }

  const latitude = Number(latTrimmed);
  const longitude = Number(lngTrimmed);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return {
      latitude: null,
      longitude: null,
      isValid: false,
      error: 'La latitud debe estar entre -90 y 90.',
    };
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return {
      latitude: null,
      longitude: null,
      isValid: false,
      error: 'La longitud debe estar entre -180 y 180.',
    };
  }

  return { latitude, longitude, isValid: true, error: null };
}

export const courtService = {
  async createCourt(details: Omit<CourtDTO, 'id' | 'isAvailable'>): Promise<CourtDTO> {
    const { data } = await api.post<CourtDTO>('/api/v1/courts', {
      ...details,
      isAvailable: true,
    });
    return data;
  },
  async getCourts(page = 0, size = 9, signal?: AbortSignal): Promise<CourtPage> {
    const { data } = await api.get<CourtPage>('/api/v1/courts', {
      params: { page, size },
      signal,
    });
    return data;
  },

  async getCourtById(id: number, signal?: AbortSignal): Promise<CourtDTO> {
    const { data } = await api.get<CourtDTO>(`/api/v1/courts/${id}`, { signal });
    return data;
  },

  async getReservedCourtSlots(courtId: number, date: string, signal?: AbortSignal): Promise<string[]> {
    const { data } = await api.get<string[]>(`/api/v1/bookings/courts/${courtId}/availability`, {
      params: { date },
      signal,
    });
    return data;
  },

  async bookCourt(
    courtId: number,
    userId: number,
    date: string,
    time: string,
  ): Promise<BookingDTO> {
    const [hour, minute] = time.split(':').map(Number);
    const booking = {
      userId,
      courtId,
      bookingDate: date,
      startTime: `${time}:00`,
      endTime: `${String(hour + 1).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`,
      bookingPrice: null,
      type: 'MATCH',
      status: 'PENDING',
    };
    const { data } = await api.post<BookingDTO>('/api/v1/bookings', booking);
    return data;
  },

  async updateCourt(court: CourtDTO): Promise<CourtDTO> {
    const { data } = await api.put<CourtDTO>(`/api/v1/courts/${court.id}`, court);
    return data;
  },

  async deleteCourt(id: number): Promise<void> {
    await api.delete(`/api/v1/courts/${id}`);
  },
};
