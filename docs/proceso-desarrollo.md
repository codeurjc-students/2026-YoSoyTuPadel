# Proceso de Desarrollo y Calidad (CI/CD)

## Control de Calidad

### Pruebas Automáticas de Cliente y Servidor

#### Servidor (Backend Java)
* **Tipos de Pruebas:** Pruebas unitarias y de integración de API (JUnit 5, Mockito, MockMvc) junto con pruebas de sistema *End-to-End* mediante navegador (Selenium). Se utilizan bases de datos efímeras (**Testcontainers**) para garantizar el aislamiento del estado en las pruebas de persistencia.
* **Funcionalidades Probadas:**
  * **Arranque y Configuración:** Validación de la carga correcta del contexto de Spring Boot e idempotencia del inicializador de datos de prueba.
  * **Autenticación, Nivelación y Usuarios:** Verificación de disponibilidad previa de email/apodo (`/users/availability`), alta con cuestionario de nivelación inicial, creación de entrenadores (`multipart`), edición, borrado, filtrado por rol y revocación/refresco de tokens JWT.
  * **Reservas (Bookings) y Concurrencia:** Validación exhaustiva de la lógica de negocio para partidos y entrenamientos, bloqueos pesimistas ante peticiones concurrentes sobre pistas y entrenadores, cancelación lógica y conversión automática de estado al transcurrir el horario.
  * **Evaluación y Progresión:** Pruebas del endpoint de evaluación de entrenamientos (`/bookings/{id}/evaluation`), restricción al entrenador asignado o administrador, cálculo asimétrico acotado entre `0` y `5` y consulta del historial de progresión (`/users/{id}/progression`).
  * **Catálogo de Pistas y Material (Courts & Rackets):** Pruebas de obtención paginada, creación, edición de precios y coordenadas geográficas, control concurrente de stock de palas y procesamiento de imágenes.
    
* **Captura del resumen de la ejecución de las pruebas del backend (Tras ejecutar `mvn clean test`):**

  <img width="1632" height="560" alt="image" src="https://github.com/user-attachments/assets/b26888ea-a18e-400c-b6c2-5b4e45804964" />


#### Cliente (Frontend React)
* **Tipos de Pruebas:** Pruebas unitarias de componentes aislados y pruebas de integración de flujos completos (con inyección de contextos y componentes Material UI) utilizando **Vitest** y **React Testing Library**. Se emplea el uso de *FakeTimers* para fijar el reloj del sistema y estabilizar las pruebas temporales y asíncronas.
* **Funcionalidades Probadas:**
  * **Enrutado, Autorización y Errores:** Validación de la restricción de rutas privadas, redirección a vistas dedicadas de error (`403`, `404`, `500`), renovación silenciosa de token ante respuestas `401` y visualización del layout responsivo.
  * **Autenticación y Nivelación Inicial:** Comprobación del ciclo de vida del *AuthContext*, validación previa de registro, asistente interactivo de nivelación inicial y manejo de mensajes de feedback.
  * **Catálogo e Integración de Reservas:** Simulación del recorrido desde la visualización de pistas paginadas hasta la selección de horario, bloqueo de franjas ocupadas y gestión de conflictos concurrentes.
  * **Gestión de Entrenadores y Evaluación:** Prueba de carga de listados, reserva de bloques de dos horas, pestañas exclusivas del panel del entrenador y diálogo de evaluación de entrenamientos.
  * **Historial, Progresión y Material (Mi Perfil):** Comprobación de la separación de reservas por pestañas con carga desacoplada, renderizado de la gráfica de progresión de nivel y flujo completo de alquiler/devolución de palas.
  * **Panel de Administración:** Verificación de permisos de edición avanzada, alta de entrenadores, gestión de coordenadas de pistas, filtrado de usuarios por rol y cancelación de reservas.
    
* **Captura del resumen de la ejecución de las pruebas del frontend (Tras ejecutar `npm run test`):**
  
  <img width="1057" height="125" alt="image" src="https://github.com/user-attachments/assets/f242439d-6ad3-43d3-b193-211298f96471" />


### Herramientas de Análisis Estático de Código
El análisis estático de código se realiza de manera automática mediante la integración de **SonarCloud** en el flujo de CI, analizando el backend y el frontend por separado.

* Captura del resumen del análisis de código del proyecto en SonarCloud (Backend):

<img width="1027" height="457" alt="image" src="https://github.com/user-attachments/assets/8a7b9b5f-b861-43f3-9712-e1329fc5fec1" />


* Captura del resumen del análisis de código del proyecto en SonarCloud (Frontend):
  
 <img width="1035" height="457" alt="image" src="https://github.com/user-attachments/assets/73c6ea99-b477-4472-9701-bb6967bc76d7" />


* Captura del resumen de métricas del tamaño del código utilizando **cloc** (`cloc . --exclude-dir=node_modules,target,.git,dist,build`):
  
  <img width="801" height="467" alt="image" src="https://github.com/user-attachments/assets/7b93896f-8dd8-4f71-9fcc-e5ef2837c63e" />


