import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CourtLocationPicker from './CourtLocationPicker';

const flyToMock = vi.fn();
let latestMapClickHandler:
    | ((event: { latlng: { lat: number; lng: number } }) => void)
    | undefined;

vi.mock('./CourtMiniMap', () => ({
    courtMarkerIcon: {},
}));

vi.mock('react-leaflet', () => ({
    MapContainer: ({
                       children,
                       center,
                   }: {
        children: ReactNode;
        center: [number, number];
    }) => (
        <div data-testid="picker-map" data-center={center.join(',')}>
            <button
                type="button"
                data-testid="simulate-map-click"
                onClick={() =>
                    latestMapClickHandler?.({ latlng: { lat: 40.421122, lng: -3.681234 } })
                }
            >
                Seleccionar en mapa
            </button>
            {children}
        </div>
    ),
    TileLayer: () => null,
    useMap: () => ({
        getZoom: () => 15,
        flyTo: flyToMock,
    }),
    useMapEvents: (handlers: {
        click?: (event: { latlng: { lat: number; lng: number } }) => void;
    }) => {
        latestMapClickHandler = handlers.click;
        return null;
    },
    Marker: ({
                 position,
                 eventHandlers,
             }: {
        position: [number, number];
        eventHandlers?: {
            dragend?: (event: { target: { getLatLng: () => { lat: number; lng: number } } }) => void;
        };
    }) => (
        <button
            type="button"
            data-testid="picker-marker"
            data-position={position.join(',')}
            onClick={() =>
                eventHandlers?.dragend?.({
                    target: { getLatLng: () => ({ lat: 40.431111, lng: -3.692222 }) },
                })
            }
        >
            Marcador
        </button>
    ),
}));

describe('CourtLocationPicker', () => {
    beforeEach(() => {
        flyToMock.mockClear();
        latestMapClickHandler = undefined;
    });

    it('parses a valid Google Maps link and calls onChange with formatted coordinates', () => {
        const onChange = vi.fn();
        render(<CourtLocationPicker latitudeInput="" longitudeInput="" onChange={onChange} />);

        const linkInput = screen.getByLabelText(/Enlace de Google Maps/i);
        fireEvent.change(linkInput, {
            target: { value: 'https://www.google.com/maps/@40.3358,-3.8732,17z' },
        });

        expect(onChange).toHaveBeenCalledWith('40.335800', '-3.873200');
        expect(
            screen.queryByText(/No se pudieron extraer coordenadas/i),
        ).not.toBeInTheDocument();
    });

    it('shows a validation message when an invalid or shortened link is pasted', () => {
        const onChange = vi.fn();
        render(<CourtLocationPicker latitudeInput="" longitudeInput="" onChange={onChange} />);

        fireEvent.change(screen.getByLabelText(/Enlace de Google Maps/i), {
            target: { value: 'https://maps.app.goo.gl/shortLink' },
        });

        expect(onChange).not.toHaveBeenCalled();
        expect(
            screen.getByText(/No se pudieron extraer coordenadas/i),
        ).toBeInTheDocument();
    });

    it('selects coordinates when clicking on the map and dragging the marker', () => {
        const onChange = vi.fn();
        const { rerender } = render(
            <CourtLocationPicker latitudeInput="" longitudeInput="" onChange={onChange} />,
        );

        expect(screen.queryByTestId('picker-marker')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('simulate-map-click'));
        expect(onChange).toHaveBeenCalledWith('40.421122', '-3.681234');

        rerender(
            <CourtLocationPicker
                latitudeInput="40.421122"
                longitudeInput="-3.681234"
                onChange={onChange}
            />,
        );

        const marker = screen.getByTestId('picker-marker');
        expect(marker).toHaveAttribute('data-position', '40.421122,-3.681234');
        expect(flyToMock).toHaveBeenCalledWith([40.421122, -3.681234], 16);

        fireEvent.click(marker);
        expect(onChange).toHaveBeenLastCalledWith('40.431111', '-3.692222');
    });

    it('clears the location and Google Maps link when clicking "Limpiar ubicación"', () => {
        const onChange = vi.fn();
        render(
            <CourtLocationPicker
                latitudeInput="40.3358"
                longitudeInput="-3.8732"
                onChange={onChange}
            />,
        );

        const linkInput = screen.getByLabelText(/Enlace de Google Maps/i);
        fireEvent.change(linkInput, {
            target: { value: 'https://www.google.com/maps/@40.3358,-3.8732,17z' },
        });

        fireEvent.click(screen.getByRole('button', { name: /Limpiar ubicación/i }));

        expect(onChange).toHaveBeenLastCalledWith('', '');
        expect(linkInput).toHaveValue('');
    });
});