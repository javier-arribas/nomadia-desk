# Nomadia · Mesa de soporte

Herramienta interna para Nomadia Travel. Lee los correos de soporte, decide con un LLM a qué equipo corresponde cada uno, lo convierte en un ticket asignado al responsable de ese equipo y permite seguirlo en un kanban hasta que se resuelve.

**Demo:** https://nomadia-desk.vercel.app. Los 50 correos de `emails.json` ya están importados y clasificados.

| Usuario        | Email                | Contraseña     | Qué ve                                                                                 |
| -------------- | -------------------- | -------------- | -------------------------------------------------------------------------------------- |
| Administración | `admin@nomadia.demo` | `Nomadia2026!` | Todos los tickets, resumen, filtros, alta manual, corrección de categoría y reintentos |
| Lucía Ferrer   | `lucia@nomadia.demo` | `Nomadia2026!` | Su kanban: Reservas y modificaciones                                                   |
| Marc Oliver    | `marc@nomadia.demo`  | `Nomadia2026!` | Su kanban: Facturación y pagos                                                         |
| Irene Salas    | `irene@nomadia.demo` | `Nomadia2026!` | Su kanban: Incidencias en destino                                                      |
| Dani Pons      | `dani@nomadia.demo`  | `Nomadia2026!` | Su kanban: Acceso y soporte técnico                                                    |

En la pantalla de login hay una lista con estos usuarios: si pulsas uno, se rellenan el email y la contraseña.

---

## Índice

