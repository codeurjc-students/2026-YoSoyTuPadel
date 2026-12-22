import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import api from '../../../service/api';
import { AuthContext, type AuthContextValue } from '../../auth/context/authContext';
import Layout from '../../core/components/Layout';
import CourtDetailPage from './CourtDetailPage';

vi.mock('../../../service/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../components/CourtMiniMap', () => ({
  courtMarkerIcon: {},
  default: ({
              latitude,
              longitude,
              name,
              interactive = true,
            }: {
    latitude: number;
    longitude: number;
    name: string;
    interactive?: boolean;
  }) => (
      <div
          data-testid="court-map"
          data-lat={latitude}
          data-lng={longitude}
          data-interactive={String(interactive)}
      >
        {name}
      </div>
  ),
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="picker-map">{children}</div>
  ),
  TileLayer: () => null,
  useMap: () => ({
    getZoom: () => 15,
    flyTo: vi.fn(),
  }),
  useMapEvents: (handlers: {
    click?: (event: { latlng: { lat: number; lng: number } }) => void;
  }) => (
      <button
          type="button"
          data-testid="simulate-map-click"
          onClick={() => handlers.click?.({ latlng: { lat: 40.3358, lng: -3.8767 } })}
      >
        Seleccionar en mapa
      </button>
  ),
  Marker: () => <div data-testid="picker-marker" />,
}));

const signedInAuth: AuthContextValue = {
  user: { id: 9, name: 'Test', nickname: null, email: 'test@example.com', role: 'USER' },
  isAuthenticated: true,
  isLoading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  clearError: vi.fn(),
};

function renderCourtDetail(auth: AuthContextValue = signedInAuth) {
  return render(
      <MemoryRouter initialEntries={['/courts/4']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/courts/:id" element={<CourtDetailPage />} />
              <Route path="/courts" element={<h1>Catálogo de Pistas</h1>} />
              <Route path="/login" element={<h1>Inicia sesión</h1>} />
              <Route path="/bookings" element={<h1>Mis reservas</h1>} />
            </Route>
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
  );
}

async function selectTomorrow() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateValue = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, '0'),
    String(tomorrow.getDate()).padStart(2, '0'),
  ].join('-');
  const dateLabel = new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(tomorrow);

  fireEvent.click(await screen.findByRole('button', { name: dateLabel }));
  await waitFor(() => {
    const availableSlot = screen.getAllByRole('button', { name: /09:00/i })
        .find((button) => !button.hasAttribute('disabled'));
    expect(availableSlot).toBeDefined();
  });
  return dateValue;
}