## Proceso de Desarrollo

### Gestión de Tareas
Para la organización y seguimiento del trabajo se han utilizado las herramientas nativas de **GitHub**:

*   **GitHub Issues:** Cada nueva funcionalidad, corrección de errores (*bugs*) o tarea técnica se registra como una *Issue* independiente. Las tareas se categorizan mediante etiquetas (*labels*) como `enhancement`, `bug`, `documentation` o `testing`.
*   **GitHub Projects & Tablero Kanban:** La gestión visual del trabajo se apoya en la herramienta **GitHub Projects**. Se ha implementado un tablero Kanban adaptado con un flujo de trabajo de 5 estados para reflejar el ciclo de vida real de cada tarea:

    *   **`Backlog`:** Tareas pendientes identificadas que aún no han sido priorizadas para su realización.
    *   **`Ready`:** Tareas preparadas, refinadas y especificadas, listas para ser tomadas por el desarrollador.
    *   **`In progress`:** Tareas que se están desarrollando activamente en el momento actual.
    *   **`In review`:** Tareas cuyo código está completado y se encuentran en fase de revisión de código.
    *   **`Done`:** Funcionalidades e *issues* completamente finalizadas, validadas e integradas en la rama principal.

* **Captura del tablero Kanban en GitHub Projects:**
<img width="1677" height="853" alt="image" src="https://github.com/user-attachments/assets/c8576538-c11c-48c6-8465-7434c07ebf82" />


### Control de Versiones (GitHub)
El control de versiones del software se ha gestionado mediante **GitHub**, alojando el código en el repositorio oficial del proyecto.

*   **Estrategia de Ramas:**
    *   `main`: Contiene el código en producción, siempre estable y listo para su despliegue.
    *   `develop`: Rama principal de integración donde se consolidan las nuevas funcionalidades probadas.
    *   `feature/*`: Ramas efímeras creadas para desarrollar una funcionalidad o issue específica (ej. `feature/admin-usages`). Tras ser completadas y verificadas, se integran en `develop` mediante *Pull Requests* (PR).
    *   `fix/*`: Ramas destinadas a la corrección de errores.

*   **Métricas de uso de Git (hasta v0.1; actualizar con estadísticas finales de v0.2):**
    *   **Número total de commits:** 200+
    *   **Número de ramas creadas:** 25+
    *   **Pull Requests integradas:** 24+

### Integración Continua (CI)
Se han automatizado los flujos de integración continua a través de **GitHub Actions** (`.github/workflows/ci-basic.yml`). El flujo se dispara automáticamente ante cada *push* o *Pull Request* hacia la rama `main`, ejecutando los siguientes pasos:

1.  **Checkout & Setup:** Descarga del código fuente y configuración de los entornos de ejecución (**Java JDK 21** y **Node.js**).
2.  **Compilación y Tests de Backend:** Ejecución del comando Maven para validar la compilación y pasar la suite de pruebas unitarias y de integración.
3.  **Análisis Estático (SonarCloud):** Envío de las métricas de código, cobertura de tests y detección de vulnerabilidades (*code smells*, *security hotspots*) a la plataforma SonarCloud.
4.  **Verificación de Frontend:** Instalación de dependencias de React (`npm install`) y comprobación de la compilación de producción (`npm run build`).

### Entrega Continua (CD) y Despliegue
Se ha implementado un sistema de entrega continua sin duplicación de código mediante el uso de *Workflows Reutilizables* en GitHub Actions (`reusable-deploy.yml` y `main-ci-cd.yml`):
* Cada vez que se integra código en la rama `main`, se genera y publica automáticamente una imagen Docker y el artefacto OCI del `docker-compose.yml` etiquetados con el tag `dev`.
* Al realizar una release en GitHub, se etiquetan automáticamente los artefactos con la versión de la release y se actualiza el tag `latest`.
* Se permite la generación de *builds* manuales partiendo de cualquier rama mediante el trigger `workflow_dispatch`.

### Versionado
El procedimiento de lanzamiento de versiones se realiza coordinando el código fuente con las releases de GitHub.
1. Se actualizan los ficheros `pom.xml`, `package.json` y `docker-compose.yml` para coincidir con la versión de la release.
2. Se publica la Release oficial en GitHub.
3. Se actualiza nuevamente la rama principal a la siguiente versión iterativa en desarrollo (añadiendo el sufijo `-SNAPSHOT` en Maven).

**Historial de Versiones:**
* **v0.1 (10 de Octubre de 2026):** Versión inicial de la arquitectura. Incluye las operaciones CRUD de todas las entidades e implementación del pipeline CI/CD.
* **v0.2 (2 de Diciembre de 2026):** Migración completa de la interfaz a Material UI y Framer Motion, nivelación inicial en el registro, evaluación de entrenamientos con gráfica de progresión en Recharts, mapas interactivos de pistas con Leaflet/OpenStreetMap, paginación en servidor y bloqueos pesimistas de concurrencia en reservas.
