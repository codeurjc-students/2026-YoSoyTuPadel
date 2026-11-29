import { motion } from 'framer-motion';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  Link as MuiLink,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {  useState, type FormEvent } from 'react';
import { toast } from 'react-hot-toast';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import PadelBallField from '../../core/components/PadelBallField';
import { InitialLevelingDialog } from '../components/InitialLevelingDialog';
import { authService } from '../services/authService';
import { RevealBlock } from '../../core/components/MotionPrimitives';

type AuthMode = 'login' | 'register';


function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>(
    searchParams.get('mode') === 'register' ? 'register' : 'login',
  );
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isTermsDialogOpen, setIsTermsDialogOpen] = useState(false);
  const [isLevelingDialogOpen, setIsLevelingDialogOpen] = useState(false);
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const { login, register, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();
  const isRegistering = mode === 'register';


  const currentEmail = isRegistering ? registerEmail : loginEmail;

  const handleEmailChange = (value: string) => {
      if (isRegistering) {
          setRegisterEmail(value);
      } else {
          setLoginEmail(value);
      }
  };

  const displayError = availabilityError ?? error;
  const isBusy = isLoading || isCheckingAvailability;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();
    setAvailabilityError(null);

    if (isRegistering) {
        setIsCheckingAvailability(true);
        try {
            await authService.checkAvailability(registerEmail, nickname);
            setIsLevelingDialogOpen(true);
        } catch (err: unknown) {
            setAvailabilityError(authService.getErrorMessage(err));
        } finally {
            setIsCheckingAvailability(false);
        }
        return;
    }

    try {
      if (await login({ email: loginEmail, password })) {
        void navigate('/', { replace: true });
      } else {
        setPassword('');
      }
    } catch {
      setPassword('');
      toast.error('Usuario o contraseña incorrectos');
    }
  };

    const handleCompleteLeveling = async (
        firstTimePlayer: boolean,
        levelingAnswers?: number[],
    ) => {
        const created = await register({
            name,
            nickname,
            email: registerEmail,
            password,
            firstTimePlayer,
            levelingAnswers,
        });
        setIsLevelingDialogOpen(false);
        if (created) {
            setLoginEmail(registerEmail.trim());
            setName('');
            setNickname('');
            setRegisterEmail('');
            setPassword('');
            setAcceptedTerms(false);
            setShowPassword(false);
            setMode('login');
        }
    };

  const changeMode = (nextMode: AuthMode) => {
    clearError();
    setAvailabilityError(null);
    setPassword('');
    setShowPassword(false);
    setMode(nextMode);
  };

  return (
    <Box
      component="section"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
        minHeight: { xs: 'auto', lg: 'calc(100vh - 160px)' },
        display: 'flex',
        alignItems: 'center',
        py: { xs: 3, sm: 5, lg: 7 },
        px: { xs: 2, sm: 3 },
      }}
    >
      <PadelBallField />
      <Grid
        container
        component="div"
        sx={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 1152, mx: 'auto', alignItems: 'stretch', pointerEvents: 'none' }}
      >
        <Grid
          size={{ xs: 12, md: 5 }}
          sx={{
            display: { xs: 'none', md: 'flex' },
            flexDirection: 'column',
            justifyContent: 'center',
            px: { md: 4, lg: 6 },
            py: 5,
            color: 'common.white',
          }}
        >
         <RevealBlock delay={0.1} yOffset={100}>
          <Box
            component={Link}
            to="/"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, color: 'inherit', textDecoration: 'none', width: 'fit-content', pointerEvents: 'auto' }}
          >
            <Box
              sx={{
                width: 48,
                height: 48,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 3,
                bgcolor: 'error.main',
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: 1,
                boxShadow: '0 10px 28px rgba(230,0,18,.3)',
              }}
            >
              YSTP
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 900, letterSpacing: 2.5, fontSize: 14 }}>YOSOYTUPADEL</Typography>
              <Typography sx={{ color: 'error.light', fontWeight: 800, letterSpacing: 2.5, fontSize: 9, textTransform: 'uppercase' }}>
                Academia · App
              </Typography>
            </Box>
          </Box>

          <Typography
            component="h1"
            sx={{
              mt: 7,
              fontSize: { md: 50, lg: 64 },
              lineHeight: 0.98,
              letterSpacing: -2,
              fontWeight: 900,
            }}
          >
            Juega.
            <br />
            <Box component="span" sx={{ color: 'error.main' }}>Entrena.</Box>
            <br />
            Mejora.
          </Typography>
          <Typography sx={{ mt: 3, maxWidth: 390, color: 'grey.300', lineHeight: 1.8, fontSize: 15 }}>
            Reserva pistas, encuentra a tu entrenador ideal y prepárate para disfrutar cada punto.
          </Typography>
         </RevealBlock>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <RevealBlock delay={0.1} yOffset={100} sx={{ height: '100%' }}>
          <Paper
            elevation={0}
            sx={{
              minHeight: { xs: 560, sm: 600 },
              height: '100%',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              p: { xs: 2.5, sm: 5, lg: 7 },
              borderRadius: { xs: 5, md: '0 32px 32px 0' },
              border: '1px solid rgba(255,255,255,.7)',
              boxShadow: '0 24px 70px rgba(0,0,0,.2)',
              pointerEvents: 'auto',
            }}
          >
            <Box sx={{ width: '100%', maxWidth: 420 }}>
              <Button
                component={Link}
                to="/"
                color="inherit"
                sx={{ display: { xs: 'inline-flex', md: 'none' }, mb: 3, px: 0, fontWeight: 700 }}
              >
                ← Volver al inicio
              </Button>

              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', bgcolor: 'grey.100', p: 0.5, borderRadius: 3, mb: 4 }}>
                {(['login', 'register'] as const).map((option) => {
                  const selected = mode === option;
                  return (
                    <Button
                      key={option}
                      type="button"
                      onClick={() => changeMode(option)}
                      aria-pressed={selected}
                      sx={{
                        py: 1.25,
                        borderRadius: 2.5,
                        fontWeight: 800,
                        color: selected ? 'grey.900' : 'text.secondary',
                        bgcolor: selected ? 'common.white' : 'transparent',
                        boxShadow: selected ? '0 2px 8px rgba(17,19,24,.08)' : 'none',
                        '&:hover': { bgcolor: selected ? 'common.white' : 'grey.200' },
                      }}
                    >
                      {option === 'login' ? 'Iniciar sesión' : 'Registrarse'}
                    </Button>
                  );
                })}
              </Box>

              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <Typography sx={{ color: 'error.main', fontWeight: 900, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' }}>
                  {isRegistering ? 'Únete a la academia' : 'Bienvenido de nuevo'}
                </Typography>
                <Typography component="h2" sx={{ mt: 1, fontWeight: 900, fontSize: 32, letterSpacing: -0.8, color: 'grey.900' }}>
                  {isRegistering ? 'Crea tu cuenta' : 'Inicia sesión'}
                </Typography>
                <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: 14 }}>
                  {isRegistering ? 'Empieza hoy a disfrutar del pádel.' : 'Accede para gestionar tus reservas.'}
                </Typography>

                <Box component="form" onSubmit={(e) => void handleSubmit(e)} noValidate={false} sx={{ mt: 3.5 }}>
                  <Stack spacing={2.25}>
                    {isRegistering && (
                      <>
                        <TextField
                          id="auth-name"
                          label="Nombre completo"
                          name="name"
                          autoComplete="name"
                          placeholder="Tu nombre"
                          required
                          fullWidth
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                        />
                        <TextField
                          id="auth-nickname"
                          label="Nombre de usuario"
                          name="nickname"
                          autoComplete="nickname"
                          placeholder="Cómo te llamaremos"
                          required
                          fullWidth
                          value={nickname}
                          onChange={(event) => setNickname(event.target.value)}
                        />
                      </>
                    )}
                    <TextField
                      id="auth-email"
                      label="Email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="tu@email.com"
                      required
                      fullWidth
                      value={currentEmail}
                      onChange={(event) => handleEmailChange(event.target.value)}
                    />
                    <TextField
                      id="auth-password"
                      label="Contraseña"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isRegistering ? 'new-password' : 'current-password'}
                      placeholder={isRegistering ? 'Mínimo 8 caracteres' : 'Tu contraseña'}
                      required
                      fullWidth
                      slotProps={{
                        htmlInput: isRegistering ? { minLength: 8 } : {},
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                onClick={() => setShowPassword((visible) => !visible)}
                                edge="end"
                                size="small"
                              >
                                <Typography sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}>
                                  {showPassword ? 'Ocultar' : 'Ver'}
                                </Typography>
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />

                    {isRegistering && (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={acceptedTerms}
                            onChange={(event) => setAcceptedTerms(event.target.checked)}
                            color="error"
                            required
                            size="small"
                          />
                        }
                        label={
                          <Typography
                            component="span"
                            sx={{ fontSize: 12, lineHeight: 1.5, color: 'text.secondary' }}
                          >
                            Acepto los{' '}
                            <MuiLink
                              component="button"
                              type="button"
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                setIsTermsDialogOpen(true);
                              }}
                              sx={{
                                border: 0,
                                padding: 0,
                                background: 'none',
                                font: 'inherit',
                                color: 'primary.main',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                              }}
                            >
                              términos del servicio y la política de privacidad
                            </MuiLink>
                            .
                          </Typography>
                        }
                        sx={{ alignItems: 'center', ml: 0 }}
                      />
                    )}
                      {displayError && (
                          <Typography role="alert" sx={{ borderRadius: 2, px: 2, py: 1.5, bgcolor: 'error.50', color: 'error.dark', fontSize: 13 }}>
                              {displayError}
                          </Typography>
                      )}
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={isBusy || (isRegistering && !acceptedTerms)}
                      fullWidth
                      sx={{
                        mt: 0.5,
                        py: 1.7,
                        borderRadius: 3,
                        bgcolor: '#e60012',
                        fontWeight: 900,
                        letterSpacing: 0.5,
                        textTransform: 'none',
                        boxShadow: '0 10px 24px rgba(230,0,18,.22)',
                        transition: 'transform .2s, box-shadow .2s, background-color .2s',
                        '&:hover': { bgcolor: '#c4000f', transform: 'translateY(-2px)', boxShadow: '0 14px 28px rgba(230,0,18,.3)' },
                      }}
                    >
                        {isBusy ? 'Un momento…' : isRegistering ? 'Crear cuenta' : 'Iniciar sesión'}
                    </Button>
                  </Stack>
                </Box>

                <Typography sx={{ mt: 3, textAlign: 'center', color: 'text.secondary', fontSize: 14 }}>
                  {isRegistering ? '¿Ya tienes cuenta?' : '¿Todavía no tienes cuenta?'}{' '}
                  <Button
                    type="button"
                    onClick={() => changeMode(isRegistering ? 'login' : 'register')}
                    sx={{ p: 0, minWidth: 0, verticalAlign: 'baseline', color: 'error.main', fontWeight: 900, textTransform: 'none' }}
                  >
                    {isRegistering ? 'Inicia sesión' : 'Regístrate aquí'}
                  </Button>
                </Typography>
              </motion.div>
            </Box>
          </Paper>
          </RevealBlock>
        </Grid>
      </Grid>
      <Dialog
        open={isTermsDialogOpen}
        onClose={() => setIsTermsDialogOpen(false)}
        aria-labelledby="terms-dialog-title"
        fullWidth
        maxWidth="sm"
        slotProps={{
           paper: {
             sx: { borderRadius: 4, p: 0.5, m: { xs: 2, sm: 4 } },
           },
        }}
      >
          <DialogTitle id="terms-dialog-title" sx={{ px: { xs: 2.5, sm: 3 }, pt: 2.5, pb: 1.5, fontWeight: 900 }}>
              Términos y Condiciones
          </DialogTitle>
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Typography variant="body2" color="text.secondary">
                  <strong>Última actualización:</strong> Octubre de 2026
              </Typography>

              <Typography variant="body1">
                  Bienvenido a <strong>YoSoyTuPadel</strong>. Las presentes Condiciones Generales de Uso regulan el acceso y la utilización de la aplicación web y los servicios de gestión de nuestra academia de pádel. Al registrarte y utilizar nuestra plataforma, aceptas expresamente los siguientes términos:
              </Typography>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      1. Descripción del Servicio
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                      YoSoyTuPadel es una plataforma digital que permite a los usuarios gestionar su actividad en la academia, incluyendo la reserva de pistas, la contratación de sesiones de entrenamiento con el cuerpo técnico y el alquiler de material deportivo (palas).
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      2. Cuentas de Usuario y Registro
                  </Typography>
                  <Typography variant="body2" component="ul" color="text.secondary" sx={{ pl: 3, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li><strong>Veracidad de los datos:</strong> Debes registrarte proporcionando un nombre, un nickname y un correo electrónico válido. Te comprometes a que los datos proporcionados sean veraces.</li>
                      <li><strong>Roles de usuario:</strong> La aplicación distingue entre Usuarios, Entrenadores y Administradores. Los permisos y el acceso a ciertas funcionalidades dependerán estrictamente del rol asignado.</li>
                      <li><strong>Seguridad de la cuenta:</strong> Eres responsable de mantener la confidencialidad de tu contraseña mediante nuestra encriptación BCrypt segura.</li>
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      3. Sistema de Reservas
                  </Typography>
                  <Typography variant="body2" component="ul" color="text.secondary" sx={{ pl: 3, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li><strong>Disponibilidad:</strong> Todas las reservas están sujetas a la disponibilidad mostrada en tiempo real.</li>
                      <li><strong>Confirmación:</strong> Una vez seleccionada la franja horaria, la reserva quedará confirmada de forma inmediata.</li>
                      <li><strong>Solapamientos:</strong> El sistema bloquea automáticamente los horarios ya ocupados garantizando que no haya duplicidades.</li>
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      4. Alquiler de Material (Palas)
                  </Typography>
                  <Typography variant="body2" component="ul" color="text.secondary" sx={{ pl: 3, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li><strong>Límite de alquiler:</strong> Cada usuario solo podrá tener alquilada <strong>una (1) pala</strong> de forma simultánea.</li>
                      <li><strong>Uso y Devolución:</strong> Tras alcanzar el límite de <strong>tres (3) usos</strong> registrados en pista, el sistema tramitará la devolución automática de la pala al stock general.</li>
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      5. Nivel de Juego (Skill Level)
                  </Typography>
                  <Typography variant="body2" component="ul" color="text.secondary" sx={{ pl: 3, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li>El sistema asigna un nivel de juego inicial en una escala del 0.0 al 5.0.</li>
                      <li>Al participar en entrenamientos, aceptas que los Entrenadores evalúen tu rendimiento y puedan <strong>modificar tu nivel de juego</strong> en la plataforma para reflejar tu desempeño real.</li>
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      6. Política de Privacidad
                  </Typography>
                  <Typography variant="body2" component="ul" color="text.secondary" sx={{ pl: 3, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li><strong>Finalidad:</strong> Los datos se utilizan exclusivamente para la gestión de reservas, autenticación y comunicación de la academia.</li>
                      <li><strong>Imágenes:</strong> Al subir una foto de perfil, autorizas su almacenamiento para ser mostrada en la interfaz.</li>
                  </Typography>
              </Box>

              <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      7. Cancelación de la Cuenta
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                      Tienes derecho a eliminar tu cuenta de forma permanente desde tu perfil personal. Esta acción es irreversible y borrará tus datos y el acceso a tus reservas. Los administradores se reservan el derecho de suspender cuentas por uso fraudulento.
                  </Typography>
              </Box>
          </DialogContent>
          <DialogActions sx={{ px: { xs: 2.5, sm: 3 }, py: 2 }}>
            <Button
              onClick={() => setIsTermsDialogOpen(false)}
              variant="contained"
              sx={{
                borderRadius: 3,
                bgcolor: '#e60012',
                boxShadow: '0 8px 20px rgba(230,0,18,.22)',
                '&:hover': { bgcolor: '#c4000f' },
                fontWeight: 800,
                textTransform: 'none',
                px: 3,
              }}
            >
              Cerrar
            </Button>
          </DialogActions>
      </Dialog>
        <InitialLevelingDialog
            open={isLevelingDialogOpen}
            isSubmitting={isLoading}
            onCancel={() => setIsLevelingDialogOpen(false)}
            onComplete={handleCompleteLeveling}
        />
    </Box>
  );
}

export default AuthPage;
