import type { ReactNode } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { RevealBlock } from './MotionPrimitives';

interface CatalogPageLayoutProps {
    eyebrow: string;
    title: string;
    subtitle: string;
    countBadge?: string | null;
    headerAction?: ReactNode;
    showLoadMore: boolean;
    isLoadingMore: boolean;
    onLoadMore: () => void;
    children: ReactNode;
}

export function CatalogPageLayout({
                                      eyebrow,
                                      title,
                                      subtitle,
                                      countBadge,
                                      headerAction,
                                      showLoadMore,
                                      isLoadingMore,
                                      onLoadMore,
                                      children,
                                  }: Readonly<CatalogPageLayoutProps>) {
    return (
        <Box component="section" sx={{ maxWidth: 1280, mx: 'auto', px: { xs: 2, sm: 3, lg: 4 }, py: { xs: 4, sm: 6 } }}>
            <RevealBlock>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'end' }, gap: 2, mb: 4 }}>
                    <Box>
                        <Button
                            component={Link}
                            to="/"
                            color="inherit"
                            sx={{ mb: 1.5, px: 0, minWidth: 0, color: '#cbd5e1', fontSize: 14, fontWeight: 600, textTransform: 'none', '&:hover': { color: 'white', bgcolor: 'transparent' } }}
                        >
                            ← Volver al inicio
                        </Button>
                        <Typography component="p" sx={{ color: '#e60012', fontSize: 12, fontWeight: 700, lineHeight: '16px', letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                            {eyebrow}
                        </Typography>
                        <Typography component="h1" sx={{ mt: 1, color: 'white', fontSize: { xs: '30px', sm: '36px' }, lineHeight: { xs: '36px', sm: '40px' }, fontWeight: 900, letterSpacing: '-0.025em', fontFamily: 'inherit' }}>
                            {title}
                        </Typography>
                        <Typography component="p" sx={{ mt: 1, color: '#94a3b8', fontSize: 14, lineHeight: '20px' }}>
                            {subtitle}
                        </Typography>
                    </Box>
                    {countBadge && (
                        <Box component="span" sx={{ width: 'fit-content', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 99, bgcolor: 'rgba(255,255,255,0.08)', px: 2, py: 1, color: '#e2e8f0', fontSize: 14, fontWeight: 700, boxShadow: 1, backdropFilter: 'blur(8px)' }}>
                            {countBadge}
                        </Box>
                    )}
                    {headerAction}
                </Box>
            </RevealBlock>

            {children}

            {showLoadMore && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                    <Button
                        variant="outlined"
                        onClick={onLoadMore}
                        disabled={isLoadingMore}
                        startIcon={isLoadingMore ? <CircularProgress size={18} color="inherit" /> : undefined}
                        sx={{
                            px: 3,
                            minHeight: 44,
                            bgcolor: 'white',
                            color: '#111318',
                            borderColor: 'white',
                            borderRadius: 3,
                            fontWeight: 700,
                            textTransform: 'none',
                            '&:hover': { bgcolor: 'grey.100', borderColor: 'grey.100' },
                        }}
                    >
                        Más resultados
                    </Button>
                </Box>
            )}
        </Box>
    );
}