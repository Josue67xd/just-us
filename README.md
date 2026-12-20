# Just Us · R&J

## Versión 2 · Inicio directo

Sube el contenido descomprimido a la raíz del repositorio. Debe verse index.html en la raíz. En GitHub Pages publica la rama main desde la raíz. La aplicación no necesita instalar paquetes, crear cuentas ni configurar Supabase para funcionar en modo local. También puedes abrir index.html en un navegador de escritorio. Para probarla con un servidor local usa python3 -m http.server 8000 y abre http://localhost:8000/.

El perfil inicial es Josue. Pulsa la inicial en la parte superior para cambiar a Ruth. Los perfiles son firmas para las reseñas. Cualquier persona que use ese navegador puede consultar y editar su contenido. Las fotos se comprimen y guardan en IndexedDB. Exporta copias antes de cambiar de navegador, dirección o dispositivo, y antes de borrar datos. En navegación privada el navegador puede eliminarlos al cerrar. Otras páginas alojadas en el mismo origen pueden acceder al almacenamiento de ese origen. Evita guardar contenido sensible en instalaciones compartidas.

## Pasar recuerdos entre teléfonos

En Más > Ajustes > Copias y recuperación elige Exportar copia. Comparte el JSON directamente con la otra persona por un canal privado. En el otro teléfono elige Importar copia. Para reunir cambios de ambos, exporta de nuevo desde ese segundo teléfono e importa en el primero. El archivo contiene todos los registros activos y fotos, sin cifrar. No subas copias JSON al repositorio. Las fotos se transfieren comprimidas. Conserva los originales.

Se unen los registros por ID, las reseñas por cita y autor, y los ajustes como un conjunto. Una edición más reciente reemplaza la versión anterior del mismo registro. Los elementos en papelera, las eliminaciones y la configuración de cada dispositivo no se transfieren. Para registrar una cita entre los dos, créala una vez y pásala al otro teléfono antes de agregar reseñas. La sincronización automática queda desactivada en modo local.

## Pruebas

Desde la carpeta raíz, ejecuta node tests/smoke.cjs con Node 22 o posterior. Esta prueba usa un entorno simulado para comprobar la lógica y las vistas generadas. Para verificar en dispositivos, registra una cita con solo lugar y fecha, recarga, añade una foto, cambia de perfil, valora la cita y prueba el intercambio de archivos. Comprueba el mapa con conexión.

## Migración opcional a cuentas privadas

Estos pasos se reservan para cuando quieran activar cuentas. Haz primero una copia de los datos locales. El modo remoto usa una base independiente.

1. Crea un proyecto Supabase personal. En SQL Editor ejecuta `schema.sql` una sola vez en el proyecto nuevo. Esto crea una base con RLS, una tabla de miembros autorizados y un bucket privado de imágenes.
2. En Authentication > Users crea o invita únicamente a las dos personas (Ruth y Josue) con sus correos individuales. No compartan contraseñas. Copia los UUID de ambas cuentas; después ejecuta en SQL Editor, sustituyendo los UUID:

```sql
insert into public.members(id,slot,name) values
  ('UUID-DE-RUTH','ruth','Ruth'),
  ('UUID-DE-JOSUE','josue','Josue');
```

3. Desactiva el registro público (Authentication > configuración de métodos/registro) y define la URL de la aplicación como Site URL y redirect URL autorizada en Authentication. Asegúrate de que la verificación, invitaciones y recuperación de contraseñas funcionan para ambos.
4. Edita `config.js`: escribe la URL del proyecto y la clave pública anon/publishable del proyecto y pon `mode: 'cloud'`. **Nunca** incluyas la clave service_role / secret, contraseñas, tokens ni recuerdos privados en GitHub. La autorización no depende de que la clave pública sea secreta, sino de las políticas de la base de datos y del bucket.
5. Al iniciar sesión en el mismo navegador, usa Sincronizar recuerdos para importar los datos guardados; también puedes importar una copia JSON de versión 1 o 2. Se mantienen los identificadores y los vínculos; al importar cada cuenta solo se importan sus propias reseñas. No se borran datos locales ni se sobrescriben recuerdos existentes.
6. Prueba antes de introducir información privada: usuario Ruth, usuario Josue, usuario no autorizado y sesión cerrada. Comprueba que una sesión no autorizada no puede leer registros ni fotos directamente con la API. Verifica que cada usuario puede ver y editar registros compartidos, pero no sobrescribir la reseña del otro. Revisa el Security Advisor de Supabase.

## Publicación en GitHub Pages

Crea un repositorio `just-us`. Si tu plan permite publicar Pages desde un repositorio privado, puedes mantener el código privado; de lo contrario, puedes elegir un repositorio de código público (sin recuerdos ni credenciales privadas) o alojamiento alternativo. **Un repositorio privado no garantiza que GitHub Pages sea privado.**

Sube los archivos de la carpeta `just-us` (no la carpeta contenedora ni copias privadas de recuerdos) a la raíz del repositorio. En Settings > Pages, elige publicar desde la rama `main`, carpeta `/ (root)`. Si lo prefieres, usa un dominio diferente. El acceso a los contenidos personales se protege mediante Supabase. 

## Qué está incluido

- Registro rápido: nombre del lugar y fecha obligatorios, categorías opcionales sin emojis; pasos de ubicación, gasto, anécdotas y fotos. Citas editables, favoritas, ranking sobre calificaciones disponibles, filtros y mapa de citas con coordenadas.
- Reseñas individuales por miembro. Álbumes por cita, fotos espontáneas, favoritos, filtros de mes, portada y descarga. Las fotos se comprimen a JPEG de hasta 1600 px y no preservan el archivo original.
- Calendario mensual, colores por categoría, eventos con hora, repetición anual, avisos dentro de la app y exportación ICS al calendario nativo. Los avisos internos se ven al abrir la app: no hay notificaciones push en segundo plano en esta versión.
- Línea del tiempo, planes pendientes y conversión de plan completado en cita. Búsqueda general, personalización de nombre, logotipo, colores, criterios, categorías, tipos de eventos y perfiles; modo oscuro local. Papelera recuperable.
- Exportación de registros y fotos activas (copia JSON); en modo remoto, importación aditiva de fechas, citas, planes y fotos. No restablece los ajustes, los elementos borrados, ni reseñas privadas de otro miembro. Guardar copias en privado.
- Página adaptable, manifest PWA y cacheo de la estructura en HTTPS. Puede añadirse a pantalla de inicio en navegadores compatibles. No admite edición offline segura.

## Datos importantes y limitaciones

Todavía no se conectó un proyecto Supabase real ni se publicaron los archivos. La revisión del esquema y del código no equivale a una prueba de seguridad en producción. Probar en ambos teléfonos y en la computadora antes de cargar recuerdos reales. Solo en modo remoto, la sincronización consulta Supabase cada 30 segundos y cuando se vuelve a la página, salvo durante edición. Cambios simultáneos al mismo elemento compartido pueden sobrescribirse; las reseñas se guardan aparte. Los mapas usan Leaflet y teselas de OpenStreetMap, que reciben las regiones del mapa solicitadas por el navegador; las coordenadas exactas solo se almacenan en la base privada, salvo que el usuario decida abrir enlaces externos. El navegador carga Leaflet y el cliente de Supabase de CDN externos. Si un mapa no carga, se pueden anotar coordenadas a mano. Las cuentas deben autorizarse desde el panel de Supabase, no desde la interfaz pública. Las fotos privadas se cargan con URLs firmadas temporales. Si se cambia de proyecto o de URL, comprobar otra vez la configuración de recuperación y las políticas.
