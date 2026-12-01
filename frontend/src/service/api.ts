import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { toast } from 'react-hot-toast';
import { isLoginAuthenticationError, isLoginForbidden } from '../modules/auth/constants/authErrors';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const API_ERROR_MESSAGES: Record<string, string> = {
    'Email is already in use': 'El correo electrónico ya está en uso.',
    'Nickname is already in use': 'El nombre de usuario ya está en uso.',
};

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
    '/api/v1/auth/login',
    '/api/v1/auth/refresh',
    '/api/v1/auth/logout',
];

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || '/',
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});

let refreshPromise: Promise<void> | null = null;

function refreshAccessToken(): Promise<void> {
    refreshPromise ??= api
        .post<{ status: string }>('/api/v1/auth/refresh')
        .then(({ data }) => {
            if (data.status !== 'SUCCESS') {
                throw new Error('Refresh failed');
            }
        })
        .finally(() => {
            refreshPromise = null;
        });
    return refreshPromise;
}

function getRetryableRequest(error: AxiosError): RetryableRequestConfig | null {
    if (error.response?.status !== 401) {
        return null;
    }
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    if (!originalRequest || originalRequest._retry) {
        return null;
    }
    const requestUrl = originalRequest.url ?? '';
    const isAuthEndpoint = AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) => requestUrl.includes(endpoint));
    return isAuthEndpoint ? null : originalRequest;
}

async function retryWithTokenRefresh(originalRequest: RetryableRequestConfig) {
    originalRequest._retry = true;
    try {
        await refreshAccessToken();
        return await api(originalRequest);
    } catch (refreshError) {
        window.localStorage.removeItem('yosoytupadel.auth-user');
        throw refreshError;
    }
}

function redirectToStatusPage(status: number | undefined): boolean {
    if (status === 403) {
        if (window.location.pathname !== '/403') {
            window.location.href = '/403';
        }
        return true;
    }
    if ((status ?? 0) >= 500) {
        if (window.location.pathname !== '/500') {
            window.location.href = '/500';
        }
        return true;
    }
    return false;
}

function shouldShowErrorToast(error: AxiosError, backendMessage: string | undefined): boolean {
    const url = error.config?.url ?? '';
    if (error.response?.status === 401 || url.includes('/api/v1/auth/refresh')) {
        return false;
    }
    const method = error.config?.method?.toLowerCase();
    const isAlreadyRentedRacket = method === 'patch'
        && /^\/api\/v1\/users\/\d+\/racket\/\d+$/.test(url)
        && backendMessage?.toLowerCase().includes('already have a rented racket') === true;
    const isCourtBookingHandledByPage = url.startsWith('/api/v1/bookings/courts/')
        || (method === 'post' && url === '/api/v1/bookings');
    return !isAlreadyRentedRacket && !isCourtBookingHandledByPage;
}

function notifyAxiosError(error: AxiosError<{ message?: string; error?: string }>): void {
    const rawBackendMessage = error.response?.data?.message ?? error.response?.data?.error;
    const backendMessage = rawBackendMessage
        ? (API_ERROR_MESSAGES[rawBackendMessage] ?? rawBackendMessage)
        : undefined;

    if (!shouldShowErrorToast(error, backendMessage)) {
        return;
    }

    const fallbackMessage = error.response
        ? `No se pudo completar la petición (${error.response.status}).`
        : 'No se pudo conectar con el servidor.';
    const message = isLoginForbidden(error)
        ? 'El correo o la contraseña son incorrectos.'
        : (backendMessage ?? fallbackMessage);
    toast.error(message);
}

async function handleAxiosError(error: AxiosError<{ message?: string; error?: string }>) {
    if (isLoginAuthenticationError(error)) {
        throw error;
    }
    const retryableRequest = getRetryableRequest(error);
    if (retryableRequest) {
        return retryWithTokenRefresh(retryableRequest);
    }
    if (redirectToStatusPage(error.response?.status)) {
        throw error;
    }
    notifyAxiosError(error);
    throw error;
}

api.interceptors.request.use((config) => {
    const accessToken = window.sessionStorage.getItem('accessToken');
    if (accessToken) {
        config.headers.set('Authorization', `Bearer ${accessToken}`);
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
        if (axios.isCancel(error)) {
            throw error;
        }
        if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
            return handleAxiosError(error);
        }
        toast.error('Se ha producido un error inesperado.');
        throw error;
    },
);

export default api;