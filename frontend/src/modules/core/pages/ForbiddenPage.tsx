import ErrorPageContent from '../components/ErrorPageContent';

function ForbiddenPage() {
    return (
        <ErrorPageContent
            code="Error 403"
            title="Acceso denegado"
            description="El árbitro ha pitado falta. No tienes los permisos necesarios para entrar en esta zona de la pista."
        />
    );
}

export default ForbiddenPage;