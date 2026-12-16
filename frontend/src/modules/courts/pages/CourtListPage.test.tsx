import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../auth/context/authContext';
import { courtService, type CourtPage } from '../services/courtService';
import CourtListPage from './CourtListPage';

vi.mock('../services/courtService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/courtService')>();
  return {
    ...actual,
    courtService: {
      getCourts: vi.fn(),
      createCourt: vi.fn(),
    },
  };
});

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
          onClick={() => handlers.click?.({ latlng: { lat: 40.4153, lng: -3.6844 } })}
      >
        Seleccionar en mapa
      </button>
  ),
  Marker: () => <div data-testid="picker-marker" />,
}));

const getCourtsMock = vi.mocked(courtService.getCourts);

const successfulResponse: CourtPage = {
  content: [
    { id: 1, name: 'Central court', isAvailable: true },
    { id: 2, name: 'Training court', isAvailable: false },
  ],
  number: 0,
  size: 9,
  totalElements: 2,
  totalPages: 1,
  last: true,
};

const authenticatedUser = {
  id: 7,
  name: 'Test user',
  nickname: 'test-user',
  email: 'user@example.com',
  role: 'USER',
};

const adminUser = {
  ...authenticatedUser,
  role: 'ADMIN',
};

const defaultAuth: AuthContextValue = {
  user: authenticatedUser,
  isAuthenticated: true,
  isLoading: false,
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  clearError: vi.fn(),
};

function renderCourtList(authValue: AuthContextValue = defaultAuth) {
  return render(
      <MemoryRouter>
        <AuthContext.Provider value={authValue}>
          <CourtListPage />
        </AuthContext.Provider>
      </MemoryRouter>,
  );
}

