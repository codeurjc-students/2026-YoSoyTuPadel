export interface LevelingOption {
    score: number;
    label: string;
}

export interface LevelingQuestion {
    id: string;
    title: string;
    options: LevelingOption[];
}

const createQuestion = (id: string, title: string, labels: string[]): LevelingQuestion => ({
    id,
    title,
    options: labels.map((label, score) => ({ score, label })),
});

export const INITIAL_LEVELING_QUESTIONS: LevelingQuestion[] = [
    createQuestion('experience', '¿Cuál es tu experiencia y frecuencia de juego?', [
        'He jugado muy pocas veces (1 o 2 partidos sueltos).',
        'Juego de forma ocasional (1 o 2 veces al mes) partidos informales.',
        'Juego con regularidad (al menos 1 vez por semana) partidos amistosos.',
        'Juego varias veces por semana y participo en pozos, ligas locales o torneos amateur.',
        'Compito habitualmente en ligas federadas o torneos amateur de nivel medio-alto.',
    ]),
    createQuestion('groundstrokes', '¿Cómo son tus golpes de fondo (derecha y revés)?', [
        'Me cuesta golpear la bola correctamente y mantener un peloteo.',
        'Devuelvo bolas lentas y centradas, pero fallo con frecuencia cuando el rival acelera.',
        'Mantengo peloteos estables y empiezo a dirigir la bola hacia los lados o al centro.',
        'Controlo dirección, profundidad y globos defensivos con comodidad.',
        'Domino todo tipo de golpeos bajo presión para construir el punto desde atrás.',
    ]),
    createQuestion('walls', '¿Cómo te desenvuelves en el juego con paredes?', [
        'No sé calcular el bote en la pared y no me coordino muy bien cuando la bola pasa.',
        'Devuelvo rebotes sencillos de pared de fondo si la bola viene despacio y frontal.',
        'Defiendo bien la pared de fondo y empiezo a resolver rebotes en pared lateral.',
        'Resuelvo dobles paredes, giros y bajadas de pared devolviéndola de forma exitosa.',
        'Leo cualquier rebote de forma natural y ejecuto bajadas de pared agresivas.',
    ]),
    createQuestion('net', '¿Cuál es tu dominio en la red?', [
        'Evito subir a la red y no domino el golpe de volea.',
        'Subo a la red en ocasiones, pero voleo sin control ni profundidad.',
        'Mantengo la posición en la red con voleas básicas y devuelvo globos con bandejas.',
        'Voleo con determinación, uso la bandeja para no perder la red y remato bolas claras.',
        'Domino volea agresiva, bandeja, víbora y remate para definir los puntos.',
    ]),
    createQuestion('tactics', '¿Cómo vas de saque, resto y posicionamiento?', [
        'Desconozco las reglas de posicionamiento y cubro mi lado sin mucha coordinación.',
        'Saco y resto con seguridad básica, pero me cuesta coordinar cuándo subir o bajar.',
        'Subo a la red tras el saque y mantengo la posición en paralelo con mi compañero.',
        'Resto con intención, cubro huecos y elijo bien cuándo atacar o defender.',
        'Adapto la táctica según los rivales, varío direcciones y velocidades de saque.',
    ]),
];