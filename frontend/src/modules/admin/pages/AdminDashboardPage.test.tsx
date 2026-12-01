import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../../../service/api';
import { authService, type AuthUser, type UserPage } from '../../auth/services/authService';
import { courtService } from '../../courts/services/courtService';
import AdminDashboardPage from './AdminDashboardPage';

vi.mock('../../../service/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../../auth/services/authService', () => ({
  authService: {
    getUsersPage: vi.fn(),
    getUserById: vi.fn(),
    updateUser: vi.fn(),
    deleteUserImage: vi.fn(),
    getErrorMessage: vi.fn(() => 'Administration request failed'),
  },
}));

vi.mock('../../courts/services/courtService', () => ({
  courtService: {
    getCourtById: vi.fn(),
  },
}));

const clientUser: AuthUser = {
  id: 1,
  name: 'Client One',
  nickname: 'client',
  email: 'client@example.com',
  role: 'USER',
  sessionPrice: null,
  skillLevel: 2.0,
};

const coachUser: AuthUser = {
  id: 2,
  name: 'Coach One',
  nickname: 'coach',
  email: 'coach@example.com',
  role: 'ROLE_COACH',
  sessionPrice: 35,
  skillLevel: 2,
};

function createUserPage(
    content: AuthUser[],
    {
      number = 0,
      size = 10,
      totalElements = content.length,
      last = true,
    }: { number?: number; size?: number; totalElements?: number; last?: boolean } = {},
): UserPage {
  return {
    content,
    number,
    size,
    totalElements,
    totalPages: Math.max(1, Math.ceil(totalElements / size)),
    last,
  };
}

function createBookingPage<T>(
    content: T[],
    {
      number = 0,
      size = 10,
      totalElements = content.length,
      last = true,
    }: { number?: number; size?: number; totalElements?: number; last?: boolean } = {},
) {
  return {
    content,
    number,
    size,
    totalElements,
    totalPages: Math.max(1, Math.ceil(totalElements / size)),
    last,
  };
}

function mockDashboardRequests(
    clientsPage: UserPage = createUserPage([clientUser]),
    coachesPage: UserPage = createUserPage([coachUser]),
    bookings: unknown[] = [],
) {
  vi.mocked(authService.getUsersPage).mockImplementation(async (_page, _size, role) => (
      role === 'COACH' ? coachesPage : clientsPage
  ));
  vi.mocked(authService.getUserById).mockImplementation(async (id) => (
      id === coachUser.id ? coachUser : clientUser
  ));
  vi.mocked(api.get).mockResolvedValue({
    data: createBookingPage(bookings),
  });
}

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the administration dashboard and user management tabs', async () => {
    mockDashboardRequests();

    render(<AdminDashboardPage />);

    expect(await screen.findByRole('heading', { name: 'PANEL DE ADMINISTRACIÓN' })).toBeInTheDocument();
    expect(screen.getByText('Client One')).toBeInTheDocument();
    expect(screen.getByText('Cliente')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Clientes (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Entrenadores (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Reservas' })).toBeInTheDocument();

    expect(authService.getUsersPage).toHaveBeenCalledWith(0, 10, 'USER', expect.any(AbortSignal));
    expect(authService.getUsersPage).toHaveBeenCalledWith(0, 10, 'COACH', expect.any(AbortSignal));
    expect(api.get).toHaveBeenCalledWith('/api/v1/bookings', {
      params: { page: 0, size: 10 },
      signal: expect.any(AbortSignal),
    });
  });

  it('renders coaches when the coach management tab is selected', async () => {
    mockDashboardRequests();

    render(<AdminDashboardPage />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Entrenadores (1)' }));

    expect(await screen.findByText('Coach One')).toBeInTheDocument();
    expect(screen.getByText('Entrenador')).toBeInTheDocument();
  });

  it('loads additional pages of clients when clicking Más resultados', async () => {
    const firstPageClients: AuthUser[] = Array.from({ length: 10 }, (_, index) => ({
      id: 10 + index,
      name: `Client ${index + 1}`,
      nickname: `client${index + 1}`,
      email: `client${index + 1}@example.com`,
      role: 'USER',
      sessionPrice: null,
      skillLevel: 1.5,
    }));
    const secondPageClients: AuthUser[] = [
      {
        id: 20,
        name: 'Client 11',
        nickname: 'client11',
        email: 'client11@example.com',
        role: 'USER',
        sessionPrice: null,
        skillLevel: 1.5,
      },
    ];

    vi.mocked(authService.getUsersPage).mockImplementation(async (page = 0, _size = 10, role) => {
      if (role === 'COACH') {
        return createUserPage([coachUser]);
      }
      if (page === 0) {
        return createUserPage(firstPageClients, { number: 0, size: 10, totalElements: 11, last: false });
      }
      return createUserPage(secondPageClients, { number: 1, size: 10, totalElements: 11, last: true });
    });
    vi.mocked(api.get).mockResolvedValue({ data: createBookingPage([]) });

    render(<AdminDashboardPage />);

    expect(await screen.findByRole('tab', { name: 'Clientes (11)' })).toBeInTheDocument();
    expect(screen.getByText('Client 10')).toBeInTheDocument();
    expect(screen.queryByText('Client 11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Más resultados' }));

    expect(await screen.findByText('Client 11')).toBeInTheDocument();
    expect(authService.getUsersPage).toHaveBeenLastCalledWith(1, 10, 'USER');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Más resultados' })).not.toBeInTheDocument();
    });
  });

  it('edits a user only after changing data and confirming the action', async () => {
    mockDashboardRequests();
    vi.mocked(authService.updateUser).mockResolvedValue({
      name: 'Updated Client',
      nickname: 'client',
      email: 'client@example.com',
      sessionPrice: null,
    });

    render(<AdminDashboardPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Modificar' }));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre' }), {
      target: { value: 'Updated Client' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(authService.updateUser).toHaveBeenCalledWith(1, {
      name: 'Updated Client',
      nickname: 'client',
      email: 'client@example.com',
      sessionPrice: null,
    }));
    expect(await screen.findByText('Usuario modificado con éxito.')).toBeInTheDocument();
  });

  it('deletes a user after confirmation', async () => {
    mockDashboardRequests();
    vi.mocked(api.delete).mockResolvedValue({});

    render(<AdminDashboardPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/api/v1/users/1'));
    expect(await screen.findByText('Usuario eliminado con éxito.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText('Client One')).not.toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Clientes (0)' })).toBeInTheDocument();
  });

  it('renders booking management data and supports cancellation', async () => {
    const booking = {
      id: 21,
      bookingDate: '2099-06-15',
      startTime: '10:00:00',
      endTime: '11:00:00',
      bookingPrice: 20,
      type: 'MATCH' as const,
      status: 'PENDING' as const,
      userId: 1,
      courtId: 4,
      coachId: null,
    };
    mockDashboardRequests(
        createUserPage([clientUser]),
        createUserPage([coachUser]),
        [booking],
    );
    vi.mocked(courtService.getCourtById).mockResolvedValue({
      id: 4,
      name: 'Central court',
      courtPrice: 15,
      type: 'INDOOR',
      surface: 'GLASS',
      isAvailable: true,
    });
    vi.mocked(api.patch).mockResolvedValue({});

    render(<AdminDashboardPage />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Reservas' }));

    expect(await screen.findByText('Pista: Central court')).toBeInTheDocument();
    expect(screen.getByText('Usuario: Client One')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/v1/bookings/21'));
    expect(await screen.findByText('Reserva cancelada con éxito.')).toBeInTheDocument();
  });
});