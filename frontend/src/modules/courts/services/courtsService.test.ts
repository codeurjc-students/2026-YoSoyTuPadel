import AxiosMockAdapter from 'axios-mock-adapter';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import api from '../../../service/api';
import {
  courtService,
  parseGoogleMapsUrl,
  type CourtDTO,
  type CourtPage,
} from './courtService';

const apiMock = new AxiosMockAdapter(api);

const court: CourtDTO = {
  id: 4,
  name: 'Central court',
  courtPrice: 15,
  type: 'INDOOR',
  surface: 'GLASS',
  isAvailable: true,
};

describe('courtService REST API integration', () => {
  beforeEach(() => {
    apiMock.reset();
    window.history.replaceState({}, '', '/');
  });

  afterAll(() => {
    apiMock.restore();
  });

  it('retrieves the paginated court catalogue', async () => {
    const catalogue: CourtPage = {
      content: [court],
      number: 0,
      size: 9,
      totalElements: 1,
      totalPages: 1,
      last: true,
    };
    apiMock.onGet('/api/v1/courts', { params: { page: 0, size: 9 } }).reply(200, catalogue);

    await expect(courtService.getCourts()).resolves.toEqual(catalogue);

    expect(apiMock.history.get).toHaveLength(1);
    expect(apiMock.history.get[0].url).toBe('/api/v1/courts');
    expect(apiMock.history.get[0].params).toEqual({ page: 0, size: 9 });
  });

  it('throws the server error when the catalogue request returns HTTP 500', async () => {
    window.history.replaceState({}, '', '/500');
    apiMock.onGet('/api/v1/courts', { params: { page: 0, size: 9 } }).reply(500, {
      message: 'Internal server error',
    });

    await expect(courtService.getCourts()).rejects.toMatchObject({
      response: { status: 500 },
    });
  });

  it('updates a court with the expected payload', async () => {
    apiMock.onPut('/api/v1/courts/4', court).reply(200, court);

    await expect(courtService.updateCourt(court)).resolves.toEqual(court);

    expect(apiMock.history.put).toHaveLength(1);
    expect(apiMock.history.put[0].url).toBe('/api/v1/courts/4');
    expect(JSON.parse(apiMock.history.put[0].data)).toEqual(court);
  });

  it('creates and updates a court including coordinates', async () => {
    const courtWithCoords: CourtDTO = {
      ...court,
      latitude: 40.3358,
      longitude: -3.8767,
    };
    apiMock.onPost('/api/v1/courts').reply(201, courtWithCoords);
    apiMock.onPut('/api/v1/courts/4', courtWithCoords).reply(200, courtWithCoords);

    const created = await courtService.createCourt({
      name: courtWithCoords.name,
      courtPrice: courtWithCoords.courtPrice,
      type: courtWithCoords.type,
      surface: courtWithCoords.surface,
      latitude: courtWithCoords.latitude,
      longitude: courtWithCoords.longitude,
    });
    expect(created).toEqual(courtWithCoords);

    const updated = await courtService.updateCourt(courtWithCoords);
    expect(updated).toEqual(courtWithCoords);
  });
});

describe('parseGoogleMapsUrl', () => {
  it('extracts coordinates from standard @lat,lng Google Maps URLs', () => {
    expect(
        parseGoogleMapsUrl('https://www.google.com/maps/@40.3358,-3.8732,17z'),
    ).toEqual({
      latitude: '40.335800',
      longitude: '-3.873200',
    });
  });

  it('prioritizes exact pin !3d/!4d coordinates over camera @lat,lng coordinates', () => {
    const placeUrl =
        'https://www.google.com/maps/place/Club+Padel/@40.4150,-3.6840,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d40.412418!4d-3.690054';

    expect(parseGoogleMapsUrl(placeUrl)).toEqual({
      latitude: '40.412418',
      longitude: '-3.690054',
    });
  });

  it('extracts coordinates from query parameters (?q=, ?destination=, ?ll=)', () => {
    expect(
        parseGoogleMapsUrl('https://maps.google.com/?q=40.4153,-3.6844'),
    ).toEqual({
      latitude: '40.415300',
      longitude: '-3.684400',
    });

    expect(
        parseGoogleMapsUrl('https://www.google.com/maps/dir/?api=1&destination=40.435,-3.703'),
    ).toEqual({
      latitude: '40.435000',
      longitude: '-3.703000',
    });
  });

  it('extracts coordinates from plain "lat, lng" text', () => {
    expect(parseGoogleMapsUrl('40.3358, -3.8767')).toEqual({
      latitude: '40.335800',
      longitude: '-3.876700',
    });
  });

  it('returns null for empty, shortened, or out-of-range inputs', () => {
    expect(parseGoogleMapsUrl('   ')).toBeNull();
    expect(parseGoogleMapsUrl('https://maps.app.goo.gl/abc123XYZ')).toBeNull();
    expect(parseGoogleMapsUrl('https://www.google.com/maps/@95.0000,-3.8732,17z')).toBeNull();
    expect(parseGoogleMapsUrl('https://www.google.com/maps/@40.3358,-190.0000,17z')).toBeNull();
  });
});