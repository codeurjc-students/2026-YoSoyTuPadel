import { Box, Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import ErrorLayout from './ErrorLayout';

interface ErrorPageContentProps {
    code: string;
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
}

function ErrorPageContent({
                              code,
                              title,
                              description,
                              actionLabel = 'Volver al inicio',
                              onAction,
                          }: Readonly<ErrorPageContentProps>) {
    const navigate = useNavigate();

    return (
        <ErrorLayout>
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 680,
                    p: { xs: 3, sm: 5, md: 6 },
                    textAlign: 'center',
                    borderRadius: 4,
                    bgcolor: 'common.white',
                    boxShadow: '0 24px 70px rgba(0, 0, 0, 0.45)',
                }}
            >
                <Box
                    component="span"
                    sx={{
                        display: 'inline-block',
                        px: 1.75,
                        py: 0.6,
                        mb: 2.5,
                        borderRadius: 999,
                        bgcolor: 'rgba(230, 0, 18, 0.08)',
                        border: '1px solid rgba(230, 0, 18, 0.25)',
                        color: '#e60012',
                        fontSize: { xs: '0.7rem', sm: '0.75rem' },
                        fontWeight: 800,
                        letterSpacing: 2,
                        textTransform: 'uppercase',
                    }}
                >
                    {code}
                </Box>
                <Typography
                    variant="h1"
                    sx={{
                        color: '#0f172a',
                        fontWeight: 900,
                        fontSize: { xs: '1.85rem', sm: '2.6rem', md: '3.1rem' },
                        lineHeight: 1.12,
                        letterSpacing: '-0.02em',
                    }}
                >
                    {title}
                </Typography>
                <Typography
                    sx={{
                        color: '#475569',
                        mt: 2,
                        mx: 'auto',
                        maxWidth: 500,
                        fontSize: { xs: '0.95rem', sm: '1.08rem' },
                        lineHeight: 1.6,
                    }}
                >
                    {description}
                </Typography>
                <Button
                    variant="contained"
                    onClick={onAction ?? (() => navigate('/'))}
                    sx={{
                        mt: 4,
                        width: { xs: '100%', sm: 'auto' },
                        borderRadius: 3,
                        bgcolor: '#e60012',
                        boxShadow: '0 8px 20px rgba(230, 0, 18, 0.25)',
                        '&:hover': { bgcolor: '#c4000f' },
                        fontWeight: 800,
                        textTransform: 'none',
                        px: 3.5,
                        py: 1.25,
                    }}
                >
                    {actionLabel}
                </Button>
            </Box>
        </ErrorLayout>
    );
}

export default ErrorPageContent;