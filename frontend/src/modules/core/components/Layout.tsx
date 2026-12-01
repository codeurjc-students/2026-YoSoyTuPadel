import { Box } from '@mui/material';
import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { cloneElement, useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import Footer from './Footer';
import IntroSplash from './IntroSplash';
import { type ZoomOriginState } from './MotionPrimitives';
import Navbar from './Navbar';

const MAIN_CATALOG_PATHS = ['/courts', '/coaches', '/rackets', '/bookings', '/admin', '/coach-dashboard', '/profile'];
const DETAIL_ROUTE_REGEX = /^\/(courts|coaches|rackets)\/[^/]+$/;
const EASE_FLUID = [0.16, 1, 0.3, 1] as const;
const EASE_DIRECT = [0.22, 0.85, 0.32, 1] as const;

type TransitionMode = 'fan' | 'drill-down' | 'drill-up' | 'fade';

interface HomeZoomRecord {
    origin: NonNullable<ZoomOriginState['zoomOrigin']>;
    basePath: string;
}

interface RouteTransitionMeta {
    mode: TransitionMode;
    direction: number;
    originX: number | null;
    originY: number | null;
    scrollY: number;
    endX: number;
    endY: number;
    targetScale: number;
}

const routeVariants: Variants = {
    initial: ({ mode, direction, originX, originY, endX, endY, scrollY, targetScale }: RouteTransitionMeta) => {
        if (mode === 'fan') {
            return {
                opacity: 0.35,
                rotate: direction * 5.5,
                x: direction * 110,
                y: 18,
                scale: 1,
            };
        }
        if (mode === 'drill-down') {
            return {
                opacity: 0,
                rotate: 0,
                x: 0,
                y: 12,
                scale: 0.92,
            };
        }
        if (mode === 'drill-up') {
            const canReverseCard = originX !== null && originY !== null && scrollY <= 250;
            return {
                opacity: 0,
                rotate: 0,
                x: canReverseCard ? endX : 0,
                y: canReverseCard ? endY + scrollY : 0,
                scale: canReverseCard ? targetScale : 1.35,
            };
        }
        return {
            opacity: 0,
            rotate: 0,
            x: 0,
            y: 14,
            scale: 1,
        };
    },
    animate: ({ mode }: RouteTransitionMeta) => {
        if (mode === 'drill-down') {
            return {
                opacity: 1,
                rotate: 0,
                x: 0,
                y: 0,
                scale: 1,
                pointerEvents: 'auto',
                transition: {
                    duration: 0.55,
                    delay: 0.62,
                    ease: EASE_DIRECT,
                },
            };
        }
        if (mode === 'drill-up') {
            return {
                opacity: 1,
                rotate: 0,
                x: 0,
                y: 0,
                scale: 1,
                pointerEvents: 'auto',
                transition: {
                    duration: 0.82,
                    delay: 0.16,
                    ease: EASE_DIRECT,
                },
            };
        }
        return {
            opacity: 1,
            rotate: 0,
            x: 0,
            y: 0,
            scale: 1,
            pointerEvents: 'auto',
            transition: {
                duration: mode === 'fan' ? 0.38 : 0.28,
                ease: EASE_FLUID,
            },
        };
    },
    exit: ({ mode, direction, originX, originY, scrollY, endX, endY, targetScale }: RouteTransitionMeta) => {
        const cardOrigin = originX !== null && originY !== null ? `${originX}px ${originY}px` : '50% 35%';

        if (mode === 'fan') {
            return {
                transformOrigin: '50% 145%',
                opacity: 0,
                rotate: direction * -5.5,
                x: direction * -110,
                y: 18,
                scale: 1,
                pointerEvents: 'none',
                transition: {
                    duration: 0.32,
                    ease: EASE_FLUID,
                    transformOrigin: { duration: 0 },
                },
            };
        }
        if (mode === 'drill-down') {
            return {
                transformOrigin: cardOrigin,
                opacity: [1, 1, 0],
                rotate: 0,
                x: [0, endX],
                y: [-scrollY, endY],
                scale: [1, targetScale],
                pointerEvents: 'none',
                transition: {
                    duration: 1.05,
                    ease: EASE_DIRECT,
                    transformOrigin: { duration: 0 },
                    opacity: { duration: 1.05, times: [0, 0.72, 1], ease: 'easeInOut' },
                },
            };
        }
        if (mode === 'drill-up') {
            return {
                transformOrigin: cardOrigin,
                opacity: [1, 0.9, 0],
                rotate: 0,
                x: 0,
                y: 12,
                scale: 0.9,
                pointerEvents: 'none',
                transition: {
                    duration: 0.65,
                    ease: EASE_DIRECT,
                    transformOrigin: { duration: 0 },
                    opacity: { duration: 0.65, times: [0, 0.45, 1], ease: 'easeInOut' },
                },
            };
        }
        return {
            opacity: 0,
            rotate: 0,
            x: 0,
            y: -10,
            scale: 1,
            pointerEvents: 'none',
            transition: { duration: 0.2, ease: EASE_FLUID },
        };
    },
};

function Layout() {
    const location = useLocation();
    const outlet = useOutlet();
    const isServerErrorPage = location.pathname === '/500';
    const [routeHistory, setRouteHistory] = useState<{
        current: string;
        previous: string | null;
        zoomOrigin: ZoomOriginState['zoomOrigin'] | null;
        homeZoom: HomeZoomRecord | null;
    }>({
        current: location.pathname,
        previous: null,
        zoomOrigin: null,
        homeZoom: null,
    });

    if (routeHistory.current !== location.pathname) {
        const incomingOrigin = (location.state as ZoomOriginState | null)?.zoomOrigin ?? null;
        const isReturningToParent = routeHistory.current.startsWith(`${location.pathname}/`);
        const isReturningHome = location.pathname === '/';

        let nextHomeZoom = routeHistory.homeZoom;
        if (routeHistory.current === '/' && incomingOrigin) {
            nextHomeZoom = { origin: incomingOrigin, basePath: location.pathname };
        } else if (isReturningHome) {
            nextHomeZoom = null;
        }

        const canUseHomeOrigin =
            isReturningHome &&
            routeHistory.homeZoom !== null &&
            (routeHistory.current === routeHistory.homeZoom.basePath ||
                routeHistory.current.startsWith(`${routeHistory.homeZoom.basePath}/`));

        let nextZoomOrigin: ZoomOriginState['zoomOrigin'] | null = null;
        if (incomingOrigin) {
            nextZoomOrigin = incomingOrigin;
        } else if (canUseHomeOrigin && routeHistory.homeZoom) {
            nextZoomOrigin = routeHistory.homeZoom.origin;
        } else if (isReturningToParent) {
            nextZoomOrigin = routeHistory.zoomOrigin;
        }

        setRouteHistory({
            current: location.pathname,
            previous: routeHistory.current,
            zoomOrigin: nextZoomOrigin,
            homeZoom: nextHomeZoom,
        });
    }

    const prev = routeHistory.previous;
    const next = location.pathname;
    const prevIndex = prev ? MAIN_CATALOG_PATHS.indexOf(prev) : -1;
    const nextIndex = MAIN_CATALOG_PATHS.indexOf(next);
    const direction = nextIndex > prevIndex ? 1 : -1;
    const zoom = routeHistory.zoomOrigin;

    const isFan = prevIndex !== -1 && nextIndex !== -1 && prevIndex !== nextIndex;
    const isDrillUp = Boolean(
        prev &&
        ((DETAIL_ROUTE_REGEX.test(prev) && MAIN_CATALOG_PATHS.includes(next)) ||
            (prev !== '/' && next === '/')),
    );
    const isDrillDown = Boolean(
        prev && !isFan && !isDrillUp && (zoom !== null || (!DETAIL_ROUTE_REGEX.test(prev) && DETAIL_ROUTE_REGEX.test(next))),
    );

    let mode: TransitionMode = 'fade';
    if (isFan) mode = 'fan';
    else if (isDrillDown) mode = 'drill-down';
    else if (isDrillUp) mode = 'drill-up';

    const originX = zoom?.x ?? null;
    const originY = zoom
        ? (mode === 'drill-up'
            ? Math.round(Math.min(zoom.y, window.innerHeight * 0.85))
            : zoom.y)
        : null;

    const transitionMeta: RouteTransitionMeta = {
        mode,
        direction,
        originX,
        originY,
        scrollY: zoom?.scrollY ?? 0,
        endX: zoom?.endX ?? 0,
        endY: zoom?.endY ?? 0,
        targetScale: zoom?.targetScale ?? 1.75,
    };

    let transformOrigin = '50% 35%';
    if (mode === 'fan') {
        transformOrigin = '50% 145%';
    } else if (originX !== null && originY !== null) {
        transformOrigin = `${originX}px ${originY}px`;
    }

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [location.pathname]);

    return (
        <Box
            sx={{
                display: 'flex',
                minHeight: '100vh',
                flexDirection: 'column',
                bgcolor: '#0b0b0c',
                backgroundImage:
                    'radial-gradient(ellipse at top right, rgba(230, 0, 18, 0.18), transparent 42%), radial-gradient(ellipse at bottom left, rgba(120, 0, 12, 0.2), transparent 46%), linear-gradient(145deg, #0b0b0c 0%, #171012 52%, #0b0b0c 100%)',
                overflowX: 'clip',
            }}
        >
            <IntroSplash />
            {!isServerErrorPage && <Navbar />}
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 2,
                    flex: 1,
                    minHeight: isDrillDown || isDrillUp ? 'calc(100vh - 64px)' : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                <AnimatePresence mode="popLayout" initial={false} custom={transitionMeta}>
                    {outlet && (
                        <motion.main
                            key={location.pathname}
                            custom={transitionMeta}
                            variants={routeVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            style={{
                                flex: 1,
                                width: '100%',
                                transformOrigin,
                                backfaceVisibility: 'hidden',
                                WebkitFontSmoothing: 'antialiased',
                                willChange: 'transform, opacity',
                            }}
                        >
                            {cloneElement(outlet, { key: location.pathname })}
                        </motion.main>
                    )}
                </AnimatePresence>
            </Box>
            {!isServerErrorPage && (
                <Box sx={{ position: 'relative', zIndex: 1 }}>
                    <Footer />
                </Box>
            )}
        </Box>
    );
}

export default Layout;