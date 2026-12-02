# Análisis y Entidades

## Entidades de la aplicación


> 💡 En esta sección se definen conceptualmente las entidades y las acciones que pueden realizar. Para consultar los atributos detallados, tipos de datos y el esquema relacional definitivo implementado en base de datos, véase la sección [Modelo del Dominio en la sección de Arquitectura](./guia-desarrollo.md#modelo-del-dominio).


| Entidad | Descripción | Acciones |
| :--- | :--- | :--- |
| **User (Usuario)** | Almacena toda la información sobre un usuario específico en la plataforma, podrá hacer y cancelar reservas y alquilar palas. Puede ser de los siguientes tipos: Usuario no registrado, Alumno, Entrenador o Administrador | - Registrarse con nivelación inicial <br> - Iniciar sesión<br>- Cerrar sesión<br>- Editar perfil<br>- Eliminar usuario <br>- Ver progresión de nivel (clientes)  <br>- Crear usuarios entrenadores (admin) |
| **Racket (Pala)** | Representa las palas de la academia disponibles para alquiler, opcionalmente, el usuario puede llevar su propia pala también. (Tanto para reserva de pista como para entrenamientos)| - Alquilar pala<br>- Ver detalles <br>- Devolver pala <br>- Ver stock disponible <br> Para el admin :<br> - Editar detalles<br>- Eliminar pala  |
| **Court (Pista)** | Representa las instalaciones físicas de las pistas de pádel en el club. | - Ver detalles <br> - Ver ubicación <br> Para el admin :<br> - Crear pista<br>- Eliminar pista<br>- Editar pista (incluidas coordenadas geográficas)|
| **Booking (Reserva)** | Vincula a un usuario alumno a una pista o entrenador en una fecha y un intervalo de tiempo concretos. | - Crear reserva<br>- Cancelar reserva   <br> Para un entrenador :<br> - Evaluar entrenamiento con alumno|

### Diagrama conceptual inicial

<img width="920" height="573" alt="DiagramaDeClasesInicial" src="https://github.com/user-attachments/assets/bd4d9a4f-d187-4469-ba4e-02d63e52b1a4" />

## 🖼️ Imágenes

La aplicación gestiona imágenes binarias asociadas a usuarios, entrenadores y palas para personalizar la interfaz:
* Los usuarios alumnos pueden subir, reemplazar o eliminar su foto de perfil desde su panel personal.
* Los entrenadores cuentan con fotografía de perfil (cargada por el administrador en el alta mediante `multipart/form-data` y editable posteriormente), visible para los alumnos al explorar el catálogo de entrenadores.
* Cada entidad pala incluye una fotografía en el catálogo gestionada por el administrador para que los alumnos identifiquen el modelo exacto que van a alquilar.


## 📈 Gráficos

* **Gráficos de líneas (Recharts):** Cada usuario alumno dispone en su perfil de una gráfica interactiva de progresión de nivel obtenida desde `GET /api/v1/users/{id}/progression`. La curva refleja su nivel inicial tras el cuestionario de registro y su evolución (acotada entre `0` y `5`) tras cada entrenamiento evaluado por un entrenador mediante un cálculo de progresión asimétrica.

## 🛠️ Tecnologías complementarias

* **Integración de Mapas (Leaflet / React-Leaflet y OpenStreetMap):** En la vista de detalle de cada pista se integra un mapa interactivo basado en teselas de OpenStreetMap que posiciona geográficamente la instalación mediante marcadores personalizados a partir de las coordenadas (`latitude` y `longitude`) configuradas desde el panel de administración.

## 🤖 Algoritmo o consulta avanzada

El usuario podrá filtrar a su gusto las pistas que le aparecen en el catálogo de pistas, ya sea por precio, tipo, tipo de paredes mediante un filtrado dinámico multicriterio en tiempo real.

> La consulta avanzada no se ha implementado todavía, ya que pertenece a la versión **1.0** de la aplicación, que se encuentra en desarrollo.