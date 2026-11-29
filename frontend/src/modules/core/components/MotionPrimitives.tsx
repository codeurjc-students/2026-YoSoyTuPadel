import { Box, Skeleton, Stack, type BoxProps } from '@mui/material';
import { motion, type Variants } from 'framer-motion';
import type { MouseEvent, ReactNode } from 'react';

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

const staggerContainerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.075,
            delayChildren: 0.03,
        },
    },
};

const staggerItemVariants: Variants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.45,
            ease: EASE_OUT_EXPO,
        },
    },
};

interface RevealBlockProps extends Omit<BoxProps, 'children'> {
    children: ReactNode;
    delay?: number;
    yOffset?: number;
    inView?: boolean;
}

export function RevealBlock({
                                children,
                                delay = 0,
                                yOffset = 16,
                                inView = false,
                                ...boxProps
                            }: Readonly<RevealBlockProps>) {
    return (
        <Box
            component={motion.div}
            initial={{ opacity: 0, y: yOffset }}
            {...(inView
                ? {
                    whileInView: { opacity: 1, y: 0 },
                    viewport: { once: true, amount: 0.12 },
                }
                : {
                    animate: { opacity: 1, y: 0 },
                })}
            transition={{ duration: 0.45, delay, ease: EASE_OUT_EXPO }}
            {...boxProps}
        >
            {children}
        </Box>
    );
}

interface StaggerGroupProps extends Omit<BoxProps, 'children'> {
    children: ReactNode;
    inView?: boolean;
}

export function StaggerGroup({
                                 children,
                                 inView = false,
                                 ...boxProps
                             }: Readonly<StaggerGroupProps>) {
    return (
        <Box
            component={motion.div}
            variants={staggerContainerVariants}
            initial="hidden"
            {...(inView
                ? {
                    whileInView: 'visible',
                    viewport: { once: true, amount: 0.08 },
                }
                : {
                    animate: 'visible',
                })}
            {...boxProps}
        >
            {children}
        </Box>
    );
}

interface StaggerItemProps extends Omit<BoxProps, 'children'> {
    children: ReactNode;
    interactive?: boolean;
}

export function StaggerItem({
                                children,
                                interactive = false,
                                ...boxProps
                            }: Readonly<StaggerItemProps>) {
    return (
        <Box
            component={motion.div}
            variants={staggerItemVariants}
            {...(interactive
                ? {
                    whileHover: { y: -4, transition: { duration: 0.22, ease: EASE_OUT_EXPO } },
                    whileTap: { scale: 0.99 },
                }
                : {})}
            {...boxProps}
        >
            {children}
        </Box>
    );
}

interface ListSkeletonProps {
    rows?: number;
    height?: number;
}

export function ListSkeleton({ rows = 3, height = 132 }: Readonly<ListSkeletonProps>) {
    return (
        <Stack spacing={2} aria-busy="true" aria-label="Cargando contenido">
            {Array.from({ length: rows }, (_, index) => (
                <Skeleton
                    key={index}
                    variant="rounded"
                    height={height}
                    sx={{
                        borderRadius: 4,
                        bgcolor: 'rgba(255, 255, 255, 0.06)',
                        '&::after': {
                            background:
                                'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.07), transparent)',
                        },
                    }}
                />
            ))}
        </Stack>
    );
}

interface CardGridSkeletonProps {
    cards?: number;
    height?: number;
    smCols?: number;
    mdCols?: number;
    lgCols?: number;
    ariaLabel?: string;
}

export function CardGridSkeleton({
                                     cards = 6,
                                     height = 310,
                                     smCols = 2,
                                     mdCols,
                                     lgCols = 3,
                                     ariaLabel = 'Cargando elementos',
                                 }: Readonly<CardGridSkeletonProps>) {
    return (
        <Box
            role="status"
            aria-busy="true"
            aria-label={ariaLabel}
            sx={{
                display: 'grid',
                gridTemplateColumns: {
                    xs: '1fr',
                    sm: `repeat(${smCols}, minmax(0, 1fr))`,
                    ...(mdCols ? { md: `repeat(${mdCols}, minmax(0, 1fr))` } : {}),
                    lg: `repeat(${lgCols}, minmax(0, 1fr))`,
                },
                gap: 2.5,
            }}
        >
            {Array.from({ length: cards }, (_, index) => (
                <Skeleton
                    key={index}
                    variant="rounded"
                    height={height}
                    sx={{
                        borderRadius: 4,
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        bgcolor: 'rgba(255, 255, 255, 0.14)',
                        '&::after': {
                            background:
                                'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.14), transparent)',
                        },
                    }}
                />
            ))}
        </Box>
    );
}

export interface ZoomOriginState {
    zoomOrigin?: {
        x: number;
        y: number;
        scrollY: number;
        endX: number;
        endY: number;
        targetScale: number;
    };
}

export function getCardZoomState(event: MouseEvent<HTMLElement>): ZoomOriginState {
    const target = event.currentTarget.closest<HTMLElement>('[data-zoom-card]') ?? event.currentTarget;
    const main = event.currentTarget.closest<HTMLElement>('main') ?? document.querySelector<HTMLElement>('main');
    if (!target || !main) return {};

    const targetRect = target.getBoundingClientRect();
    const mainRect = main.getBoundingClientRect();
    const x = Math.round(targetRect.left - mainRect.left + targetRect.width / 2);
    const y = Math.round(targetRect.top - mainRect.top + targetRect.height / 2);
    const scrollY = Math.round(window.scrollY);

    const targetScreenX = targetRect.left + targetRect.width / 2;
    const targetScreenY = targetRect.top + targetRect.height / 2;

    const maxScaleX = (window.innerWidth * 0.82) / targetRect.width;
    const maxScaleY = (window.innerHeight * 0.72) / targetRect.height;
    const targetScale = Number(Math.max(1.25, Math.min(maxScaleX, maxScaleY, 1.9)).toFixed(2));

    const endX = Math.round(window.innerWidth / 2 - targetScreenX);
    const endY = Math.round(window.innerHeight / 2 - (targetScreenY + scrollY));

    main.style.transformOrigin = `${x}px ${y}px`;

    return {
        zoomOrigin: {
            x,
            y,
            scrollY,
            endX,
            endY,
            targetScale,
        },
    };
}