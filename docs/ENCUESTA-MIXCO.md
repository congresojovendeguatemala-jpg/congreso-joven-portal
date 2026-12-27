# Encuesta Ciudadana de Mixco

| Página | Ruta | Acceso |
|---|---|---|
| Encuesta | `/encuesta-mixco` | Pública |
| Aviso de privacidad y solicitudes sobre datos | `/encuesta-mixco/privacidad` | Pública |
| Resultados, filtros y exportación | `/admin/encuesta` | `survey.results` |
| Respuestas abiertas | `/admin/encuesta/abiertas` | `survey.results` |
| Contactos y solicitudes | `/admin/encuesta/contactos` | `survey.contacts` |

Abrir o cerrar la encuesta y ocultar o eliminar respuestas abiertas exige `survey.manage`. El superadministrador tiene las tres capacidades; el administrador institucional solo `survey.results`. Los demás roles no ven nada de la encuesta.

## Instrucciones para administrar

- **Abrir o cerrar:** botón arriba a la derecha en *Resultados*. Al cerrar, nadie puede enviar respuestas; lo recibido se conserva.
- **Filtrar:** zona, colonia, edad y fechas. Los filtros se aplican también a las exportaciones.
- **Exportar:** Excel (cinco hojas), CSV (resultados agregados) y PDF (reporte con gráficas). No existe una exportación de encuestas individuales, a propósito.
- **Respuestas abiertas:** oculta las que contengan datos personales o insultos. Las ocultas no se exportan.
- **Contactos:** aparecen solo las personas adultas que autorizaron recibir invitaciones. Cada visita y cada exportación queda en *Auditoría*.
- **Solicitudes sobre datos personales:** antes de actuar, escribe al correo indicado para confirmar que la solicitud es de esa persona. Luego elimina o corrige y pulsa *Marcar como resuelta*. El sistema no envía correos.

### Cómo leer los resultados
- Es una encuesta abierta y voluntaria. Describe a quienes respondieron, no a todo Mixco, y no tiene margen de error.
- Los grupos de menos de 10 personas no muestran opiniones.
- La Ley Electoral (arts. 223 y 223 Ter) prohíbe publicar estudios de opinión en los quince días previos a la elección.

## Privacidad: cómo está separado

| Tabla | Contiene | No contiene |
|---|---|---|
| `survey_responses` | Día, zona, colonia, rango de edad, respuestas cerradas | Nombre, correo, teléfono, hora, IP |
| `survey_texts` | Un texto suelto, día, zona, rango de edad | Vínculo con la persona o con sus otras respuestas |
| `survey_contacts` | Mes y datos de contacto cifrados | Respuestas, día, colonia |
| `survey_progress` | Último paso alcanzado | Lo contestado |
| `survey_rate` | Hash de la IP, distinto cada día | La IP |
| `survey_data_requests` | Solicitudes, cifradas | — |

No agregues claves foráneas, horas exactas ni números consecutivos entre estas tablas: permitirían unir a una persona con sus opiniones.

- **Cifrado:** AES-256-GCM con `SURVEY_ENC_KEY`. Los duplicados se detectan con hash con clave.
- **Edad:** desde 14 años. De menores de 18 no se guardan nombre, correo ni teléfono, solo los hash para evitar duplicados, y no se les ofrecen invitaciones.
- **Invitaciones:** consentimiento aparte, sin marcar de antemano.
- **DPI:** no se pide.
- **Conservación de contactos:** 6 meses sin invitaciones y 24 con invitaciones. La limpieza ocurre al recibir encuestas o al abrir *Contactos*. Las respuestas anónimas no caducan.

### Límites conocidos
- Quien tenga acceso directo a la base **y** a la clave podría intentar relacionar filas por su orden físico, sobre todo con pocas respuestas. El panel no lo permite. Limita ese acceso.
- Comparar muchos filtros parecidos puede dar pistas sobre grupos pequeños. El mínimo de 10 reduce ese riesgo, no lo elimina.
- Los duplicados se detectan por correo (uno) y teléfono (hasta 4 por número, por familias que lo comparten). Alguien con varios correos puede repetir.

## Control de calidad
Todo se valida en el servidor (`src/lib/survey/actions.ts`): opciones del cuestionario, máximos, colonia y zona, edad y consentimiento. Además: ficha firmada de un solo uso, mínimo de 60 segundos, campo trampa, límite por conexión y Cloudflare Turnstile si se configuran `TURNSTILE_SECRET` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.

## Cuestionario y catálogo
- `src/lib/survey/questions.ts` define preguntas, opciones y textos. No cambies el `id` de una opción con respuestas guardadas: se perdería la relación. Si cambias el aviso de privacidad, actualiza `NOTICE_VERSION`.
- Las listas de alternativas sin orden natural se muestran en orden aleatorio para no favorecer ninguna.
- `src/lib/survey/mixco-catalog.ts`: 438 lugares en 11 zonas, del listado de Cartografía Electoral del TSE (abril de 2023, https://tse.org.gt/images/direlec/comunidades/01%20Guatemala.pdf). Lo que no aparezca se escribe en «Otra» y se guarda aparte como `Otra: …`.

## Puesta en producción
1. Genera la clave y guárdala en un gestor de contraseñas. **Si se pierde, los contactos no se pueden recuperar; si se cambia, tampoco se detectan los duplicados anteriores.**
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
2. En Vercel → Settings → Environment Variables, crea `SURVEY_ENC_KEY` como *Sensitive*, solo en Production.
3. Publica. La migración `0006_encuesta-mixco` solo agrega tablas.

Sin la clave, la encuesta aparece como no abierta. En desarrollo se usa una clave fija que no protege nada: no cargues datos reales.
