# Rastreo Patrimonial

[![CI](https://github.com/lechuga410/Mi-Patrimonio/actions/workflows/ci.yml/badge.svg)](https://github.com/lechuga410/Mi-Patrimonio/actions/workflows/ci.yml)
[![Deploy a Pages](https://github.com/lechuga410/Mi-Patrimonio/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/lechuga410/Mi-Patrimonio/actions/workflows/deploy-pages.yml)
[![Vercel](https://img.shields.io/badge/Vercel-producci%C3%B3n-000000?logo=vercel&logoColor=white)](https://mipatrimonio.vercel.app)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Vitest](https://img.shields.io/badge/pruebas-vitest-6da13f?logo=vitest&logoColor=white)](https://vitest.dev)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](./LICENSE)

> **Mi tablero personal de patrimonio.** No es un producto ni una app para vender: es mi forma
> de mirar el dinero con honestidad, poner metas por escrito y sostener el rumbo hacia la
> **libertad financiera**. Lo construyo yo, con calma, y lo uso todos los días.

---

## ¿Por qué existe?

Durante años operé intradía y viví pegado a las pantallas. Después de miles de horas desarrollé
ojo para el flujo institucional… y también un desgaste que me obligó a cambiar de enfoque: pasé
al **largo plazo**, donde la ventaja no está en reaccionar rápido sino en no romper el plan.

Este proyecto nació de una pregunta simple:

> *Si llevo años registrando lo que hago con mi dinero, ¿por qué sigo tomando decisiones a ojo?*

La respuesta era que mis datos vivían en notas, capturas y hojas sueltas. Así que construí el
lugar donde todo se junta: **cuánto tengo, de dónde viene, cuánto gano sola la plata, cuánto
gasto, y cuánto me falta para el siguiente hito**.

## ¿Qué hace hoy?

- **Patrimonio en una sola cifra.** Cada cuenta suma, con su saldo y su rendimiento estimado al
  segundo (tasa efectiva anual sobre días reales de calendario).
- **Movimientos con doble vía.** Se registran a mano o **importando documentos** (capturas de la
  app del banco, PDF, CSV, OFX, QFX, XLSX, TXT). Las imágenes se leen con **OCR dentro del
  navegador**: el documento nunca sale de tu dispositivo.
- **Movimientos internos que no inflan el patrimonio.** Un aporte desde una cuenta propia son
  **dos patas ligadas** (sale de una, entra a la otra) que suman cero; borrar una borra la otra.
- **Saldo confirmado y rendimiento declarado.** Cuando miras tu banco, guardas el saldo real y el
  rendimiento acumulado que te muestra; desde ese corte, el cálculo **arranca de un hecho** y no
  de una deducción.
- **Ruta a la meta.** Una meta activa por vez, con la fecha en que se alcanza y el avión volando
  la ruta (día y noche, pistas de aterrizaje incluidas).
- **Combustible de misión.** El techo de gasto del mes es el 15 % del sueldo; lo demás es capital
  que no se toca. Con los **pilares del consumo** se ve qué se está tragando ese combustible.
- **Los oficios.** Los cuatro trabajos que he tenido (almacén textil, trading, programación, IA)
  caminan animados en la barra: son mi historia, no decoración.
- **Todo en 3440×1440**, que es la pantalla donde vivo.

## Arquitectura (y por qué sin login)

```
   navegador                    servidor                        base de datos
┌────────────────┐        ┌────────────────────┐        ┌──────────────────────┐
│  app React     │  HTTP  │  api/state.js       │  SDK   │  Supabase (Postgres) │
│  (Vite + TS)   │ ─────► │  puente serverless  │ ─────► │  6 tablas + RLS      │
│  localStorage  │ ◄───── │  en Vercel          │ ◄───── │  (sin usuarios)      │
└────────────────┘        └────────────────────┘        └──────────────────────┘
      caché                 única pieza que              dueño fijo en cada fila
    y respaldo              conoce la clave privada
```

- **Es de una sola persona**, así que no hay login: cada fila lleva un dueño fijo
  (`APP_OWNER_ID`). La clave pública de Supabase **no tiene ningún privilegio** sobre las tablas
  (`revoke all … from anon, authenticated`): sin la clave privada, nadie lee nada.
- La **clave privada vive solo en el servidor** (variables de entorno de Vercel) y nunca viaja al
  navegador.
- El **`localStorage` es caché**: la verdad está en la base. Al abrir la app, la base reemplaza la
  copia local (así ningún dispositivo puede "resucitar" datos viejos) y lo que exista solo abajo
  se guarda aparte, sin subirse ni borrarse solo.
- La app queda detrás de **Vercel Authentication**: solo mi cuenta la abre.

## Decisiones de diseño que valen la pena

- **Toda capacidad de registro vive en las dos vías**: el importador y el formulario manual. Si
  algo se puede registrar, se puede registrar por las dos.
- **Nada falla en silencio.** Un movimiento sin cuenta lo dice en la fila; un gasto no se guarda
  hasta elegir de dónde salió. Preferimos bloquear a guardar algo que no cuadre.
- **La plata no se crea ni se destruye:** las patas de un movimiento interno suman cero, y hay
  pruebas que lo fijan.
- **El capital y el rendimiento se muestran separados** para que la ganancia no se confunda con la
  plata que pusiste.
- **Los datos mal escritos no deben cambiar un signo:** las categorías se comparan normalizadas
  (sin tildes, sin depender de la codificación), porque un acento roto llegó a inflar una cuenta.
- **Honestidad en la interfaz:** todo lo que es una estimación se llama estimación, y el saldo
  confirmado se muestra tal como lo registraste.

## Empezar en local

```sh
npm install
npm run dev        # http://localhost:5173
```

Comandos:

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en vivo |
| `npm run build` | Compilación de producción (`tsc -b` + Vite) |
| `npm test` | Suite de pruebas (vitest) |
| `npm run lint` | Linter (oxlint) |
| `npm run preview` | Sirve la compilación para revisarla |

Para que la app hable con la base en local hacen falta tres variables de entorno
(`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `APP_OWNER_ID`). Sin ellas la app funciona igual, pero
solo con la copia local.

## Ramas y despliegue

| Rama | Para qué |
|---|---|
| `development` | Aquí se trabaja: cada push genera un **preview** de Vercel |
| `main` | La rama principal. Lo que llega acá es **producción** |

Flujo: **idea → `development` → preview → revisión → `main` → producción.** Nada entra a `main`
sin haberlo visto funcionando antes.

Cada push pasa por el **CI** (lint + pruebas + build) y la app se publica en dos lugares:
**Vercel** (con base de datos, es la de verdad) y **GitHub Pages** (una copia estática de
muestra).

## Importar documentos

En **Importar documentos** se pueden arrastrar PNG, JPG, WEBP, BMP, TIFF, PDF, XLSX, CSV, OFX, QFX
y TXT. Todo se procesa **en el navegador**. Antes de guardar se revisa fila por fila: fecha, hora,
descripción, monto, tipo, categoría y —cuando corresponde— de dónde salió o a dónde entró.

Detalles que ya están resueltos:

- Las capturas de la app del banco se segmentan por fila; si una compra trae debajo el cobro
  4x1000, se registra como gasto `Impuesto` (`GMF / 4x1000`) **ligado a esa misma compra**.
- Los aportes a la Cajita se proponen con su cuenta de destino; un gasto **exige** elegir de dónde
  salió (no hay valor por defecto) y el botón no guarda hasta que esté claro.
- Los posibles duplicados se marcan y vienen desmarcados.
- Un documento no sustituye el saldo de una cuenta: para eso está el **saldo confirmado**.

## Límites honestos

- Los saldos y rendimientos son una **estimación matemática** con la tasa que registres: pueden
  diferir del banco por horarios de abono, redondeos, cambios de tasa e impuestos.
- No reconstruye todavía extractos bancarios completos (saldo inicial/final), deudas ni
  transferencias de doble entrada.
- El OCR se equivoca: siempre hay que contrastar la revisión con el documento original.
- El `localStorage` **no es un respaldo**; por eso existe la exportación a JSON.

## Licencia

MIT. Si algo de aquí te sirve para ordenar tus propias metas, úsalo sin problema.

---

<p align="center">
  <em>Hecho con calma, en Colombia, mirando el largo plazo.</em><br>
  <strong>El objetivo no es acertar una operación: es no volver a romper el plan.</strong>
</p>
