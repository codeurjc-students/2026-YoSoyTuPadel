import { Box, Button, Typography } from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { EASE_OUT_EXPO } from './MotionPrimitives';

const INTRO_STORAGE_KEY = 'ystp_intro_seen';
const INTRO_DURATION_MS = 1650;

function shouldShowIntro(): boolean {
    if (typeof window === 'undefined') return false;
    if (window.navigator.webdriver) return false;
    if (window.location.pathname !== '/') return false;
    try {
        return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== 'true';
    } catch {
        return false;
    }
}

function IntroSplash() {
    const prefersReducedMotion = useReducedMotion();
    const [visible, setVisible] = useState<boolean>(() => shouldShowIntro());

    const dismiss = useCallback(() => {
        try {
            window.sessionStorage.setItem(INTRO_STORAGE_KEY, 'true');
        } catch {
            // Ignore storage restrictions in private browsing modes
        }
        setVisible(false);
    }, []);

    useEffect(() => {
        if (!visible) return;
        if (prefersReducedMotion) {
            dismiss();
            return;
        }

        const timer = window.setTimeout(dismiss, INTRO_DURATION_MS);
        return () => window.clearTimeout(timer);
    }, [dismiss, prefersReducedMotion, visible]);

    return (
        <AnimatePresence>
            {visible && (
                <Box
                    component={motion.div}
                    role="status"
                    aria-label="Cargando YoSoyTuPadel"
                    initial={{ opacity: 1 }}
                    exit={{
                        opacity: 0,
                        scale: 1.03,
                        transition: { duration: 0.45, ease: EASE_OUT_EXPO },
                    }}
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 2000,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        bgcolor: '#0b0b0c',
                        backgroundImage:
                            'radial-gradient(ellipse at 50% 42%, rgba(230, 0, 18, 0.22), transparent 55%), linear-gradient(145deg, #0b0b0c 0%, #171012 52%, #0b0b0c 100%)',
                        color: 'common.white',
                        px: 3,
                    }}
                >
                    {/* Decorative court ring */}
                    <Box
                        component={motion.div}
                        aria-hidden="true"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
                        sx={{
                            position: 'absolute',
                            width: { xs: 300, sm: 440 },
                            height: { xs: 300, sm: 440 },
                            borderRadius: '50%',
                            border: '1px solid rgba(230, 0, 18, 0.24)',
                            boxShadow: '0 0 80px rgba(230, 0, 18, 0.14)',
                            pointerEvents: 'none',
                        }}
                    />

                    <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                        <Box
                            component={motion.div}
                            initial={{ opacity: 0, scale: 0.65, rotate: -8 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                            sx={{
                                display: 'grid',
                                width: 72,
                                height: 72,
                                placeItems: 'center',
                                borderRadius: 4,
                                bgcolor: '#e60012',
                                fontSize: 18,
                                fontWeight: 900,
                                letterSpacing: '0.08em',
                                color: 'common.white',
                                boxShadow: '0 16px 40px rgba(230, 0, 18, 0.42)',
                            }}
                        >
                            YSTP
                        </Box>

                        <Typography
                            component={motion.p}
                            initial={{ opacity: 0, y: 12, letterSpacing: '0.14em' }}
                            animate={{ opacity: 1, y: 0, letterSpacing: '0.26em' }}
                            transition={{ duration: 0.55, delay: 0.16, ease: EASE_OUT_EXPO }}
                            sx={{
                                mt: 3,
                                fontSize: { xs: 18, sm: 22 },
                                fontWeight: 900,
                                color: 'common.white',
                            }}
                        >
                            YOSOYTUPADEL
                        </Typography>

                        <Typography
                            component={motion.p}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.28, ease: EASE_OUT_EXPO }}
                            sx={{
                                mt: 0.75,
                                fontSize: 11,
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                letterSpacing: '0.32em',
                                color: '#e60012',
                            }}
                        >
                            Juega · Entrena · Mejora
                        </Typography>

                        {/* Animated progress bar */}
                        <Box
                            sx={{
                                mt: 4,
                                width: 180,
                                height: 3,
                                overflow: 'hidden',
                                borderRadius: 99,
                                bgcolor: 'rgba(255, 255, 255, 0.12)',
                            }}
                        >
                            <Box
                                component={motion.div}
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                transition={{ duration: (INTRO_DURATION_MS - 200) / 1000, ease: 'easeInOut' }}
                                sx={{
                                    width: '100%',
                                    height: '100%',
                                    transformOrigin: 'left',
                                    bgcolor: '#e60012',
                                }}
                            />
                        </Box>
                    </Box>

                    <Button
                        type="button"
                        onClick={dismiss}
                        sx={{
                            position: 'absolute',
                            bottom: { xs: 24, sm: 32 },
                            right: { xs: 24, sm: 32 },
                            borderRadius: 3,
                            px: 2,
                            py: 0.75,
                            fontSize: 12,
                            fontWeight: 700,
                            textTransform: 'none',
                            color: 'rgba(255, 255, 255, 0.6)',
                            '&:hover': {
                                color: 'common.white',
                                bgcolor: 'rgba(255, 255, 255, 0.08)',
                            },
                        }}
                    >
                        Saltar →
                    </Button>
                </Box>
            )}
        </AnimatePresence>
    );
}

export default IntroSplash;