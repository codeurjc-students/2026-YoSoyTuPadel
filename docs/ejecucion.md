# Ejecución y Despliegue de la Aplicación

## Requisitos Previos
Para ejecutar la aplicación localmente mediante contenedores, es necesario contar con la infraestructura de Docker:
* **Windows y Mac:** Es necesario instalar [Docker Desktop](https://www.docker.com/products/docker-desktop/).
* **Linux:** Es necesario instalar el motor de [Docker](https://docs.docker.com/engine/install/) y el plugin [Docker Compose](https://docs.docker.com/compose/install/).

## Instrucciones de Ejecución mediante Artefacto OCI

La aplicación se distribuye empaquetada como artefacto OCI. Para ejecutarla partiendo del `docker-compose.yml` publicado en DockerHub:

1. Instala la herramienta ORAS CLI en tu sistema.
2. Descarga el fichero de composición ejecutando en tu terminal:
   
   ```bash
   oras pull registry-1.docker.io/vcandel/yosoytupadel-compose:latest
   ```

3. Una vez descargado el archivo, levanta los servicios (base de datos MySQL y aplicación `0.2`) con la configuración por defecto:
   
   ```bash
   docker compose up -d
   ```

### Gestión de Versiones Específicas
* **Ejecutar la última versión disponible:** Utiliza el tag `:latest` en el comando ORAS (como en el paso anterior) y asegúrate de que el `docker-compose.yml` apunte a la imagen `0.2` o `latest`.
* **Ejecutar una versión específica (ej. 0.2):** Utiliza el tag de la versión concreta:
  
  ```bash
  oras pull registry-1.docker.io/vcandel/yosoytupadel-compose:0.2
  ```
    
### Datos de Prueba vs Base de Datos Vacía
* **Con datos de prueba:** Por defecto, la aplicación está configurada para arrancar insertando datos de ejemplo (`app.load-sample-data=true`), lo que facilita las pruebas iniciales con pistas geolocalizadas, entrenadores, catálogo de palas, usuarios e historial de reservas. El inicializador es idempotente: si ya existen usuarios en la base de datos (por ejemplo, tras reiniciar contenedores con volumen persistente), evita volver a sembrar registros duplicados.
* **Sin modificar la base de datos (Entorno limpio):** Para iniciar la aplicación sin precargar estos datos, edita el archivo `docker-compose.yml` que has descargado y añade la siguiente variable de entorno en la sección del contenedor de la aplicación (backend) para deshabilitar la inicialización:

  ```yaml
  environment:
    - APP_LOAD_SAMPLE_DATA=false
  ```
    
## Acceso a la Aplicación
Una vez iniciados los contenedores, accede mediante tu navegador web a: `http://localhost:443`.

Al arrancar la aplicación con la carga de datos activada, la base de datos se inicializa con un volumen amplio de información funcional para pruebas: pistas de diferentes características con coordenadas geográficas, un catálogo de palas con stock disponible, entrenadores con disponibilidad horaria y múltiples usuarios de prueba con historial de reservas y progresión generados.

**Credenciales de los datos de ejemplo:**
* **Administrador:** Email: `admin@yosoytupadel.com` / Contraseña: `admin`
* **Entrenador:** Email: `coach@yosoytupadel.com` / Contraseña: `coach`
* **Alumno:** Email: `victor@alumno.com` / Contraseña: `pass`

## Despliegue en Servidor Externo o Cloud
El artefacto OCI (`vcandel/yosoytupadel-compose:0.2`) está preparado para su despliegue directo en cualquier servidor con Docker y Docker Compose o plataformas PaaS compatibles con contenedores, permitiendo parametrizar mediante variables de entorno la conexión a MySQL, los secretos JWT y la precarga de datos (`APP_LOAD_SAMPLE_DATA`).