describe('CourtDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve({
      data: url.includes('/availability') ? [] : {
        id: 4,
        name: 'Pista central',
        courtPrice: 8,
        type: 'INDOOR',
        surface: 'GLASS',
        isAvailable: true,
      },
    }));
  });

  test('redirects unauthenticated visitors to login', async () => {
    renderCourtDetail({ ...signedInAuth, user: null, isAuthenticated: false });

    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
  });

  test('confirms a booking and shows a success summary before returning to courts', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 12 } });
    renderCourtDetail();

    expect(await screen.findByRole('heading', { level: 1, name: 'Pista central' })).toBeInTheDocument();
    const dateValue = await selectTomorrow();
    const timeSlots = await screen.findAllByRole('button', { name: /09:00/i });
    fireEvent.click(timeSlots[0]);
    const reserveBtn = await screen.findByRole('button', { name: /Finalizar reserva/i });
    fireEvent.click(reserveBtn);
    const confirmBtn = await screen.findByRole('button', { name: /Confirmar/i });
    fireEvent.click(confirmBtn);

    const successDialog = await screen.findByRole('dialog', { name: /Reserva confirmada/i });

    const [year, month, day] = dateValue.split('-').map(Number);
    const formattedDate = new Intl.DateTimeFormat('es-ES').format(new Date(year, month - 1, day));
    expect(within(successDialog).getByText(new RegExp(formattedDate, 'i'))).toBeInTheDocument();
    expect(within(successDialog).getByText('€8/h')).toBeInTheDocument();

    expect(api.post).toHaveBeenCalledWith('/api/v1/bookings', {
      userId: 9,
      courtId: 4,
      bookingDate: dateValue,
      startTime: '09:00:00',
      endTime: '10:00:00',
      bookingPrice: null,
      type: 'MATCH',
      status: 'PENDING',
    });
    const returnBtn = await within(successDialog).findByRole('button', { name: /Volver a pistas/i });
    fireEvent.click(returnBtn);

    expect(await screen.findByRole('heading', { name: /Catálogo de Pistas/i })).toBeInTheDocument();
  }, 10000);

  test('shows a single Spanish error and disables the slot if the server reports it reserved', async () => {
    vi.mocked(api.post).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { detail: 'The selected time slot is already reserved.' } },
    });
    renderCourtDetail();

    expect(await screen.findByRole('heading', { level: 1, name: 'Pista central' })).toBeInTheDocument();
    await selectTomorrow();
    const availableSlot = (await screen.findAllByRole('button', { name: /09:00/i }))
        .find((button) => !button.hasAttribute('disabled'));
    expect(availableSlot).toBeDefined();
    fireEvent.click(availableSlot!);
    fireEvent.click(await screen.findByRole('button', { name: 'Finalizar reserva · 09:00' }));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Confirmar' }));

    expect(await screen.findByText('Esta hora ya está reservada. Elige otra franja horaria.')).toBeInTheDocument();
    expect(screen.getAllByText('Esta hora ya está reservada. Elige otra franja horaria.')).toHaveLength(1);
    const timeButtons = await screen.findAllByRole('button', { name: /09:00/i, hidden: true });
    expect(timeButtons[0]).toBeDisabled();
  }, 10000);

  test('marks time slots already returned by the availability API as unavailable', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve({
      data: url.includes('/availability') ? ['11:00'] : {
        id: 4,
        name: 'Pista central',
        courtPrice: 8,
        type: 'INDOOR',
        surface: 'GLASS',
        isAvailable: true,
      },
    }));
    renderCourtDetail();

    await selectTomorrow();
    expect(await screen.findByRole('button', { name: '11:00, reservada' })).toBeDisabled();
  });

  test('disables time slots that have already passed today', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 2, 12, 30));
    const { unmount } = renderCourtDetail();

    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      for (const time of ['09:00', '10:00', '11:00', '12:00']) {
        expect(screen.getByRole('button', { name: `${time}, no disponible` })).toBeDisabled();
      }
      expect(screen.getByRole('button', { name: '13:00' })).toBeEnabled();
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  test('scrolls the date selector toward later days', async () => {
    renderCourtDetail();

    await screen.findByRole('heading', { level: 1, name: 'Pista central' });
    const nextDaysButton = screen.getByRole('button', { name: 'Días siguientes' });
    const dayScroller = nextDaysButton.parentElement?.children[1] as HTMLDivElement;

    fireEvent.click(nextDaysButton);

    expect(dayScroller.scrollLeft).toBe(220);
  });

  test('renders interactive map and Google Maps directions link when court has coordinates', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      if (url.includes('/availability')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({
        data: {
          id: 1,
          name: 'Retiro',
          courtPrice: 8,
          type: 'OUTDOOR',
          surface: 'GLASS',
          isAvailable: true,
          latitude: 40.4153,
          longitude: -3.6844,
        },
      });
    });

    renderCourtDetail();

    const map = await screen.findByTestId('court-map');
    expect(map).toHaveAttribute('data-lat', '40.4153');
    expect(map).toHaveAttribute('data-lng', '-3.6844');
    expect(map).toHaveAttribute('data-interactive', 'true');

    const directionsLink = screen.getByRole('link', { name: /cómo llegar/i });
    expect(directionsLink).toHaveAttribute(
        'href',
        'https://www.google.com/maps/dir/?api=1&destination=40.4153,-3.6844',
    );
    expect(directionsLink).toHaveAttribute('target', '_blank');
    expect(directionsLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('shows fallback alert instead of map when court has no coordinates', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes('/availability')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({
        data: {
          id: 2,
          name: 'Pista sin mapa',
          courtPrice: 10,
          type: 'INDOOR',
          surface: 'WALL',
          isAvailable: true,
          latitude: null,
          longitude: null,
        },
      });
    });

    renderCourtDetail();

    expect(await screen.findByText('Esta pista no tiene una ubicación disponible.')).toBeInTheDocument();
    expect(screen.queryByTestId('court-map')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /cómo llegar/i })).not.toBeInTheDocument();
  });

  test('allows an admin to edit court location via Google Maps link or map click', async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: {
        id: 4,
        name: 'Pista central',
        courtPrice: 8,
        type: 'INDOOR',
        surface: 'GLASS',
        isAvailable: true,
        latitude: 40.3358,
        longitude: -3.8767,
      },
    });

    renderCourtDetail({
      ...signedInAuth,
      user: { ...signedInAuth.user!, role: 'ADMIN' },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));

    const mapsLinkInput = await screen.findByLabelText(/Enlace de Google Maps/i);
    const saveButton = screen.getByRole('button', { name: 'Guardar cambios' });

    expect(saveButton).toBeDisabled();

    fireEvent.change(mapsLinkInput, { target: { value: 'https://maps.app.goo.gl/invalido' } });
    expect(screen.getByText(/No se pudieron extraer coordenadas/i)).toBeInTheDocument();
    expect(saveButton).toBeDisabled();

    fireEvent.change(mapsLinkInput, {
      target: { value: 'https://www.google.com/maps/@40.3358,-3.8767,17z' },
    });
    expect(screen.queryByText(/No se pudieron extraer coordenadas/i)).not.toBeInTheDocument();
    expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/api/v1/courts/4', expect.objectContaining({
        latitude: 40.3358,
        longitude: -3.8767,
      }));
    });
  });
});