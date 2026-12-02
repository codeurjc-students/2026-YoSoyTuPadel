# Guía de Desarrollo y Arquitectura

La aplicación web **YoSoyTuPadel** sigue una arquitectura **SPA (Single Page Application)** desacoplada, donde la interfaz gráfica se ejecuta de forma íntegra en el navegador web del usuario y se comunica asíncronamente con el servidor mediante peticiones HTTP a una API REST. Esta arquitectura permite separar estrictamente la lógica de presentación de la lógica de negocio. El sistema está compuesto por tres partes fundamentales:
1. **Cliente:** Aplicación web SPA en React y TypeScript con sistema visual Material UI.
2. **Servidor:** API REST monolítica desarrollada en Java con Spring Boot que procesa las reglas de negocio, el control de concurrencia en reservas, la autenticación JWT y la gestión paginada de catálogos.
3. **Base de Datos:** Sistema relacional MySQL encargado de la persistencia de los datos del sistema.

### Resumen de la Arquitectura y Proceso de Desarrollo

| Dimensión | Descripción |
| :--- | :--- |
| **Tipo** | Aplicación Web SPA desacoplada con API REST Backend |
| **Tecnologías** | Java 21, Spring Boot 4.0.7, React, TypeScript, Material UI, Leaflet, Recharts, Framer Motion, Node.js, MySQL |
| **Herramientas** | IntelliJ IDEA, Docker Desktop, Postman, GitHub |
| **Control de Calidad** | Tests unitarios (JUnit 5, Vitest), Testcontainers, Selenium, SonarCloud, GitHub Actions |
| **Proceso de Desarrollo** | Iterativo e incremental apoyado en prácticas de Kanban, Git y CI/CD |

## Tecnologías

A continuación se listan las tecnologías requeridas para la ejecución y construcción de la aplicación web:

