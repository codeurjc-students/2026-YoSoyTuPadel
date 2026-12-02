import ErrorPageContent from '../components/ErrorPageContent';

function NotFoundPage() {
    return (
        <ErrorPageContent
            code="Error 404"
            title="Bola fuera"
            description="Parece que te has salido de la pista. La página que buscas no existe o ha sido movida."
            actionLabel="Volver a la pista central"
        />
    );
}

export default NotFoundPage;