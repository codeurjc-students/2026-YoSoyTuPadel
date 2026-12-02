import ErrorPageContent from '../components/ErrorPageContent';

function ServerErrorPage() {
    return (
        <ErrorPageContent
            code="Error 500"
            title="Fallo técnico"
            description="Parece que hay un problema con las luces de la pista. Nuestro equipo de mantenimiento está revisando los servidores."
            actionLabel="Volver a intentar"
        />
    );
}

export default ServerErrorPage;