# 🎾 2026-YoSoyTuPadel: Una aplicación web diseñada para digitalizar y gestionar la actividad diaria de una academia de pádel.

En su **versión 0.2**, la aplicación ofrece una interfaz renovada con **Material UI** y animaciones fluidas donde el usuario alumno puede explorar el catálogo paginado de palas, consultar la plantilla de entrenadores, visualizar las pistas disponibles junto con su ubicación en mapa interactivo y gestionar tanto sus reservas (partidos y entrenamientos) como su perfil personal, que incluye una gráfica de evolución de su nivel técnico. Por su parte, los entrenadores disponen de un panel por secciones para gestionar sus clases y evaluar el desempeño de los alumnos, recalculando su nivel de forma asimétrica. El administrador cuenta con control CRUD completo sobre pistas (incluyendo coordenadas geográficas), palas, entrenadores y usuarios (con filtrado por rol), además de la supervisión global de reservas.

> 🚀 **Estado del proyecto:** Versión **0.2** funcional desplegable mediante contenedores Docker, con arquitectura SPA desacoplada, control de concurrencia en reservas y pipelines automatizados de CI/CD.

## 🎥 Vídeo de la Versión 0.1
En el siguiente enlace se puede encontrar el vídeo que muestran las funcionalidades principales actuales, diferenciadas por los roles de usuario:

