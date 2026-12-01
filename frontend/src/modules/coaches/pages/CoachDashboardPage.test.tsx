import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../../../service/api';
import { AuthContext, type AuthContextValue } from '../../auth/context/authContext';
import { authService } from '../../auth/services/authService';
import CoachDashboardPage from './CoachDashboardPage';

vi.mock('../../../service/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../../auth/services/authService', () => ({
  authService: {
    getErrorMessage: vi.fn((error: unknown) => error instanceof Error ? error.message : 'Request failed'),
  },
}));

const coachAuth: AuthContextValue = {
  user: {
    id: 5,
    name: 'Coach User',
    nickname: 'coach',
    email: 'coach@example.com',
    role: 'COACH',
  },
  isAuthenticated: true,
  isLoading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  clearError: vi.fn(),
};

interface TestCoachBooking {
  booking: {
    id: number;
    bookingDate: string;
    startTime: string;
    endTime: string;
    bookingPrice: number | null;
    status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
    score: string | null;
  };
  client: {
    id: number;
    name: string | null;
    nickname: string | null;
    skillLevel?: number | null;
  };
}

const bookings: TestCoachBooking[] = [
  {
    booking: {
      id: 11,
      bookingDate: '2099-06-15',
      startTime: '09:00:00',
      endTime: '10:00:00',
      bookingPrice: 35,
      status: 'PENDING',
      score: null,
    },
    client: { id: 1, name: 'Alice Smith', nickname: 'alice', skillLevel: 2.5 },
  },
  {
    booking: {
      id: 12,
      bookingDate: '2020-06-15',
      startTime: '12:00:00',
      endTime: '13:00:00',
      bookingPrice: null,
      status: 'COMPLETED',
      score: null,
    },
    client: { id: 2, name: null, nickname: 'bob', skillLevel: 2.0 },
  },
  {
    booking: {
      id: 13,
      bookingDate: '2020-06-10',
      startTime: '10:00:00',
      endTime: '11:00:00',
      bookingPrice: 35,
      status: 'COMPLETED',
      score: '9',
    },
    client: { id: 3, name: 'Carlos Ruiz', nickname: 'carlos', skillLevel: 3.1 },
  },
];

function isPendingBooking(item: TestCoachBooking) {
  const today = new Date();
  const todayValue = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  return item.booking.bookingDate >= todayValue && item.booking.status === 'PENDING';
}

function sortCompletedLikeBackend(items: TestCoachBooking[]) {
  return [...items].sort((a, b) => {
    const aPendingEval = a.booking.status === 'COMPLETED' && (!a.booking.score || a.booking.score.trim() === '');
    const bPendingEval = b.booking.status === 'COMPLETED' && (!b.booking.score || b.booking.score.trim() === '');
    if (aPendingEval !== bPendingEval) return aPendingEval ? -1 : 1;

    const dateComparison = b.booking.bookingDate.localeCompare(a.booking.bookingDate);
    if (dateComparison !== 0) return dateComparison;

    return b.booking.startTime.localeCompare(a.booking.startTime);
  });
}

function mockBookingsResponse(sourceBookings: TestCoachBooking[]) {
  vi.mocked(api.get).mockImplementation(async (_url, config) => {
    const params = (config as { params?: { section?: string; page?: number; size?: number } } | undefined)?.params;
    const section = params?.section;
    const page = params?.page ?? 0;
    const size = params?.size ?? 10;

    let filtered = sourceBookings;
    if (section === 'pending') {
      filtered = sourceBookings.filter(isPendingBooking);
    } else if (section === 'completed') {
      filtered = sortCompletedLikeBackend(sourceBookings.filter((item) => !isPendingBooking(item)));
    }

    const start = page * size;
    const content = filtered.slice(start, start + size);
    const totalElements = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));
    const last = start + content.length >= totalElements;

    return {
      data: {
        content,
        number: page,
        size,
        totalElements,
        totalPages,
        last,
      },
    };
  });
}

function renderDashboard(authValue: AuthContextValue = coachAuth) {
  return render(
      <AuthContext.Provider value={authValue}>
        <CoachDashboardPage />
      </AuthContext.Provider>,
  );
}

