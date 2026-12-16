import type { ReactNode } from 'react';
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Snackbar,
    Stack,
    type Breakpoint,
} from '@mui/material';

interface AdminCreateDialogProps {
    open: boolean;
    title: string;
    confirmOpen: boolean;
    confirmTitle: string;
    creating: boolean;
    submitDisabled: boolean;
    successMessage: string | null;
    maxWidth?: false | Breakpoint;
    onClose: () => void;
    onRequestConfirm: () => void;
    onCloseConfirm: () => void;
    onConfirm: () => void;
    onCloseSuccess: () => void;
    children: ReactNode;
}

const secondaryButtonSx = {
    width: { xs: '100%', sm: 'auto' },
    borderRadius: 3,
    borderColor: 'grey.300',
    color: 'grey.800',
    textTransform: 'none',
    fontWeight: 700,
    px: 2.5,
    py: 0.9,
} as const;

const primaryButtonSx = {
    width: { xs: '100%', sm: 'auto' },
    borderRadius: 3,
    bgcolor: '#e60012',
    boxShadow: '0 8px 20px rgba(230,0,18,.22)',
    '&:hover': { bgcolor: '#c4000f' },
    fontWeight: 800,
    textTransform: 'none',
    px: 2.5,
    py: 0.9,
} as const;

export function AdminCreateDialog({
                                      open,
                                      title,
                                      confirmOpen,
                                      confirmTitle,
                                      creating,
                                      submitDisabled,
                                      successMessage,
                                      maxWidth = 'sm',
                                      onClose,
                                      onRequestConfirm,
                                      onCloseConfirm,
                                      onConfirm,
                                      onCloseSuccess,
                                      children,
                                  }: Readonly<AdminCreateDialogProps>) {
    return (
        <>
            <Dialog
                open={open}
                onClose={() => !creating && onClose()}
                fullWidth
                maxWidth={maxWidth}
                slotProps={{ paper: { sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } } } }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    {title}
                </DialogTitle>
                <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, pb: 1.5 }}>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {children}
                    </Stack>
                </DialogContent>
                <DialogActions
                    sx={{
                        px: { xs: 2.5, sm: 3 },
                        pb: 2.5,
                        pt: 1,
                        gap: 1.25,
                        flexDirection: { xs: 'column-reverse', sm: 'row' },
                        '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } },
                    }}
                >
                    <Button onClick={onClose} variant="outlined" color="inherit" sx={secondaryButtonSx}>
                        Cancelar
                    </Button>
                    <Button variant="contained" disabled={submitDisabled} onClick={onRequestConfirm} sx={primaryButtonSx}>
                        Continuar
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog
                open={confirmOpen}
                onClose={() => !creating && onCloseConfirm()}
                fullWidth
                maxWidth="xs"
                slotProps={{ paper: { sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } } } }}
            >
                <DialogTitle sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1, fontWeight: 900 }}>
                    {confirmTitle}
                </DialogTitle>
                <DialogActions
                    sx={{
                        px: { xs: 2.5, sm: 3 },
                        pb: 2.5,
                        pt: 1.5,
                        gap: 1.25,
                        flexDirection: { xs: 'column-reverse', sm: 'row' },
                        '& > :not(style) ~ :not(style)': { ml: { xs: 0, sm: 1.25 } },
                    }}
                >
                    <Button onClick={onCloseConfirm} variant="outlined" color="inherit" sx={secondaryButtonSx}>
                        Volver
                    </Button>
                    <Button variant="contained" disabled={creating} onClick={onConfirm} sx={primaryButtonSx}>
                        {creating ? 'Creando...' : 'Confirmar'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={successMessage !== null} autoHideDuration={4000} onClose={onCloseSuccess}>
                <Alert severity="success" variant="filled" onClose={onCloseSuccess}>
                    {successMessage}
                </Alert>
            </Snackbar>
        </>
    );
}