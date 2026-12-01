import { Box } from '@mui/material';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import PadelBallField from './PadelBallField';

function ErrorLayout({ children }: Readonly<{ children: ReactNode }>) {
    const { pathname } = useLocation();
    const isFullViewport = pathname === '/500';

    return (
        <Box
            sx={{
                position: 'relative',
                minHeight: isFullViewport ? '100vh' : 'calc(100vh - 64px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                px: { xs: 2, sm: 3 },
                py: { xs: 6, sm: 10 },
            }}
        >
            <PadelBallField />
            <Box
                sx={{
                    position: 'relative',
                    zIndex: 1,
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'center',
                }}
            >
                {children}
            </Box>
        </Box>
    );
}

export default ErrorLayout;