[VÍDEO YoSoyTuPadel Versión 0.1](https://urjc-my.sharepoint.com/:v:/r/personal/v_candel_2020_alumnos_urjc_es/_layouts/15/stream.aspx?id=%2Fpersonal%2Fv%5Fcandel%5F2020%5Falumnos%5Furjc%5Fes%2FDocuments%2FEscritorio%2FURJC%2FTFG%2Fvideos%2FVideo%2Dv%2D0%2D1%2Emp4&share=cQoNsGeTuRSfQKf91wIG6jj1EgUCi2M3ho0hEdTc%5FuGKY1cEjw)


## 📸 Capturas de Pantallas Principales (v0.2)
* Vista principal o Menú:
  <img width="1113" height="906" alt="image" src="https://github.com/user-attachments/assets/4db8ca8a-f5a8-4a31-a2d2-4b124ade6c73" />



* Catálogo de Palas:
  
  <img width="1131" height="922" alt="image" src="https://github.com/user-attachments/assets/60983b89-b63b-43cb-8ecb-5235067d92eb" />



* Catálogo de Entrenadores

  <img width="1097" height="926" alt="image" src="https://github.com/user-attachments/assets/408070e9-841d-4537-b3f3-813035c51de4" />


  
* Catálogo de Pistas

  <img width="1231" height="922" alt="image" src="https://github.com/user-attachments/assets/79f47f99-32bc-4b70-8ffd-fed5d112fc45" />


* Perfil de usuario

  <img width="802" height="923" alt="image" src="https://github.com/user-attachments/assets/f63e7c84-707c-499c-ad59-da3e273b69d7" />


* Panel "Mis Reservas" de un usuario

  <img width="1217" height="911" alt="image" src="https://github.com/user-attachments/assets/6e6b62f6-7269-4b9c-b8d8-0fe30b81f813" />


* Panel de administración de un administrador (Usuarios)

  <img width="1295" height="917" alt="image" src="https://github.com/user-attachments/assets/1c32713b-1e08-4f03-ac7d-874c35bb7ecb" />


* Panel de administración de un administrador (Reservas)

  <img width="1280" height="915" alt="image" src="https://github.com/user-attachments/assets/2b876d44-9655-4029-bd2e-a931488c561f" />


## ✨ Novedades Implementadas en la Versión 0.2
* **Nivelación Inicial en el Registro:** Comprobación en tiempo real de disponibilidad de correo y apodo (`GET /api/v1/users/availability`) y cuestionario interactivo de cinco preguntas que calcula el nivel de partida del nuevo alumno.
* **Evaluación de Entrenamientos y Progresión:** Los entrenadores y administradores pueden evaluar las sesiones completadas (`PATCH /api/v1/bookings/{id}/evaluation`), actualizando el nivel del alumno de forma asimétrica entre `0` y `5` y reflejándolo en una gráfica interactiva (**Recharts**) en su perfil.
* **Mapas Interactivos de Pistas:** Geolocalización de cada pista mediante coordenadas configurables desde administración y visualización en mapas interactivos con **Leaflet / React-Leaflet** y **OpenStreetMap**.
* **Rediseño Integral con Material UI y Control de Concurrencia:** Migración completa de la interfaz a **Material UI** y **Framer Motion**, renovación silenciosa de sesión ante expiración de token (`401`), vistas dedicadas para errores (`403`, `500`) y bloqueos pesimistas en base de datos para impedir reservas simultáneas solapadas.

## 🔮 Próximas Funcionalidades (Versión 1.0)
Para la siguiente versión se abordará la funcionalidad avanzada pendiente:
* **Sistema de Filtrado de Pistas (Funcionalidad Avanzada):** Implementación de un filtro de búsqueda dinámico en el catálogo de pistas que permita filtrar las instalaciones en tiempo real según criterios como el precio, la modalidad (`INDOOR` o `OUTDOOR`) y el tipo de superficie (`GLASS` o `WALL`).


## 🛠️ Stack Tecnológico
El desarrollo técnico se aborda bajo una arquitectura moderna SPA desacoplada:
* **Frontend:** React, TypeScript, Vite, Node.js, Material UI (MUI), Framer Motion, Leaflet / React-Leaflet, Recharts
* **Backend:** Java 21, Spring Boot 4.0.7 (API REST monolítica)
* **Base de Datos:** MySQL
* **Infraestructura:** Docker y Docker Compose
* **Calidad y CI/CD:** GitHub Actions, JUnit 5, Vitest, Testcontainers, SonarCloud


## 🤖 Uso de Herramientas de IA
Durante el desarrollo del proyecto se han utilizado herramientas de IA (**GitHub Copilot** integrado en IntelliJ IDEA y **Google Gemini**) como apoyo técnico bajo revisión y control manual:
* **Desarrollo y Arquitectura:** Resolución de dudas conceptuales (bloqueos pesimistas en JPA, cookies JWT/CORS), consultas puntuales de sintaxis en Material UI, `Leaflet` y `Recharts`, y autocompletado de código repetitivo.
* **Pruebas e Infraestructura:** Interpretación de trazas de error en `Docker`, `Testcontainers`, `Vitest` y `GitHub Actions`, así como sugerencia de casos de validación repetitivos a partir de tests existentes.
* **Documentación:** Generación de plantillas en Markdown y revisión de coherencia técnica.

Para consultar ejemplos concretos y el detalle de uso de cada herramienta, puedes verlo en [AI_USAGE.md](./docs/AI_USAGE.md).

## 🌐 Despliegue en Producción

La aplicación está desplegada en **Railway** ejecutando la imagen Docker publicada en DockerHub junto con una base de datos **MySQL** gestionada:

- **URL de la aplicación:** https://yosoytupadel.up.railway.app/
- **Imagen Docker:** `vcandel/yosoytupadel:0.2` (o `:latest`)

### Credenciales de prueba
Al arrancar con `APP_LOAD_SAMPLE_DATA=true`, la base de datos se inicializa con datos de ejemplo para probar los distintos roles de la plataforma:

| Rol | Correo electrónico | Contraseña |
| :--- | :--- | :--- |
| **Administrador** | admin@yosoytupadel.com | admin |
| **Entrenador** | coach@yosoytupadel.com | coach|
| **Usuario** | victor@alumno.com | pass |

---

## 🗂️ Índice de Documentación

Toda la documentación técnica y el proceso de desarrollo del proyecto se encuentra dividida en la carpeta `/docs`:

1. [Información del Proyecto y Autores](./docs/informacion-proyecto.md)
2. [Objetivos del Sistema](./docs/objetivos.md)
3. [Análisis y Entidades](./docs/analisis.md)
4. [Funcionalidades y Roles de Usuario](./docs/funcionalidades.md)
5. [Guía de Desarrollo y Arquitectura](./docs/guia-desarrollo.md)
6. [Proceso de Desarrollo y Calidad (CI/CD)](./docs/proceso-desarrollo.md)
7. [Ejecución y Despliegue de la Aplicación](./docs/ejecucion.md)