describe('CourtListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the loading skeleton while courts are being fetched', () => {
    getCourtsMock.mockReturnValue(new Promise(() => undefined));

    renderCourtList();

    expect(screen.getByRole('status', { name: 'Cargando pistas' })).toBeInTheDocument();
  });

  it('renders an error message when loading courts fails', async () => {
    getCourtsMock.mockRejectedValue(new Error('Request failed'));

    renderCourtList();

    expect(await screen.findByText('No se han podido cargar las pistas.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('renders court cards with their names and availability states', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);

    renderCourtList();

    expect(await screen.findByRole('heading', { name: 'Central court' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Training court' })).toBeInTheDocument();
    expect(screen.getByText('Disponible')).toBeInTheDocument();
    expect(screen.getByText('No disponible')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Ver disponibilidad' })).toHaveLength(2);
  });

  it('disables details for unavailable courts for regular users', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);

    renderCourtList();

    const detailsButtons = await screen.findAllByRole('link', { name: 'Ver disponibilidad' });

    expect(detailsButtons[1]).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps details enabled for unavailable courts for administrators', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);

    renderCourtList({ ...defaultAuth, user: adminUser });

    const detailsButtons = await screen.findAllByRole('link', { name: 'Ver detalles' });
    const unavailableCourtDetails = detailsButtons[1];

    expect(unavailableCourtDetails).not.toHaveAttribute('aria-disabled', 'true');
    expect(unavailableCourtDetails).toHaveAttribute('href', '/courts/2');
  });

  it('renders empty state when there are no courts', async () => {
    getCourtsMock.mockResolvedValue({ ...successfulResponse, content: [], totalElements: 0 });
    renderCourtList();

    expect(await screen.findByText('No hay pistas disponibles en estos momentos.')).toBeInTheDocument();
  });

  it('renders login button for unauthenticated users', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);
    renderCourtList({ ...defaultAuth, isAuthenticated: false, user: null });

    const loginLinks = await screen.findAllByRole('link', { name: 'Inicia sesión para reservar' });
    expect(loginLinks.length).toBeGreaterThan(0);
  });

  it('allows an administrator to create a new court', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);
    vi.mocked(courtService.createCourt).mockResolvedValue({
      id: 3,
      name: 'Pista Panorámica',
      courtPrice: 20,
      type: 'INDOOR',
      surface: 'GLASS',
      isAvailable: true,
    });
    renderCourtList({ ...defaultAuth, user: adminUser });

    const newButton = await screen.findByRole('button', { name: /Nueva pista/i });
    fireEvent.click(newButton);

    const nameInput = await screen.findByLabelText(/Nombre/i);
    fireEvent.change(nameInput, { target: { value: 'Pista Panorámica' } });

    fireEvent.change(screen.getByLabelText(/Precio por hora/i), { target: { value: '20' } });

    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    const confirmButton = await screen.findByRole('button', { name: /Confirmar/i });
    fireEvent.click(confirmButton);

    expect(courtService.createCourt).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Pista Panorámica',
      courtPrice: 20,
    }));
  });

  it('loads more courts when clicking the pagination button', async () => {
    getCourtsMock.mockResolvedValue({
      ...successfulResponse,
      last: false,
      content: Array(9).fill(successfulResponse.content[0]),
    });
    renderCourtList();

    const loadMoreButton = await screen.findByRole('button', { name: /Más resultados/i });
    fireEvent.click(loadMoreButton);

    expect(getCourtsMock).toHaveBeenCalledWith(1, 9);
  });

  it('renders static mini map only for courts with valid coordinates', async () => {
    getCourtsMock.mockResolvedValue({
      content: [
        { id: 1, name: 'Chamberí', isAvailable: true, latitude: 40.435, longitude: -3.703 },
        { id: 2, name: 'Pista sin ubicación', isAvailable: true, latitude: null, longitude: null },
      ],
      number: 0,
      size: 10,
      totalElements: 2,
      totalPages: 1,
      last: true,
    });

    renderCourtList();

    const maps = await screen.findAllByTestId('court-map');
    expect(maps).toHaveLength(1);
    expect(maps[0]).toHaveTextContent('Chamberí');
    expect(maps[0]).toHaveAttribute('data-lat', '40.435');
    expect(maps[0]).toHaveAttribute('data-lng', '-3.703');
    expect(maps[0]).toHaveAttribute('data-interactive', 'false');
  });

  it('extracts coordinates from a Google Maps link or map click when creating a court', async () => {
    getCourtsMock.mockResolvedValue(successfulResponse);
    vi.mocked(courtService.createCourt).mockResolvedValue({
      id: 3,
      name: 'Pista Retiro',
      courtPrice: 18,
      type: 'INDOOR',
      surface: 'GLASS',
      isAvailable: true,
      latitude: 40.4153,
      longitude: -3.6844,
    });
    renderCourtList({ ...defaultAuth, user: adminUser });

    fireEvent.click(await screen.findByRole('button', { name: /Nueva pista/i }));
    fireEvent.change(await screen.findByLabelText(/Nombre/i), { target: { value: 'Pista Retiro' } });
    fireEvent.change(screen.getByLabelText(/Precio por hora/i), { target: { value: '18' } });

    const mapsLinkInput = screen.getByLabelText(/Enlace de Google Maps/i);
    fireEvent.change(mapsLinkInput, { target: { value: 'https://maps.app.goo.gl/invalido' } });
    expect(screen.getByText(/No se pudieron extraer coordenadas/i)).toBeInTheDocument();

    fireEvent.change(mapsLinkInput, {
      target: { value: 'https://www.google.com/maps/@40.4153,-3.6844,17z' },
    });
    expect(screen.queryByText(/No se pudieron extraer coordenadas/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Limpiar ubicación/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Continuar/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Confirmar/i }));

    expect(courtService.createCourt).toHaveBeenCalledWith({
      name: 'Pista Retiro',
      courtPrice: 18,
      type: 'INDOOR',
      surface: 'GLASS',
      latitude: 40.4153,
      longitude: -3.6844,
    });
  });
});