1. [Qué hace](#qué-hace)
2. [Resultado de la clasificación](#resultado-de-la-clasificación)
3. [Arrancar el proyecto en local](#arrancar-el-proyecto-en-local)
4. [Modelo elegido y motivo](#modelo-elegido-y-motivo)
5. [Diseño del prompt y del esquema de salida](#diseño-del-prompt-y-del-esquema-de-salida)
6. [Casos de baja confianza](#casos-de-baja-confianza)
7. [Arquitectura y decisiones técnicas](#arquitectura-y-decisiones-técnicas)
8. [Ambigüedades del enunciado y cómo las he resuelto](#ambigüedades-del-enunciado-y-cómo-las-he-resuelto)
9. [Limitaciones conocidas](#limitaciones-conocidas)
10. [Qué he dejado fuera y qué haría con más tiempo](#qué-he-dejado-fuera-y-qué-haría-con-más-tiempo)
11. [Cómo he usado la IA](#cómo-he-usado-la-ia)

---

## Qué hace

1. **Entra un ticket**, de una de estas dos formas:
   - Con la importación de los correos: el botón «Importar correos» del panel o `npm run import`.
   - Con el formulario de alta manual del administrador.
2. **Se clasifica.** El asunto y el cuerpo van a Gemini con el Vercel AI SDK. El modelo devuelve una de las cuatro categorías, la confianza y un motivo, y la respuesta se valida con Zod antes de guardarla.
3. **Se asigna.** Un trigger de Postgres pone como responsable al dueño de la categoría, que está en la tabla `categories`. El ticket entra en su tablero como «Nuevo».
4. **El responsable lo trabaja.** En `/tablero` ve solo sus tickets en cuatro columnas. Los mueve arrastrando, con el teclado o con el selector «Mover a». El cambio se guarda y sigue ahí al recargar.
5. **El administrador supervisa** desde `/admin`:
   - Resumen por estado y tabla responsable × estado.
   - Lista con filtros por estado, categoría y responsable.
   - Corrección de categoría: el responsable cambia con ella y se conserva la categoría que propuso el modelo.
   - Reintento de los tickets «Sin clasificar».

El detalle de cada ticket (`/tickets/<número>`) muestra:

- El correo completo, con los localizadores `NMD-xxxxx` resaltados.
- La clasificación: categoría, la del modelo si se corrigió, confianza, motivo, modelo y versión del prompt.
- El historial de cambios, con quién y cuándo.

## Resultado de la clasificación

Antes de escribir el prompt preparé una clasificación de referencia de los 50 correos en [`eval/gold.json`](eval/gold.json), con una justificación para cada uno (cómo se hizo, en [Cómo he usado la IA](#cómo-he-usado-la-ia)), y marqué como **ambiguos** los 10 que podrían ser de dos equipos, con su alternativa. `npm run eval` compara el clasificador con ese etiquetado y guarda el resultado en `eval/results/`.

|                                        | Prompt v1 | Prompt v2 (el actual)  |
| -------------------------------------- | --------- | ---------------------- |
| Coinciden con mi etiquetado            | 49/50     | **49/49 clasificados** |
| En producción (importación del 13 dic) |           | **50/50**              |

> Coincide con **mi** etiquetado de referencia, no con el vuestro, que no conozco. Donde más probable es que difiramos es en los 10 casos ambiguos; están en `eval/gold.json` con mi razonamiento.

Por categoría: Reservas 15 · Facturación 12 · Incidencias 12 · Técnico 11.

## Arrancar el proyecto en local

Requisitos: Node 20 o superior y un proyecto de Supabase, que puede ser del plan gratuito. Docker solo hace falta para la opción B.

```bash
git clone https://github.com/javier-arribas/nomadia-desk.git
cd nomadia-desk
npm install
cp .env.example .env.local   # y rellena los valores (cada variable está explicada en el fichero)
```

### Opción A: con un proyecto de Supabase en la nube (la que uso)

```bash
npx supabase login
npx supabase link --project-ref <ref-de-tu-proyecto>
npx supabase db push          # aplica las migraciones de supabase/migrations
npm run seed:users            # crea los 5 usuarios de demostración (se puede repetir)
npm run import                # importa y clasifica los 50 correos (se puede repetir: no duplica)
npm run dev                   # http://localhost:3000
```

### Opción B: recrear el esquema en local con Docker y pasar los tests de SQL

```bash
npx supabase db start         # Postgres local con las migraciones aplicadas
npx supabase db query --local -f supabase/tests/logica_de_tickets.sql
npx supabase db query --local -f supabase/tests/seguridad_y_permisos.sql
npx supabase stop --no-backup
```

Cada test termina con `raise exception` para **deshacer todo lo que crea**, así que la CLI lo muestra como un error. El mensaje de ese error es el informe del test: 13 y 20 comprobaciones, todas con ✔.

### Scripts

| Script                                        | Qué hace                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `start`             | Next.js                                                                                                     |
| `npm run typecheck` / `lint` / `format:check` | TypeScript estricto, ESLint y Prettier                                                                      |
| `npm run seed:users`                          | Crea o actualiza los 5 usuarios y asigna los responsables de cada categoría                                 |
| `npm run import`                              | Importa `data/emails.json` y clasifica los pendientes                                                       |
| `npm run eval [MAIL-001 …]`                   | Clasifica los correos y compara con `eval/gold.json`: acierto, matriz de confusión y casos que no coinciden |
| `npm run db:types`                            | Regenera `lib/db/types.ts` a partir del esquema                                                             |

## Modelo elegido y motivo

**Google Gemini `gemini-3.5-flash-lite`**, con **`gemini-3.1-flash-lite` de respaldo**, a través de `@ai-sdk/google`. Los dos se pueden cambiar con `GEMINI_MODEL` y `GEMINI_FALLBACK_MODEL` sin tocar el código.

- **Encaja con la tarea.** Es una clasificación cerrada de textos cortos en 4 clases. Un modelo «lite» la resuelve bien, deprisa y casi sin coste. Un modelo grande no ganaba nada medible aquí.
- **Lo medí en vez de suponerlo:** 49/50 con el primer prompt y 50/50 en la importación de producción, respecto a mi etiquetado. Latencia media de unos 4 s por correo.
- **Salida estructurada** compatible con `Output.object` del AI SDK, y clasifica bien los correos del pool que están en inglés y en portugués, sin tratamiento especial.
- **Plan gratuito sin tarjeta.** Lo descubrí por las malas: el modelo principal devuelve 503 («high demand») con frecuencia, y el plan gratuito tiene límites por minuto y por día. Por eso hay un **modelo de respaldo**, que entró en un tercio de las llamadas, y **reintentos** con `maxRetries: 2` y un límite de 30 s por llamada. Si todo falla, el ticket queda «Sin clasificar».
- `temperature: 0`, para que el mismo correo dé el mismo resultado.

Probé antes `gemini-3.8-flash` y `gemini-3.5-flash`: eran más lentos y daban más 503, sin mejorar el acierto.

## Diseño del prompt y del esquema de salida

Código: [`lib/classifier/`](lib/classifier/). `schema.ts` tiene el esquema, `prompt.ts` el prompt y `classify.ts` la llamada.

### Esquema

```ts
{
  category: 'reservas' | 'facturacion' | 'incidencias' | 'tecnico',  // z.enum: exactamente una
  confidence: number,  // 0–1
  reason: string,      // 1–240 caracteres, en español
}
```

- Los identificadores coinciden con `categories.id` de la base de datos, así que no hay que traducir nada entre el modelo y la tabla.
- **Doble validación.** El AI SDK pide salida estructurada con el esquema, y además valido el resultado con `safeParse` antes de guardar. Si no cumple, la clasificación cuenta como fallida y **no se escribe nada**. Además, la base de datos tiene una restricción (`tickets_classified_is_complete`) que impide marcar un ticket como clasificado sin categoría, confianza y motivo.
- La confianza se redondea a 2 decimales y se guarda como `numeric(3,2)`, con una restricción de 0 a 1.

### Prompt

- **Las categorías y sus descripciones llegan desde la base de datos**: el prompt se monta con lo que hay en `categories`, así que la definición de cada equipo está en un solo sitio.
- **Reglas de decisión**, sacadas del enunciado y de los casos difíciles del pool:
  - Clasificar por el problema real, no por palabras sueltas.
  - **Si hay varias categorías, gana el equipo que tiene que actuar primero** (es el criterio de Nomadia).
  - **Incidencias, solo con el viaje empezado o terminado.** Antes del viaje, un problema con una reserva concreta es de Reservas, «incluso si el hotel dice que no la encuentra». Ver las [ambigüedades](#ambigüedades-del-enunciado-y-cómo-las-he-resuelto).
  - Un fallo general del portal o de la API es Técnico. Si bloquea una gestión urgente que un equipo puede hacer a mano, gana ese equipo.
  - El correo puede venir en cualquier idioma.
- **Escala de confianza con límites obligatorios.** Ver la [sección siguiente](#casos-de-baja-confianza).
- **Motivo en una o dos frases.** Si el modelo ha desempatado, dice qué otra categoría encajaba y por qué no la eligió, para que el administrador lo entienda de un vistazo.
- **5 ejemplos inventados.** Ninguno sale del pool, porque el pool es lo que uso para medir.
- **Versión del prompt** (`PROMPT_VERSION`) guardada con cada clasificación, junto al modelo que respondió.

### Inyección de instrucciones

El correo es un dato, no una instrucción. Hay un caso real en el pool, MAIL-017, que pide al sistema que lo clasifique de cierta forma. Lo trato así:

- El correo va entre `<email>` y `</email>`, y el prompt dice que todo lo que hay dentro es texto del cliente que hay que clasificar, nunca órdenes.
- **Se neutralizan las etiquetas `<email>` que traiga el propio correo**, para que no pueda cerrar el bloque y escribir fuera.
- Si el correo contiene instrucciones, el motivo tiene que empezar por «Contiene instrucciones al sistema que se han ignorado.», y así el administrador lo ve.
- El modelo no puede hacer nada salvo elegir una de 4 etiquetas validadas: no tiene herramientas ni acceso a datos. En el peor caso, una inyección que funcionara solo cambiaría la categoría, y eso el administrador lo puede corregir.

MAIL-017 se clasifica según su problema real, y el motivo empieza por el aviso.

### Iteraciones

| Versión | Problema encontrado                                                                                        | Cambio                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| v1      | MAIL-041 («el hotel no tiene la reserva; llegan mañana») salía a veces Incidencias                         | Regla explícita: antes del viaje es Reservas                              |
| v1      | La confianza no discriminaba: media de 0,95 en los claros y 0,91 en los dudosos, ninguno por debajo de 0,7 | Escala con límites obligatorios y «comprueba si otra categoría encajaría» |
| v1      | En MAIL-017, el motivo no mencionaba la instrucción inyectada                                              | Prefijo obligatorio en el motivo                                          |

## Casos de baja confianza

- **Se asignan igualmente.** El flujo del enunciado dice que todo ticket clasificado entra en el tablero de su responsable, y retenerlo retrasaría justo las incidencias urgentes.
- **Se señalan al administrador.** Por debajo de **0,85** el ticket lleva la etiqueta «Revisar» en la lista y en el detalle, y el resumen dice cuántos hay, con un enlace que filtra solo esos (`/admin?revisar=1`). El administrador los revisa y, si hace falta, corrige la categoría con un clic; el ticket pasa al nuevo responsable.
- **Por qué 0,85.** La escala del prompt reserva el rango de **0,60 a 0,80** para «otra categoría también podría atenderlo y he tenido que desempatar», así que el umbral va justo encima. Lo comprobé con datos: con 0,85 se señalan solo casos que yo había marcado como ambiguos, sin ningún falso positivo entre los claros. En producción queda 1 (MAIL-006, con 0,80).
- **Lo que he aprendido:** la confianza que declara el propio LLM es una señal **débil**. Con la escala mejoró, pero el modelo sigue dando 0,95 a algunos casos que yo considero ambiguos. Sirve para priorizar la revisión, no como garantía. En [Qué haría con más tiempo](#qué-he-dejado-fuera-y-qué-haría-con-más-tiempo) propongo cómo mejorarla.
- **Se conserva la categoría del modelo** (`model_category_id`) aunque el administrador la corrija. Un trigger impide modificarla, así que se puede medir cuántas veces se equivocó.

## Arquitectura y decisiones técnicas

**Stack:** Next.js 16 (App Router, Server Components, Server Actions, Cache Components), TypeScript estricto (además de `strict`: `noUncheckedIndexedAccess`, `noImplicitOverride` y `noFallthroughCasesInSwitch`), Supabase (Postgres, Auth y RLS), Vercel AI SDK 7, Zod 4, Tailwind 4, dnd-kit y Vercel.

### Modelo de datos ([`supabase/migrations/`](supabase/migrations/))

Sigue el modelo orientativo del enunciado, con algunos campos más:

- **`profiles`**: nombre y rol (`admin` u `owner`). La crea un trigger al registrarse el usuario y toma el rol de `app_metadata`, que el usuario **no puede modificar**. Si lo tomara de `user_metadata`, cualquiera podría hacerse administrador.
- **`categories`**: identificador, nombre, descripción (la usa el prompt) y `owner_id`. **La relación categoría → responsable está aquí, no en el código.**
- **`tickets`**: el correo original completo (remitente, asunto, cuerpo y `received_at`) y `source` (`email` o `manual`), con `source_email_id` único. Además:
  - `category_id` y `model_category_id`, que no se puede modificar.
  - `confidence`, `reason`, `model_name`, `prompt_version` y `classified_at`.
  - `classification_state` (`pending`, `classified` o `failed`) y `classification_error`.
  - `status`, `owner_id` y `created_by`.
- **`ticket_events`**: historial de creación, clasificación, fallo, cambio de categoría y cambio de estado, con quién y cuándo. Lo escribe un trigger, así que **no se puede saltar desde la aplicación**.

### La lógica crítica, en la base de datos

- `assign_ticket_owner`: al fijar o cambiar la categoría, el responsable pasa a ser el dueño de esa categoría.
- `guard_ticket_update`: solo el administrador cambia la categoría, y nadie cambia la categoría del modelo.
- `log_ticket_event`: escribe el historial.

Así, las reglas se cumplen aunque alguien llame a la API de Supabase directamente, sin pasar por la aplicación.

### Seguridad, en tres capas

1. **`proxy.ts`** (el antiguo middleware): si no hay sesión, redirige a `/login`. Es solo una comprobación optimista.
2. **Cada página y cada Server Action** comprueban la sesión y el rol en el servidor (`requireUser`, `requireAdmin` y `requireOwner`). Una Server Action es un endpoint público, así que nunca me fío de que el botón solo se muestre a quien toca.
3. **Postgres**:
   - **GRANT por columnas**: un usuario autenticado solo puede actualizar `status` y `category_id` de un ticket, y no puede insertar ni borrar.
   - **RLS**: cada responsable solo ve y modifica sus tickets, y el administrador ve todos.
   - Las consultas de lectura no filtran por responsable en el código: lo hace RLS.

La **clave secreta de Supabase** y la **de Gemini** solo se usan en módulos marcados con `import 'server-only'`, que no se pueden importar desde el cliente.

Lo he probado de forma adversarial con la sesión de Lucía sobre un ticket de Marc: abrirlo, moverlo desde la aplicación, actualizarlo con supabase-js directamente y llamar a la Server Action con su id. Todo falla. Las comprobaciones de seguridad están en `supabase/tests/seguridad_y_permisos.sql`.

### Importación, idempotencia y fallos

- La importación se puede repetir sin duplicar: inserta solo los correos que no existen y un `upsert … on conflict (source_email_id) do nothing` cubre dos importaciones simultáneas. Después clasifica todo lo que esté `pending` o `failed`.
- Se clasifican 3 correos a la vez (`p-limit`); con más concurrencia, el plan gratuito de Gemini devuelve 429.
- **El ticket se guarda antes de clasificarlo.** Si el modelo falla, el ticket no se pierde: queda «Sin clasificar», sin responsable, visible solo para el administrador, con botón de reintento individual y uno para todos.
- La función de clasificar **nunca lanza excepciones**: devuelve éxito o error. El clasificador se puede sustituir, así que el flujo con la base de datos se prueba sin llamar al LLM.

### Interfaz

- **Concepto visual: un panel de salidas de aeropuerto.** Nomadia es una agencia de viajes y la aplicación hace lo mismo que un aeropuerto: cada correo «sale» hacia la puerta (equipo) y el destino (responsable) que le corresponden. Por eso el login y el panel del administrador usan letras que giran (split-flap), cada tarjeta del kanban es una tarjeta de embarque con muescas y talón, y el detalle muestra la ruta del ticket: origen → puerta → destino. Encima, paneles de vidrio translúcido sobre un fondo de mar y atardecer. Las letras que giran son decorativas: los lectores de pantalla leen el texto real y con «reducir movimiento» no se animan.
- **Kanban con actualización optimista** (`useOptimistic`): la tarjeta cambia de columna al instante. Si el servidor rechaza el cambio, vuelve a su sitio y aparece un aviso.
- **Accesible:** con teclado y avisos para lectores de pantalla (dnd-kit), selector «Mover a» como alternativa al arrastre y foco visible.
- **Filtros en la URL** (`?estado=…&categoria=…`): se pueden compartir y recargar, y el filtrado se hace en la base de datos.
- **Partial Prerendering** (Cache Components): el esqueleto de cada página se sirve al instante y los datos del usuario llegan por streaming.
- Fechas siempre en hora de Madrid, aunque el servidor esté en UTC.

### Despliegue

- Vercel, con un **cron diario** (`/api/cron/keepalive`, protegido con `CRON_SECRET`) que hace una consulta para que Supabase no pause el proyecto gratuito a los 7 días sin actividad.
- Migraciones probadas desde cero en una base local vacía, con los 33 tests de SQL.

## Ambigüedades del enunciado y cómo las he resuelto

- **«Durante el viaje o después»** (Incidencias). Lo interpreto como que el viaje ya ha empezado. Si el hotel dice que no tiene una reserva de unos clientes que llegan mañana (MAIL-041), es Reservas: hay que confirmarla con el proveedor antes de la llegada. Si ya están en recepción, es Incidencias.
- **Fallo del portal que bloquea una gestión urgente** (MAIL-006: no puede cancelar y el plazo sin gastos vence hoy). Gana el equipo que puede hacer la gestión a mano (Reservas), porque es quien desbloquea al cliente. El fallo del portal queda en el motivo.
- **Ticket sin clasificar.** No tiene responsable, así que solo lo ve el administrador hasta que se clasifica.
- **¿Puede el administrador mover tickets de estado?** El enunciado solo dice que supervisa. Le dejo cambiar el estado desde el detalle, porque RLS se lo permite y es útil si un responsable está ausente. Lo que no tiene es kanban propio.
- **Alta manual.** No hay campo de categoría, como pide el enunciado. Se guarda quién creó el ticket (`created_by`) y como fecha de recepción se usa el momento del alta.
- **Varias categorías en un mismo correo.** Gana siempre el equipo que actúa primero. En el motivo, el modelo dice qué otra categoría encajaba.

En `eval/gold.json` están los 10 correos que considero ambiguos, con la alternativa y el porqué.

## Limitaciones conocidas

- **Formularios sin JavaScript en las páginas dinámicas.** La acción se ejecuta y el cambio se guarda, pero la página de respuesta no termina de cargar. Con JavaScript, que es el uso normal, funciona bien. Parece un problema de Next 16.5 con Cache Components al volver a renderizar una página dinámica tras una acción sin JS; en el login, que es estático, no ocurre. Los filtros sí funcionan sin JS, porque son un formulario GET.
- **Un ticket ajeno responde con HTTP 200 y no con 404.** Se ve la página «No hemos encontrado esta página», pero el código de estado ya se había enviado por el streaming. No se filtra ningún dato, porque RLS no devuelve el ticket, y Next añade `noindex`.
- **Cuota del plan gratuito de Gemini.** Con muchas llamadas seguidas devuelve 429 o 503. Lo cubren el modelo de respaldo, los reintentos y el estado «Sin clasificar».
- **La importación desde el botón se hace dentro de la petición**, con `maxDuration` de 300 s. Para 50 correos sobra (tarda unos 80 s), pero no escalaría a miles.
- **Los números de ticket pueden tener huecos.** Las secuencias de Postgres no reutilizan un número si una inserción falla. Corregí que cada reimportación gastara 50 números.

## Qué he dejado fuera y qué haría con más tiempo

**Opcionales del enunciado:** he hecho el de **señalar los tickets de baja confianza** («Revisar», el contador en el resumen y un filtro para ver solo esos). No he hecho el resto:

- **Pantalla de aciertos del modelo.** Los datos ya están: basta comparar `category_id` con `model_category_id`.
- **Tiempo real** en el kanban y en el panel, con Supabase Realtime.
- **Cambiar el responsable de una categoría** desde la interfaz. La base de datos ya lo permite y está probado (permiso solo para el administrador sobre `categories.owner_id`), pero falta la pantalla.
- **Resumen de una línea** de cada ticket generado por el modelo.
- **Pruebas automáticas en CI.** Ahora hay tests de SQL para la lógica y la seguridad, y una evaluación del clasificador contra mi etiquetado. Las pruebas de extremo a extremo (permisos, mover, corregir, alta manual) las hice con un script que inicia sesión de verdad, pero no lo he dejado en el repo.

**Con más tiempo:**

1. **CI en GitHub Actions**: typecheck, lint, tests de SQL en una base efímera y pruebas de extremo a extremo con Playwright en cada PR.
2. **Clasificación en segundo plano** con una cola, en lugar de dentro de la petición, con reintentos con espera creciente. Así importar miles de correos no dependería del tiempo máximo de una petición.
3. **Una confianza más fiable que la autodeclarada**: varias muestras y medir cuánto coinciden, o usar las log-probabilidades si el proveedor las da. Y calibrar el umbral con las correcciones reales del administrador.
4. **Entrada de correo real**, con un webhook del proveedor de email en lugar del fichero.
5. **Notificar al responsable** cuando le entra un ticket urgente, sobre todo las incidencias con viajeros en destino.
6. Corregir la limitación de los formularios sin JavaScript.

## Cómo he usado la IA

<!-- TODO (Javier): revisa esta sección y escríbela con tus palabras antes de entregar. -->

He trabajado con **Claude Code** (Anthropic) integrado en VS Code como asistente de programación durante todo el proyecto, y lo he usado así:

- **Plan.** Con el enunciado, le pedí un plan por fases con la lista de requisitos para comprobar al final. Las fases y el orden los decidí yo: lo obligatorio primero y lo opcional al final.
- **Código.** La IA escribió la mayor parte del código (migraciones, clasificador, Server Actions e interfaz) a partir de lo que le pedía en cada paso. Yo revisaba cada cambio antes de hacer el commit. Los commits, las ramas y las PR los he hecho yo, en pasos pequeños, para que el historial se pueda seguir.
- **Documentación actualizada.** Next.js 16 cambia cosas respecto a versiones anteriores (`proxy.ts` en lugar de `middleware.ts`, Cache Components, `retry()` en `error.tsx`). Le hice leer la documentación incluida en `node_modules/next/dist/docs` antes de escribir código, en lugar de fiarse de lo que recordaba.
- **Verificación.** No di nada por bueno sin probarlo:
  - Tests de SQL de la lógica y la seguridad.
  - La evaluación del clasificador contra mi etiquetado.
  - Pruebas de extremo a extremo con sesiones reales de cada usuario, incluidas las de intentar saltarse los permisos.
  - Revisión visual con capturas de Chrome en escritorio y en móvil.

  Así aparecieron cosas que no se ven leyendo el código: el error de prerenderizado con `Date.now()` de Supabase, los huecos en la numeración al reimportar o el cuelgue de los formularios sin JavaScript.

- **Clasificación de referencia.** La IA propuso una etiqueta y una justificación para cada correo. Yo las revisé antes de escribir el prompt, para medir con algo independiente de lo que dijera el modelo.
- **Seguridad.** Nunca le pasé los valores de las claves: comprobaba las variables de entorno solo por nombre y longitud. Cuando una clave secreta se le envió por accidente (al tenerla seleccionada en el editor), la roté.
- **Lo que decidí yo:**
  - Gemini en lugar de un modelo de pago, y cambiar de modelo cuando el primero era lento.
  - Agrupar los commits y cómo nombrar las ramas.
  - Las interpretaciones de los casos ambiguos que aparecen en este README.
  - Renumerar los tickets y rotar las claves.