describe('CoachDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a loading indicator while bookings are being fetched', () => {
    vi.mocked(api.get).mockReturnValue(new Promise(() => undefined));

    renderDashboard();

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'PANEL DE ENTRENADOR' })).toBeInTheDocument();
  });

  it('renders pending, completed, and evaluated booking sections with client details', async () => {
    mockBookingsResponse(bookings);

    renderDashboard();

    expect(await screen.findByText('Alice Smith')).toBeInTheDocument();
    expect(screen.getByText('- Nivel 2.50')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText('- Nivel 2.00')).toBeInTheDocument();
    expect(screen.getByText('Carlos Ruiz')).toBeInTheDocument();
    expect(screen.getByText('- Nivel 3.10')).toBeInTheDocument();
    expect(screen.getByText('Reservas pendientes')).toBeInTheDocument();
    expect(screen.getByText('Reservas terminadas')).toBeInTheDocument();
    expect(screen.getAllByText('35.00 €')).toHaveLength(2);
    expect(screen.getByText('0.00 €')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.getAllByText('Completada')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'CALIFICAR ALUMNO' })).toBeInTheDocument();
    expect(screen.getByText('CALIFICADO (9/10)')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/api/v1/bookings/coach', {
      params: { section: 'pending', page: 0, size: 10 },
      signal: expect.any(AbortSignal),
    });
    expect(api.get).toHaveBeenCalledWith('/api/v1/bookings/coach', {
      params: { section: 'completed', page: 0, size: 10 },
      signal: expect.any(AbortSignal),
    });
  });

  it('loads additional pages for a section when clicking Más resultados', async () => {
    const paginatedBookings: TestCoachBooking[] = Array.from({ length: 12 }, (_, index) => ({
      booking: {
        id: 100 + index,
        bookingDate: '2099-06-15',
        startTime: '09:00:00',
        endTime: '10:00:00',
        bookingPrice: 35,
        status: 'PENDING',
        score: null,
      },
      client: {
        id: 200 + index,
        name: `Alumno ${index + 1}`,
        nickname: `alumno${index + 1}`,
        skillLevel: 2.0,
      },
    }));

    mockBookingsResponse(paginatedBookings);

    renderDashboard();

    expect(await screen.findByText('Alumno 1')).toBeInTheDocument();
    expect(screen.getByText('Alumno 10')).toBeInTheDocument();
    expect(screen.queryByText('Alumno 11')).not.toBeInTheDocument();

    const loadMoreButton = screen.getByRole('button', { name: 'Más resultados' });
    fireEvent.click(loadMoreButton);

    expect(await screen.findByText('Alumno 11')).toBeInTheDocument();
    expect(screen.getByText('Alumno 12')).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith('/api/v1/bookings/coach', {
      params: { section: 'pending', page: 1, size: 10 },
      signal: undefined,
    });
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Más resultados' })).not.toBeInTheDocument();
    });
  });

  it('confirms a pending booking cancellation and marks it as cancelled', async () => {
    mockBookingsResponse(bookings);
    vi.mocked(api.patch).mockResolvedValue({});

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('¿Estás seguro de cancelar esta sesión?');

    fireEvent.click(await screen.findByRole('button', { name: 'Sí, cancelar' }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/v1/bookings/11'));
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('closes the cancellation dialog without calling the API', async () => {
    mockBookingsResponse(bookings);

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Volver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('evaluates a completed training session and updates the UI with score and new skill level', async () => {
    mockBookingsResponse(bookings);
    vi.mocked(api.patch).mockResolvedValue({
      data: {
        booking: {
          id: 12,
          bookingDate: '2020-06-15',
          startTime: '12:00:00',
          endTime: '13:00:00',
          bookingPrice: null,
          type: 'TRAINING',
          status: 'COMPLETED',
          score: '8',
          userId: 2,
          courtId: null,
          coachId: 5,
        },
        client: {
          id: 2,
          name: null,
          nickname: 'bob',
          skillLevel: 2.15,
        },
      },
    });

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'CALIFICAR ALUMNO' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Calificar a bob');
    expect(dialog).toHaveTextContent('Selecciona una puntuación del 0 al 10');

    const confirmButton = screen.getByRole('button', { name: 'Confirmar calificación' });
    expect(confirmButton).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect(dialog).toHaveTextContent('Nivel por encima del actual');
    expect(confirmButton).toBeEnabled();

    fireEvent.click(confirmButton);

    await waitFor(() =>
        expect(api.patch).toHaveBeenCalledWith('/api/v1/bookings/12/evaluation', null, {
          params: { score: 8 },
        }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('CALIFICADO (8/10)')).toBeInTheDocument();
    expect(screen.getByText('bob')).toBeInTheDocument();
    expect(screen.getByText('- Nivel 2.15')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CALIFICAR ALUMNO' })).not.toBeInTheDocument();
  });

  it('closes the evaluation dialog without calling the API when clicking Cancelar', async () => {
    mockBookingsResponse(bookings);

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'CALIFICAR ALUMNO' }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Nivel adecuado');

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancelar' });
    fireEvent.click(cancelButtons[cancelButtons.length - 1]);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('shows the API error when evaluation fails', async () => {
    const error = new Error('Unable to evaluate training');
    mockBookingsResponse(bookings);
    vi.mocked(api.patch).mockRejectedValue(error);

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'CALIFICAR ALUMNO' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Nivel por debajo del actual');

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar calificación' }));

    expect(await screen.findByText('Unable to evaluate training')).toBeInTheDocument();
    expect(authService.getErrorMessage).toHaveBeenCalledWith(error);
  });

  it('shows the API error when loading bookings fails', async () => {
    const error = new Error('Unable to load bookings');
    vi.mocked(api.get).mockRejectedValue(error);

    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load bookings');
    expect(authService.getErrorMessage).toHaveBeenCalledWith(error);
  });

  it('shows the API error when cancellation fails', async () => {
    const error = new Error('Unable to cancel booking');
    mockBookingsResponse(bookings);
    vi.mocked(api.patch).mockRejectedValue(error);

    renderDashboard();

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sí, cancelar' }));

    expect(await screen.findByText('Unable to cancel booking')).toBeInTheDocument();
    expect(authService.getErrorMessage).toHaveBeenCalledWith(error);
  });

  it('orders unevaluated bookings first by recency and propagates updated skill level across all bookings of the same student', async () => {
    const unorderedBookings: TestCoachBooking[] = [
      {
        booking: {
          id: 21,
          bookingDate: '2026-11-20',
          startTime: '10:00:00',
          endTime: '11:00:00',
          bookingPrice: 35,
          status: 'COMPLETED',
          score: '7',
        },
        client: { id: 2, name: null, nickname: 'bob', skillLevel: 2.0 },
      },
      {
        booking: {
          id: 22,
          bookingDate: '2026-11-18',
          startTime: '10:00:00',
          endTime: '11:00:00',
          bookingPrice: 35,
          status: 'COMPLETED',
          score: null,
        },
        client: { id: 2, name: null, nickname: 'bob', skillLevel: 2.0 },
      },
      {
        booking: {
          id: 23,
          bookingDate: '2026-11-19',
          startTime: '10:00:00',
          endTime: '11:00:00',
          bookingPrice: 35,
          status: 'COMPLETED',
          score: null,
        },
        client: { id: 3, name: 'Carlos Ruiz', nickname: 'carlos', skillLevel: 3.1 },
      },
    ];

    mockBookingsResponse(unorderedBookings);
    vi.mocked(api.patch).mockResolvedValue({
      data: {
        booking: {
          id: 22,
          bookingDate: '2026-11-18',
          startTime: '10:00:00',
          endTime: '11:00:00',
          bookingPrice: 35,
          type: 'TRAINING',
          status: 'COMPLETED',
          score: '8',
          userId: 2,
          courtId: null,
          coachId: 5,
        },
        client: {
          id: 2,
          name: null,
          nickname: 'bob',
          skillLevel: 2.15,
        },
      },
    });

    renderDashboard();

    await screen.findByText('Carlos Ruiz');

    const initialCards = screen.getAllByText(/^(Carlos Ruiz|bob)/).map((el) => el.textContent);
    expect(initialCards).toEqual([
      'Carlos Ruiz - Nivel 3.10',
      'bob - Nivel 2.00',
      'bob - Nivel 2.00',
    ]);

    const evaluateButtons = screen.getAllByRole('button', { name: 'CALIFICAR ALUMNO' });
    fireEvent.click(evaluateButtons[1]);
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar calificación' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(screen.queryByText('- Nivel 2.00')).not.toBeInTheDocument();
    const updatedCards = screen.getAllByText(/^(Carlos Ruiz|bob)/).map((el) => el.textContent);
    expect(updatedCards).toEqual([
      'Carlos Ruiz - Nivel 3.10',
      'bob - Nivel 2.15',
      'bob - Nivel 2.15',
    ]);
  });
});