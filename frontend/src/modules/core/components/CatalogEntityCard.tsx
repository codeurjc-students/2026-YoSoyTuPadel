import type { MouseEvent, ReactNode } from 'react';
import { Box, Button, Card, CardContent, Grid, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { StaggerItem } from './MotionPrimitives';

interface CatalogEntityCardProps {
    isZooming: boolean;
    isDimmed: boolean;
    media: ReactNode;
    eyebrow?: string;
    title: string;
    footerLeft: ReactNode;
    isAuthenticated: boolean;
    detailPath: string;
    actionLabel: string;
    actionAriaLabel?: string;
    actionDisabled?: boolean;
    onNavigateDetail: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export function CatalogEntityCard({
                                      isZooming,
                                      isDimmed,
                                      media,
                                      eyebrow,
                                      title,
                                      footerLeft,
                                      isAuthenticated,
                                      detailPath,
                                      actionLabel,
                                      actionAriaLabel,
                                      actionDisabled = false,
                                      onNavigateDetail,
                                  }: Readonly<CatalogEntityCardProps>) {
    return (
        <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <StaggerItem sx={{ height: '100%' }}>
                <Card
                    data-zoom-card
                    elevation={0}
                    sx={{
                        position: 'relative',
                        zIndex: isZooming ? 2 : 1,
                        height: '100%',
                        overflow: 'hidden',
                        border: '1px solid',
                        borderColor: isZooming ? '#e60012' : '#e8e8eb',
                        borderRadius: 4,
                        bgcolor: 'white',
                        opacity: isDimmed ? 0.45 : 1,
                        transform: isZooming ? 'scale(1.04)' : isDimmed ? 'scale(0.97)' : undefined,
                        boxShadow: isZooming
                            ? '0 24px 54px rgba(230, 0, 18, 0.36)'
                            : '0 12px 32px rgba(17, 19, 24, 0.08)',
                        transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, box-shadow 300ms ease, border-color 200ms ease',
                        '&:hover': {
                            transform: isZooming ? 'scale(1.04)' : 'translateY(-4px)',
                            boxShadow: isZooming
                                ? '0 24px 54px rgba(230, 0, 18, 0.36)'
                                : '0 16px 36px rgba(17, 19, 24, 0.14)',
                        },
                    }}
                >
                    {media}
                    <CardContent sx={{ p: 2.5 }}>
                        {eyebrow && (
                            <Typography component="p" sx={{ color: '#777d89', fontSize: 11, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>
                                {eyebrow}
                            </Typography>
                        )}
                        <Typography component="h2" variant="h6" sx={{ mt: eyebrow ? 0.5 : 0, color: '#17191e', fontSize: 20, lineHeight: 1.35, fontWeight: 900 }}>
                            {title}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 2.5, borderTop: '1px solid #e8e8eb', pt: 2 }}>
                            {footerLeft}
                            {isAuthenticated ? (
                                <Button
                                    component={Link}
                                    to={detailPath}
                                    onClick={onNavigateDetail}
                                    aria-label={actionAriaLabel}
                                    disabled={actionDisabled}
                                    variant="contained"
                                    sx={{
                                        minHeight: 40,
                                        borderRadius: 3,
                                        px: 2,
                                        bgcolor: '#e60012',
                                        fontWeight: 800,
                                        fontSize: 12,
                                        textTransform: 'none',
                                        whiteSpace: 'nowrap',
                                        boxShadow: 'none',
                                        '&:hover': { bgcolor: '#c4000f', boxShadow: 'none' },
                                    }}
                                >
                                    {actionLabel}
                                </Button>
                            ) : (
                                <Button
                                    component={Link}
                                    to="/login"
                                    variant="contained"
                                    sx={{
                                        minHeight: 40,
                                        borderRadius: 3,
                                        px: 2,
                                        bgcolor: '#e60012',
                                        color: 'white',
                                        fontWeight: 800,
                                        fontSize: 12,
                                        textTransform: 'none',
                                        whiteSpace: 'nowrap',
                                        boxShadow: 'none',
                                        '&:hover': { bgcolor: '#c4000f', boxShadow: 'none' },
                                    }}
                                >
                                    Inicia sesión para reservar
                                </Button>
                            )}
                        </Box>
                    </CardContent>
                </Card>
            </StaggerItem>
        </Grid>
    );
}