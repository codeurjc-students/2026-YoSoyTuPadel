import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../../service/api';
import { AuthContext, type AuthContextValue } from '../auth/context/authContext';
import { authService, type AuthUser, type UserPage } from '../auth/services/authService';
import { coachService } from '../coaches/services/coachService';
import AdminDashboardPage from './pages/AdminDashboardPage';
import UserProfilePage from '../users/pages/UserProfilePage';
import toast from 'react-hot-toast';

vi.mock('../../service/api', () => ({
  default: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('../auth/services/authService', () => ({
  authService: {
    getCurrentUser: vi.fn(),
    getUsersPage: vi.fn(),
    getUserById: vi.fn(),
    updateUser: vi.fn(),
    deleteUserImage: vi.fn(),
    storeUser: vi.fn(),
    getErrorMessage: vi.fn(() => 'Los datos no son válidos'),
  },
}));
vi.mock('../courts/services/courtService', () => ({
  courtService: { getCourtById: vi.fn() },
}));
vi.mock('../coaches/services/coachService', () => ({
  coachService: {
    createCoach: vi.fn(),
    getCoachById: vi.fn(),
    getCoachImageUrl: vi.fn(),
  },
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const user: AuthUser = { id: 7, name: 'Ana López', nickname: 'anita', email: 'ana@example.com', role: 'USER' };
const admin: AuthUser = { ...user, role: 'ADMIN' };
const coach: AuthUser = { ...user, id: 8, name: 'Coach One', role: 'COACH', sessionPrice: 35, skillLevel: 2 };

const auth = (currentUser = user): AuthContextValue => ({
  user: currentUser,
  isAuthenticated: true,
  isLoading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  clearError: vi.fn(),
  updateUser: vi.fn(),
});

function createUserPage(content: AuthUser[]): UserPage {
  return {
    content,
    number: 0,
    size: 10,
    totalElements: content.length,
    totalPages: 1,
    last: true,
  };
}

function mockDashboardRequests() {
  vi.mocked(authService.getUsersPage).mockImplementation(async (_page, _size, role) => (
      role === 'COACH' ? createUserPage([coach]) : createUserPage([user])
  ));
  vi.mocked(api.get).mockResolvedValue({
    data: {
      content: [],
      number: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      last: true,
    },
  });
}

describe('Profile integration and administration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getCurrentUser).mockResolvedValue(user);
    vi.mocked(api.get).mockResolvedValue({ data: [] });
  });

  test('updates the authenticated profile and reflects the result', async () => {
    vi.mocked(authService.updateUser).mockResolvedValue({
      name: 'Ana Actualizada',
      nickname: 'anita',
      email: 'ana@example.com',
    });
    const value = auth();
    render(
        <MemoryRouter>
          <AuthContext.Provider value={value}><UserProfilePage /></AuthContext.Provider>
        </MemoryRouter>,
    );

    const editBtn = await screen.findByRole('button', { name: 'Editar' });
    fireEvent.click(editBtn);
    const nameInput = await screen.findByRole('textbox', { name: 'Name' });
    fireEvent.change(nameInput, { target: { value: 'Ana Actualizada' } });
    fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));

    const confirmBtn = await screen.findByRole('button', { name: 'CONFIRMAR' });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(authService.updateUser).toHaveBeenCalledWith(7, expect.objectContaining({
      name: 'Ana Actualizada',
    })));
    expect(await screen.findByText('Perfil actualizado con éxito')).toBeInTheDocument();
  });

  test('displays an error when the update fails due to invalid data', async () => {
    vi.mocked(authService.updateUser).mockRejectedValue(new Error('invalid'));
    render(
        <MemoryRouter>
          <AuthContext.Provider value={auth()}><UserProfilePage /></AuthContext.Provider>
        </MemoryRouter>,
    );

    const editBtn = await screen.findByRole('button', { name: 'Editar' });
    fireEvent.click(editBtn);
    const nameInput = await screen.findByRole('textbox', { name: 'Name' });

    fireEvent.change(nameInput, { target: { value: 'Ana Act' } });
    fireEvent.click(screen.getByRole('button', { name: 'GUARDAR' }));
    const confirmBtn = await screen.findByRole('button', { name: 'CONFIRMAR' });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Los datos no son válidos'));
  });

  test('manages users and reservations from their respective tabs', async () => {
    mockDashboardRequests();
    render(
        <MemoryRouter>
          <AuthContext.Provider value={auth(admin)}><AdminDashboardPage /></AuthContext.Provider>
        </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'PANEL DE ADMINISTRACIÓN' })).toBeInTheDocument();
    expect(await screen.findByText('Ana López')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Reservas' }));
    expect(await screen.findByRole('tab', { name: 'Reservas' })).toHaveAttribute('aria-selected', 'true');
    expect(api.get).toHaveBeenCalledWith('/api/v1/bookings', {
      params: { page: 0, size: 10 },
      signal: expect.any(AbortSignal),
    });
  });

  test('disables the save button when client-side validation fails', async () => {
    render(
        <MemoryRouter>
          <AuthContext.Provider value={auth()}><UserProfilePage /></AuthContext.Provider>
        </MemoryRouter>,
    );

    const editBtn = await screen.findByRole('button', { name: 'Editar' });
    fireEvent.click(editBtn);

    const nameInput = await screen.findByRole('textbox', { name: 'Name' });

    // Provide invalid data (less than 4 characters)
    fireEvent.change(nameInput, { target: { value: 'A' } });

    // Check if the save button is successfully disabled
    const guardarBtn = screen.getByRole('button', { name: 'GUARDAR' });
    expect(guardarBtn).toBeDisabled();
  });

  test('creates a coach from the administration panel', async () => {
    mockDashboardRequests();
    vi.mocked(coachService.createCoach).mockResolvedValue({
      id: 9,
      name: 'Coach Nuevo',
      nickname: null,
      email: 'coachnew@example.com',
      role: 'COACH',
      sessionPrice: 45,
      skillLevel: 2,
    });

    render(
        <MemoryRouter>
          <AuthContext.Provider value={auth(admin)}><AdminDashboardPage /></AuthContext.Provider>
        </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('tab', { name: 'Entrenadores (1)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'AÑADIR ENTRENADOR' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre' }), { target: { value: 'Coach Nuevo' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'coachnew@example.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Precio por sesión' }), { target: { value: '45' } });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Nivel de certificación' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Nivel 2' }));
    const saveButton = screen.getByRole('button', { name: 'GUARDAR' });
    expect(saveButton).toBeEnabled();
    fireEvent.click(saveButton);

    await waitFor(() => expect(coachService.createCoach).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Coach Nuevo', email: 'coachnew@example.com', sessionPrice: 45, skillLevel: 2 }),
        null,
    ));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Coach Nuevo')).toBeInTheDocument();
  });
});