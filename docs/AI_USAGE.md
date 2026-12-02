# Uso de herramientas de IA

Este documento recoge de forma general el uso que se ha dado a distintas herramientas de inteligencia artificial durante el desarrollo de **YoSoyTuPadel**.

Las herramientas de IA se han empleado como apoyo habitual a lo largo del proyecto para agilizar el desarrollo, resolver dudas técnicas, interpretar trazas de error, refactorizar código repetitivo y revisar la documentación, revisando y probando sus propuestas antes de incorporarlas al repositorio.

---

* **Objetivo:** Estructuración y revisión de formato en la documentación.
* **Herramienta:** Google Gemini (vía web).
* **Modelo concreto:** Gemini 3.1 Pro y Gemini 4 Hydrogen.
* **Cómo ha sido usada:** Se utilizó de forma general como asistente de formateo en Markdown para estructurar tablas y listas en los ficheros de `/docs` sin errores de sintaxis, así como para contrastar que los endpoints documentados coincidieran con los implementados en el backend y en la colección de Postman.

---

* **Objetivo:** Consulta y aplicación de bloqueos pesimistas en JPA para evitar reservas solapadas.
* **Herramienta:** Google Gemini (vía web).
* **Modelo concreto:** Gemini 3.1 Pro.
* **Cómo ha sido usada:** Para implementar el control de concurrencia en las reservas de pistas y entrenadores, se consultó cómo gestiona Spring Data JPA los bloqueos a nivel de fila en MySQL y las diferencias entre bloqueo optimista y pesimista (`@Lock(LockModeType.PESSIMISTIC_WRITE)`), apoyándose en sus explicaciones para configurar las consultas de repositorio y la gestión transaccional.

---

* **Objetivo:** Diagnóstico y resolución de errores de CORS y cookies JWT entre Vite y Spring Boot.
* **Herramienta:** Chat de GitHub Copilot en IntelliJ IDEA.
* **Modelo concreto:** GitHub Copilot.
* **Cómo ha sido usada:** Al conectar el cliente React con el servidor backend en desarrollo, el navegador bloqueaba las peticiones autenticadas por política CORS y no conservaba las cookies `HttpOnly`. Se compartió el error de consola para identificar el origen del problema y ajustar tanto `vite.config.ts` como la configuración de Spring Security.

---

* **Objetivo:** Apoyo en la migración a Material UI e integración de mapas, gráficas y previsualización de imágenes.
* **Herramienta:** Google Gemini (vía web) y Chat de GitHub Copilot.
* **Modelo concreto:** Gemini 4 Hydrogen / GitHub Copilot.
* **Cómo ha sido usada:** Se utilizó como guía de consulta durante el desarrollo del frontend para agilizar tareas concretas, como elegir una librería ligera para la gráfica de progresión de nivel (`recharts`), gestionar la previsualización local de imágenes antes de enviarlas mediante `FormData` (`URL.createObjectURL`) y resolver dudas de sintaxis con propiedades `sx` en Material UI o la configuración de marcadores en `react-leaflet`.

---

* **Objetivo:** Autocompletado de código repetitivo y generación de casos de prueba de validación.
* **Herramienta:** GitHub Copilot integrado en IntelliJ IDEA.
* **Modelo concreto:** GitHub Copilot.
* **Cómo ha sido usada:** Se utilizó el autocompletado en línea para agilizar código repetitivo como DTOs, constructores y datos de prueba. En el apartado de testing, a partir de un primer caso de prueba de validación o de controlador, se empleó para generar variantes análogas de campos inválidos y respuestas de error HTTP, ajustando posteriormente las aserciones necesarias.

---

* **Objetivo:** Depuración de errores en pruebas automáticas (`Testcontainers`, `Vitest`) y contenedores Docker.
* **Herramienta:** Google Gemini (vía web) y Chat de GitHub Copilot.
* **Modelo concreto:** Gemini 3.1 Pro / Gemini 4 Hydrogen.
* **Cómo ha sido usada:** Se analizaron logs de error de terminal para diagnosticar fallos de entorno, como problemas de arranque de `MySQL` en `docker-compose.yml` (ajuste de `healthcheck`), errores de contexto de `React Router` en pruebas unitarias de `Vitest` o fallos por tiempos de espera al ejecutar las pruebas en los workflows de GitHub Actions.

## Experiencia y valoración final

En general, el uso de herramientas de IA ha sido muy positivo y ha permitido ahorrar bastante tiempo, especialmente a la hora de entender trazas de error, desbloquear problemas de configuración, evitar código repetitivo y generar casos de prueba.

Sin embargo, la experiencia también demuestra que la IA no está exenta de errores. En varias ocasiones ha sugerido métodos o configuraciones de versiones antiguas de librerías (como con Material UI) que no compilaban directamente, ha pasado por alto detalles del contexto del proyecto o ha propuesto soluciones demasiado complejas para problemas sencillos. Por ello, aunque es una herramienta de gran ayuda en el día a día, resulta imprescindible revisar, comprender y probar siempre lo que genera o responde antes de darlo por válido.