* **[Java 21](https://www.oracle.com/java/):** Lenguaje de programación principal orientado a objetos utilizado en el backend para implementar la lógica de dominio y los servicios de negocio.
* **[Spring Boot 4.0.7](https://spring.io/projects/spring-boot):** Framework Java que simplifica la creación de aplicaciones web desacopladas, gestionando la inyección de dependencias, la persistencia JPA/Hibernate, la seguridad JWT y la exposición de servicios web RESTful.
* **[React](https://react.dev/) y TypeScript:** Librería de JavaScript basada en componentes declarativos tipados empleada para construir la interfaz SPA del cliente.
* **[Material UI (MUI)](https://mui.com/):** Sistema de diseño y librería de componentes visuales utilizada como base común en todas las vistas, formularios, diálogos y layouts adaptables (sustituyendo a Tailwind CSS).
* **[Leaflet](https://leafletjs.com/) y React-Leaflet:** Librería de mapas interactivos integrada con teselas de OpenStreetMap para mostrar la geolocalización de las pistas.
* **[Recharts](https://recharts.org/):** Librería de visualización de datos empleada para renderizar la gráfica de evolución del nivel técnico en el perfil del jugador.
* **[Framer Motion](https://www.framer.com/motion/):** Librería de animaciones utilizada a través de componentes centralizados (`MotionPrimitives`) para transiciones de vista, aparición escalonada y efectos de tarjetas.
* **[Node.js](https://nodejs.org/):** Entorno de ejecución para JavaScript en el servidor, utilizado como motor del gestor de paquetes (`npm`) y para el empaquetado del frontend.
* **[MySQL](https://www.mysql.com/):** Sistema de gestión de bases de datos relacional utilizado para el almacenamiento persistente de usuarios, pistas, palas y reservas.
* **[Vite](https://vitejs.dev/):** Herramienta de compilación rápida (*bundler*) y servidor de desarrollo optimizado para aplicaciones frontend en React.

## Herramientas

Herramientas auxiliares y entornos de desarrollo (IDE) empleados durante la construcción de la aplicación:

* **[IntelliJ IDEA](https://www.jetbrains.com/idea/):** Entorno de desarrollo integrado (IDE) avanzado utilizado para la programación y ejecución del servidor backend en Java/Spring Boot.
* **[Docker Desktop](https://www.docker.com/products/docker-desktop/):** Plataforma de virtualización a nivel de sistema operativo utilizada para aislar y desplegar servicios en contenedores (base de datos MySQL local y entornos de prueba).
* **[Postman](https://www.postman.com/):** Herramienta cliente HTTP para interactuar de forma aislada con la API REST y testear endpoints antes de la integración.
* **[GitHub](https://github.com/codeurjc-students/2026-YoSoyTuPadel):** Sistema de control de versiones distribuido empleado para el seguimiento del código fuente y el trabajo en ramas.

## Arquitectura

### API REST
La especificación técnica y documentación interactiva de la API REST se genera de forma automatizada mediante `springdoc-openapi-starter-webmvc-ui`, exponiendo la definición OpenAPI 3.1 en `/v3/api-docs.yaml` y compilando la vista HTML estática con `@redocly/cli`.

* **[Ver Documentación Interactiva de la API REST en HTML (vía RawGithack)](https://raw.githack.com/codeurjc-students/2026-YoSoyTuPadel/main/docs/api/api-docs.html)**

### Modelo del dominio
El sistema se modela en torno a entidades persistentes que interactúan entre sí:
* **User:** Almacena nombre, apodo (`nickname`), email, contraseña, rol (`USER`, `COACH`, `ADMIN`), nivel técnico (`skillLevel`), historial de progresión y relación con palas alquiladas y reservas.
* **Racket:** Inventario de palas con marca, modelo, descripción, precio por cada 3 usos, stock disponible e imagen binaria.
* **Court:** Instalaciones con nombre, precio por hora, modalidad (`INDOOR`/`OUTDOOR`), superficie (`GLASS`/`WALL`), disponibilidad y coordenadas geográficas (`latitude`, `longitude`).
* **Booking:** Entidad que vincula a un `User` con una `Court` (partido `MATCH`) o con un `User` de rol `COACH` y una `Court` (entrenamiento `TRAINING`) en una fecha y franja horaria, incluyendo estado y puntuación de evaluación.

  <img width="1095" height="760" alt="image" src="https://github.com/user-attachments/assets/893417be-15d4-4944-992a-09690e5198d1" />

### Arquitectura del servidor
El backend sigue una arquitectura multicapa estricta:
* **Capa de Controladores (Controllers):** Gestiona las peticiones HTTP REST, paginación (`Pageable`), carga `multipart` y devuelve DTOs validados.
* **Capa de Servicios (Services):** Contiene la lógica de negocio, cálculo de nivelación inicial y progresión asimétrica, y validaciones de disponibilidad.
* **Capa de Repositorios (Repositories):** Interfaces Spring Data JPA que abstraen el acceso a MySQL e incorporan bloqueos pesimistas sobre pistas y entrenadores durante la creación de reservas para evitar conflictos concurrentes.

  <img width="1381" height="415" alt="image" src="https://github.com/user-attachments/assets/7e182dbb-f140-44cb-b7cc-0098e49cb289" />

### Arquitectura del cliente
El frontend React se organiza en una arquitectura modular basada en Material UI:
* **Componentes de Vista (Pages):** Representan las rutas principales de la SPA, incluyendo paneles de gestión y vistas dedicadas para errores (`403`, `404`, `500`).
* **Componentes UI (Components):** Elementos reutilizables, `Skeletons` de carga, diálogos de confirmación/evaluación, mapas Leaflet, gráficas Recharts y primitivas de animación (`MotionPrimitives`).
* **Servicios y Contexto (Services / Context):** Capa de cliente HTTP con interceptores de renovación silenciosa de token ante respuestas `401` y gestión global de sesión (`AuthContext`).


  <img width="774" height="719" alt="image" src="https://github.com/user-attachments/assets/26e43c18-85b0-403a-9a58-c4079d541750" />

## Despliegue
**Empaquetado y distribución:**
El proyecto se empaqueta utilizando una única imagen Docker (`0.2`) que sirve tanto el código compilado del cliente React como el servidor de Spring Boot. Se utiliza `docker-compose` para coordinar el contenedor de la aplicación con el contenedor de la base de datos MySQL.
El artefacto completo está publicado y accesible en DockerHub en la siguiente URL:

[🔗 vcandel/yosoytupadel-compose](https://hub.docker.com/repository/docker/vcandel/yosoytupadel-compose/general)

## Ejecución y Edición de Código

Esta sección detalla las instrucciones para clonar, configurar, ejecutar localmente y probar la aplicación **YoSoyTuPadel** partiendo desde el código fuente del repositorio.

### Clonado del Repositorio
Para obtener una copia local del proyecto, abre una terminal y ejecuta el siguiente comando:
```bash
git clone https://github.com/codeurjc-students/2026-YoSoyTuPadel
```

### Instrucciones de Ejecución

#### Requisitos Previos del Sistema
- **Java JDK 21** o superior.
- **Node.js** (v18+) y **npm**.
- **Docker** y **Docker Compose** (para la gestión de servicios auxiliares).
- Navegador **Google Chrome** (para pruebas de sistema con Selenium).

#### Ejecución de la Base de Datos y Servicios Auxiliares
El servidor backend requiere una base de datos **MySQL** para la persistencia de datos en entorno local.
Inicia el contenedor de la base de datos mediante Docker Compose desde la raíz del proyecto:
```bash
docker-compose up -d
```

#### Comandos para Ejecutar las Partes de la Aplicación

#### 1. Ejecución del Servidor Backend (Spring Boot)

Abre una terminal en la carpeta `backend` del proyecto y ejecuta:
```bash
mvn spring-boot:run
```

#### 2. Ejecución del Cliente Frontend (React + Vite)
En una segunda terminal, accede al directorio `frontend`, instala las dependencias e inicia el servidor de desarrollo:
```bash
npm install
npm run dev
```

#### Acceso a la Página Web Ejecutada en Local

  Una vez levantados ambos servicios (Backend en puerto 8443 y Frontend en el servidor de desarrollo de Vite), abre cualquier navegador e ingresa a la URL: `http://localhost:5173`

### Uso de herramientas de prueba (Postman)

  Para interactuar y realizar pruebas manuales sobre la API REST sin utilizar el frontend, se provee una colección de peticiones actualizada con todas las rutas de la v0.2:
  * Incluye ejemplos preconfigurados con cuerpos de petición JSON y `form-data` válidos para todas las operaciones (CRUD de pistas, palas, entrenadores, nivelación, evaluación de entrenamientos, login y generación de reservas).
  * Se encuentra en la raíz del repositorio del proyecto:
    [YoSoyTuPadel-Postman](https://github.com/codeurjc-students/2026-YoSoyTuPadel/blob/main/2026-YoSoyTuPadel.postman_collection.json)