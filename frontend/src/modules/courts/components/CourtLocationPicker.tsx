import { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type L from 'leaflet';
import type { LatLngExpression } from 'leaflet';
import { parseCoordinates, parseGoogleMapsUrl } from '../services/courtService';
import { courtMarkerIcon } from './CourtMiniMap';

import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER: LatLngExpression = [40.3358, -3.8732];

export interface CourtLocationPickerProps {
    latitudeInput: string;
    longitudeInput: string;
    error?: string | null;
    onChange: (latitude: string, longitude: string) => void;
}

interface MapClickHandlerProps {
    onSelect: (latitude: string, longitude: string) => void;
}

function MapClickHandler({ onSelect }: Readonly<MapClickHandlerProps>) {
    useMapEvents({
        click(event) {
            onSelect(event.latlng.lat.toFixed(6), event.latlng.lng.toFixed(6));
        },
    });
    return null;
}

interface MapViewUpdaterProps {
    latitude: number | null;
    longitude: number | null;
}

function MapViewUpdater({ latitude, longitude }: Readonly<MapViewUpdaterProps>) {
    const map = useMap();
    const lastCenteredRef = useRef<string | null>(null);

    useEffect(() => {
        if (latitude === null || longitude === null) {
            lastCenteredRef.current = null;
            return;
        }
        const key = `${latitude},${longitude}`;
        if (lastCenteredRef.current !== key) {
            lastCenteredRef.current = key;
            map.flyTo([latitude, longitude], Math.max(map.getZoom(), 16));
        }
    }, [latitude, longitude, map]);

    return null;
}

function CourtLocationPicker({
                                 latitudeInput,
                                 longitudeInput,
                                 error,
                                 onChange,
                             }: Readonly<CourtLocationPickerProps>) {
    const [mapsLink, setMapsLink] = useState('');
    const [linkError, setLinkError] = useState<string | null>(null);

    const parsed = parseCoordinates(latitudeInput, longitudeInput);
    const hasValidPoint =
        parsed.isValid && parsed.latitude !== null && parsed.longitude !== null;

    const mapCenter: LatLngExpression = hasValidPoint
        ? [parsed.latitude!, parsed.longitude!]
        : DEFAULT_CENTER;

    const handleMapsLinkChange = (value: string) => {
        setMapsLink(value);
        if (!value.trim()) {
            setLinkError(null);
            return;
        }

        const extracted = parseGoogleMapsUrl(value);
        if (extracted) {
            setLinkError(null);
            onChange(extracted.latitude, extracted.longitude);
        } else {
            setLinkError(
                'No se pudieron extraer coordenadas. Pega la URL completa de Google Maps desde el navegador o marca el punto en el mapa.',
            );
        }
    };

    const handleMapSelect = (latitude: string, longitude: string) => {
        setLinkError(null);
        onChange(latitude, longitude);
    };

    const handleClearLocation = () => {
        setMapsLink('');
        setLinkError(null);
        onChange('', '');
    };

    return (
        <Stack spacing={1.25} sx={{ height: '100%' }}>
            <Box>
                <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography
                        variant="overline"
                        sx={{ color: '#16181d', fontWeight: 900, letterSpacing: '0.08em', lineHeight: 1.2 }}
                    >
                        Ubicación de la pista (opcional)
                    </Typography>
                    {(latitudeInput.trim() !== '' || longitudeInput.trim() !== '') && (
                        <Button
                            size="small"
                            onClick={handleClearLocation}
                            sx={{
                                textTransform: 'none',
                                fontWeight: 700,
                                fontSize: '0.78rem',
                                lineHeight: 1.2,
                                color: '#e60012',
                                borderRadius: 1.5,
                                minWidth: 'auto',
                                py: 0,
                                px: 0.75,
                                '&:hover': { bgcolor: '#fff1f2' },
                            }}
                        >
                            Limpiar ubicación
                        </Button>
                    )}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    Pega el enlace de Google Maps o marca la ubicación en el mapa.
                </Typography>
            </Box>

            <TextField
                size="small"
                label="Enlace de Google Maps"
                placeholder="https://www.google.com/maps/@40.3358,-3.8732,17z"
                value={mapsLink}
                onChange={(event) => handleMapsLinkChange(event.target.value)}
                error={Boolean(linkError)}
                helperText={linkError ?? undefined}
                fullWidth
            />

            <Box
                sx={{
                    position: 'relative',
                    zIndex: 0,
                    isolation: 'isolate',
                    width: '100%',
                    flex: 1,
                    minHeight: { xs: 220, md: 210 },
                    borderRadius: 2.5,
                    overflow: 'hidden',
                    border: '1px solid',
                    borderColor: 'divider',
                    '& .leaflet-container': {
                        width: '100%',
                        height: '100%',
                        zIndex: 0,
                    },
                }}
            >
                <MapContainer
                    center={mapCenter}
                    zoom={hasValidPoint ? 16 : 13}
                    style={{ height: '100%', width: '100%' }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapClickHandler onSelect={handleMapSelect} />
                    <MapViewUpdater latitude={parsed.latitude} longitude={parsed.longitude} />
                    {hasValidPoint && (
                        <Marker
                            position={[parsed.latitude!, parsed.longitude!]}
                            icon={courtMarkerIcon}
                            draggable
                            eventHandlers={{
                                dragend(event) {
                                    const marker = event.target as L.Marker;
                                    const position = marker.getLatLng();
                                    handleMapSelect(position.lat.toFixed(6), position.lng.toFixed(6));
                                },
                            }}
                        />
                    )}
                </MapContainer>
            </Box>

            {error && (
                <Typography variant="caption" color="error" sx={{ fontWeight: 600 }}>
                    {error}
                </Typography>
            )}
        </Stack>
    );
}

export default CourtLocationPicker;