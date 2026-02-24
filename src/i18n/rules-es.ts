export const RULES_ES: Record<string, { title: string; description: string; suggestion: string }> = {
  // ============================================================
  // BEST PRACTICES
  // ============================================================
  'bp-console-log': {
    title: 'Sentencia console log encontrada',
    description: 'Las sentencias console no deben dejarse en codigo de produccion. Exponen datos internos y generan ruido.',
    suggestion: 'Para depuracion: eliminar antes de hacer commit. Para registro: usar un logger estructurado (ej. winston: logger.info("msg", { data })) que soporte niveles de log y pueda desactivarse en produccion.',
  },
  'bp-any-type': {
    title: 'Uso del tipo `any`',
    description: 'Usar `any` anula la verificacion de tipos de TypeScript y elimina toda la seguridad de tipos para esta variable.',
    suggestion: 'Definir una interfaz o tipo para estos datos (ej. interface MyData { ... }). Si el tipo es realmente desconocido, usar `unknown` y acotar con guardas de tipo. Para casos genericos, usar un parametro de tipo <T>.',
  },
  'bp-empty-catch': {
    title: 'Bloque catch vacio',
    description: 'Los bloques catch vacios tragan errores silenciosamente, haciendo que los bugs sean invisibles y dificiles de diagnosticar.',
    suggestion: 'Como minimo registrar el error: catch (err) { console.error("Contexto:", err); }. Si se ignora intencionalmente, agregar un comentario: catch (_err) { /* Esperado: el archivo puede no existir */ }.',
  },
  'bp-var-declaration': {
    title: 'Uso de la palabra clave `var`',
    description: 'Usar `const` o `let` en lugar de `var` para un alcance de bloque adecuado.',
    suggestion: 'Reemplazar `var` con `const` (si no se reasigna) o `let` (si se reasigna).',
  },
  'bp-python-print': {
    title: 'Sentencia print() encontrada',
    description: 'Las sentencias print() no deben estar en codigo de produccion. Usar el modulo logging en su lugar.',
    suggestion: 'Reemplazar con: import logging; logger = logging.getLogger(__name__); logger.info(\'message\')',
  },
  'bp-python-bare-except': {
    title: 'Clausula except sin especificar',
    description: 'Capturar todas las excepciones con `except:` sin especificar oculta errores. Capturar excepciones especificas.',
    suggestion: 'Usar except Exception as e: o capturar excepciones especificas como except ValueError as e:',
  },
  'bp-python-pass-except': {
    title: 'Excepcion silenciada con pass',
    description: 'Silenciar excepciones con `pass` oculta errores. Como minimo registrar la excepcion.',
    suggestion: 'Reemplazar `pass` con registro: except Exception as e: logger.error(f"Error: {e}")',
  },
  'bp-python-star-import': {
    title: 'Importacion con comodin (from x import *)',
    description: 'Las importaciones con comodin contaminan el espacio de nombres y hacen poco claro de donde provienen los nombres.',
    suggestion: 'Importar nombres especificos: from module import ClassName, function_name',
  },
  'bp-python-mutable-default': {
    title: 'Argumento por defecto mutable',
    description: 'Los argumentos por defecto mutables (list, dict, set) se comparten entre llamadas, causando errores sutiles.',
    suggestion: 'Usar None como valor por defecto y crear dentro de la funcion: def func(items=None): items = items or []',
  },
  'bp-python-global': {
    title: 'Uso de la palabra clave global',
    description: 'Las variables globales hacen el codigo dificil de probar y razonar. Pasar valores como parametros en su lugar.',
    suggestion: 'Refactorizar para pasar el valor como parametro de funcion o usar un atributo de clase.',
  },
  'bp-django-debug-true': {
    title: 'DEBUG = True en la configuracion',
    description: 'DEBUG nunca debe ser True en produccion. Expone paginas de error detalladas e informacion sensible.',
    suggestion: 'Usar variable de entorno: DEBUG = os.environ.get(\'DEBUG\', \'False\') == \'True\'',
  },
  'bp-django-secret-key-hardcoded': {
    title: 'SECRET_KEY codificada directamente',
    description: 'La SECRET_KEY de Django no debe estar codificada directamente. Usar variables de entorno.',
    suggestion: 'Usar: SECRET_KEY = os.environ.get(\'SECRET_KEY\') o usar django-environ.',
  },
  'bp-django-allowed-hosts-star': {
    title: 'ALLOWED_HOSTS = [\'*\']',
    description: 'Permitir todos los hosts hace la aplicacion vulnerable a ataques de cabecera HTTP Host.',
    suggestion: 'Establecer hosts especificos: ALLOWED_HOSTS = [\'yourdomain.com\', \'www.yourdomain.com\']',
  },
  'bp-loose-equality': {
    title: 'Igualdad flexible (==) en lugar de estricta (===)',
    description: 'La igualdad flexible (==) realiza coercion de tipos, llevando a resultados inesperados como 0 == "" siendo verdadero.',
    suggestion: 'Usar igualdad estricta (===) y desigualdad estricta (!==) para evitar errores de coercion de tipos.',
  },
  'bp-loose-inequality': {
    title: 'Desigualdad flexible (!=) en lugar de estricta (!==)',
    description: 'La desigualdad flexible (!=) realiza coercion de tipos. Usar desigualdad estricta (!==) en su lugar.',
    suggestion: 'Reemplazar != con !== para comparaciones predecibles.',
  },
  'bp-nested-ternary': {
    title: 'Operador ternario anidado',
    description: 'Los operadores ternarios anidados son dificiles de leer y mantener. Usar if/else o extraer a una funcion.',
    suggestion: 'Reemplazar ternarios anidados con bloques if/else o extraer la logica en una funcion auxiliar.',
  },
  'bp-too-many-params': {
    title: 'Funcion con demasiados parametros (5+)',
    description: 'Las funciones con muchos parametros son dificiles de usar y mantener. Usar un objeto de opciones en su lugar.',
    suggestion: 'Refactorizar para usar un objeto de opciones/configuracion: function create(options: CreateOptions) en lugar de muchos argumentos posicionales.',
  },
  'bp-debugger': {
    title: 'Sentencia debugger encontrada',
    description: 'Las sentencias debugger nunca deben ser committeadas. Pausan la ejecucion en las herramientas de desarrollo del navegador.',
    suggestion: 'Eliminar la sentencia debugger antes de hacer commit.',
  },
  'bp-alert': {
    title: 'Llamada a alert() encontrada',
    description: 'alert() bloquea el hilo de la interfaz y proporciona mala experiencia de usuario. Usar un sistema adecuado de notificaciones/modal.',
    suggestion: 'Reemplazar con una notificacion toast, dialogo modal o componente de interfaz personalizado.',
  },
  'bp-document-write': {
    title: 'Uso de document.write()',
    description: 'document.write() puede sobrescribir toda la pagina si se llama despues de la carga. Usar metodos del DOM en su lugar.',
    suggestion: 'Usar document.createElement() y appendChild(), o element.innerHTML para insercion de HTML.',
  },
  'bp-settimeout-string': {
    title: 'setTimeout con argumento de cadena',
    description: 'Pasar una cadena a setTimeout es similar a eval() y es un riesgo de seguridad/rendimiento.',
    suggestion: 'Pasar una referencia a funcion en su lugar: setTimeout(() => doSomething(), 1000).',
  },
  'bp-no-await-in-loop': {
    title: 'await dentro de bucle (asincronia secuencial)',
    description: 'Usar await dentro de un bucle ejecuta operaciones asincronas una a la vez. Si son independientes, esto es N veces mas lento que ejecutarlas en paralelo.',
    suggestion: 'Si las operaciones son independientes: const results = await Promise.all(items.map(item => fetchItem(item))). Si el orden importa o necesitas limitar la velocidad, usar for...of con await pero agregar un comentario explicando por que.',
  },
  'bp-promise-no-catch': {
    title: 'Promesa .then() sin .catch()',
    description: 'Los rechazos de promesas no manejados pueden colapsar la aplicacion. Siempre manejar los errores.',
    suggestion: 'Agregar .catch(err => handleError(err)) o usar async/await con try/catch.',
  },
  'bp-new-primitive': {
    title: 'Objeto envoltorio de primitivo (new String/Number/Boolean)',
    description: 'Usar new String(), new Number() o new Boolean() crea objetos, no primitivos. Esto causa comportamiento inesperado.',
    suggestion: 'Usar literales o funciones de conversion: String(x), Number(x), Boolean(x) sin "new".',
  },
  'bp-delete-operator': {
    title: 'Uso del operador delete',
    description: 'El operador delete hace que los objetos cambien de forma, desoptimizando las clases ocultas de V8. Tambien produce errores sutiles.',
    suggestion: 'Usar desestructuracion de objetos: const { unwanted, ...rest } = obj; o establecer a undefined.',
  },
  'bp-ts-non-null-assertion': {
    title: 'Operador de asercion non-null (!)',
    description: 'La asercion non-null (!) evita las verificaciones de null de TypeScript y puede causar errores en tiempo de ejecucion si el valor es realmente null.',
    suggestion: 'Usar encadenamiento opcional: obj?.prop, o una clausula de guarda: if (!obj) return; y luego acceder a obj.prop de forma segura.',
  },
  'bp-ts-ignore': {
    title: 'Comentario @ts-ignore',
    description: '@ts-ignore suprime TODOS los errores de TypeScript en la siguiente linea, ocultando posibles errores.',
    suggestion: 'Usar @ts-expect-error en su lugar (falla si el error se corrige), o corregir el error de tipo subyacente.',
  },
  'bp-async-no-await': {
    title: 'Funcion async sin await',
    description: 'Una funcion async sin await probablemente es innecesaria — envuelve el retorno en una Promise adicional.',
    suggestion: 'Eliminar la palabra clave async si no se necesita await, o agregar el await faltante.',
  },
  'bp-python-type-check-equality': {
    title: 'Verificacion de tipo con type() == en lugar de isinstance()',
    description: 'type() == no tiene en cuenta la herencia. Usar isinstance() para una verificacion de tipo adecuada.',
    suggestion: 'Reemplazar type(x) == SomeClass con isinstance(x, SomeClass).',
  },
  'bp-python-assert-production': {
    title: 'Sentencia assert en codigo que no es de prueba',
    description: 'Las sentencias assert de Python se eliminan con el flag -O. No usarlas para validacion de datos.',
    suggestion: 'Usar if/raise explicito: if not condition: raise ValueError("message").',
  },
  'bp-python-open-no-with': {
    title: 'Archivo abierto sin gestor de contexto (sentencia with)',
    description: 'Abrir archivos sin "with" corre el riesgo de dejar handles de archivo abiertos en excepciones.',
    suggestion: 'Usar un gestor de contexto: with open("file.txt") as f: data = f.read().',
  },
  'bp-python-len-zero': {
    title: 'Comparacion con len() en lugar de verificacion de veracidad',
    description: 'Usar la veracidad de Python: las colecciones vacias son falsy. "if not my_list" es mas Pythonico.',
    suggestion: 'Reemplazar "if len(x) == 0" con "if not x" y "if len(x) > 0" con "if x".',
  },
  'bp-go-error-ignored': {
    title: 'Valor de retorno de error ignorado (_)',
    description: 'Ignorar retornos de error con _ puede ocultar errores. Siempre manejar o documentar explicitamente por que.',
    suggestion: 'Manejar el error: result, err := fn(); if err != nil { return err }.',
  },
  'bp-go-panic': {
    title: 'Uso de panic()',
    description: 'panic() colapsa el programa. Usar retornos de error en su lugar, excepto en situaciones verdaderamente irrecuperables.',
    suggestion: 'Retornar un error: return fmt.Errorf("descripcion: %w", err) en lugar de panic().',
  },
  'bp-go-init-function': {
    title: 'Funcion init()',
    description: 'Las funciones init() hacen el codigo mas dificil de probar y razonar. Se ejecutan implicitamente al importar.',
    suggestion: 'Reemplazar con inicializacion explicita: llamar a una funcion Init() o Setup() desde main().',
  },
  'bp-java-raw-type': {
    title: 'Tipo sin genericos (raw type)',
    description: 'Los tipos sin genericos evitan la verificacion de tipos genericos, perdiendo seguridad de tipos en compilacion.',
    suggestion: 'Usar genericos: List<String> en lugar de List, Map<String, Integer> en lugar de Map.',
  },
  'bp-java-system-exit': {
    title: 'Llamada a System.exit()',
    description: 'System.exit() termina inmediatamente la JVM. Previene la limpieza y no es testeable.',
    suggestion: 'Lanzar una excepcion o retornar un codigo de error.',
  },
  'bp-java-string-concat-loop': {
    title: 'Concatenacion de cadenas en bucle',
    description: 'La concatenacion de cadenas en bucles crea muchos objetos String intermedios. Usar StringBuilder.',
    suggestion: 'Usar StringBuilder: sb.append(str) dentro del bucle, luego sb.toString() despues.',
  },
  'bp-todo-comment': {
    title: 'Comentario TODO/FIXME encontrado',
    description: 'Un comentario TODO o FIXME pendiente indica trabajo incompleto o temporal que deberia rastrearse.',
    suggestion: 'Crear un ticket/issue en tu gestor de proyectos y referenciarlo (ej. // TODO(PROJ-123): ...). Si ya esta hecho: eliminar el comentario.',
  },
  'bp-magic-number': {
    title: 'Numero magico detectado',
    description: 'Los numeros magicos reducen la legibilidad. Extraer a una constante con nombre.',
    suggestion: 'Crear una constante con nombre: MAX_RETRIES = 3, TIMEOUT_MS = 5000, etc.',
  },
  'bp-long-line': {
    title: 'Linea muy larga (200+ caracteres)',
    description: 'Las lineas muy largas reducen la legibilidad. Dividirlas en multiples lineas.',
    suggestion: 'Dividir la linea en puntos logicos. Considerar extraer expresiones complejas en variables.',
  },
  'bp-deep-nesting': {
    title: 'Codigo profundamente anidado (6+ niveles)',
    description: 'El anidamiento profundo reduce la legibilidad. Usar retornos tempranos, clausulas de guarda o extraer funciones.',
    suggestion: 'Usar retornos tempranos (clausulas de guarda): "if (!valid) return;" para reducir la profundidad de anidamiento.',
  },
  'bp-commented-out-code': {
    title: 'Codigo comentado',
    description: 'El codigo comentado es peso muerto. Usar control de versiones para recuperar codigo antiguo cuando sea necesario.',
    suggestion: 'Eliminar el codigo comentado. El historial de Git lo preserva si se necesita despues.',
  },
  'bp-csharp-console-write': {
    title: 'Console.Write/WriteLine en codigo de produccion',
    description: 'La salida por consola no deberia estar en codigo de produccion. Usar ILogger o un framework de registro.',
    suggestion: 'Reemplazar con ILogger: _logger.LogInformation("message") o usar Serilog/NLog.',
  },
  'bp-csharp-catch-exception': {
    title: 'Captura de Exception generica',
    description: 'Capturar el tipo base Exception oculta errores. Capturar tipos de excepcion especificos.',
    suggestion: 'Capturar excepciones especificas: catch (InvalidOperationException ex).',
  },
  'bp-csharp-empty-catch': {
    title: 'Bloque catch vacio',
    description: 'Los bloques catch vacios tragan errores silenciosamente. Como minimo, registrar la excepcion.',
    suggestion: 'Agregar registro: catch (Exception ex) { _logger.LogError(ex, "Error occurred"); }.',
  },
  'bp-csharp-goto': {
    title: 'Uso de la sentencia goto',
    description: 'goto hace que el flujo de control sea dificil de seguir. Refactorizar para usar bucles, metodos o condicionales.',
    suggestion: 'Reemplazar goto con flujo de control estructurado.',
  },
  'bp-csharp-dynamic': {
    title: 'Uso del tipo dynamic',
    description: 'El tipo dynamic evita la verificacion de tipos en compilacion y puede causar errores en tiempo de ejecucion.',
    suggestion: 'Usar tipos fuertes, interfaces o genericos en lugar de dynamic.',
  },
  'bp-csharp-thread-sleep': {
    title: 'Thread.Sleep() en el codigo',
    description: 'Thread.Sleep() bloquea el hilo. Usar Task.Delay() en codigo asincrono.',
    suggestion: 'Reemplazar con await Task.Delay(milliseconds) en metodos async.',
  },
  'bp-csharp-string-concat-loop': {
    title: 'Concatenacion de cadenas en bucle',
    description: 'La concatenacion de cadenas con += en bucles crea muchos objetos string intermedios.',
    suggestion: 'Usar StringBuilder.',
  },
  'bp-csharp-magic-string': {
    title: 'Cadena magica en ViewBag/ViewData/TempData',
    description: 'Usar claves de cadena es propenso a errores. Usar modelos de vista fuertemente tipados.',
    suggestion: 'Usar un ViewModel fuertemente tipado.',
  },
  'bp-csharp-throw-ex': {
    title: 'throw ex; en lugar de throw;',
    description: 'Usar "throw ex;" reinicia el stack trace. Usar "throw;" en su lugar.',
    suggestion: 'Reemplazar "throw ex;" con "throw;" para preservar el stack trace original.',
  },
  'bp-csharp-public-field': {
    title: 'Campo publico en lugar de propiedad',
    description: 'Los campos publicos rompen la encapsulacion. Usar auto-propiedades.',
    suggestion: 'Convertir a auto-propiedad: public string Name { get; set; }.',
  },
  'bp-csharp-nested-ternary': {
    title: 'Operadores ternarios/null-coalescing anidados',
    description: 'Los ternarios anidados o cadenas de null-coalescing reducen la legibilidad.',
    suggestion: 'Extraer en bloques if/else o un metodo auxiliar.',
  },
  'bp-php-echo': {
    title: 'Sentencia echo en el codigo',
    description: 'Las sentencias echo/print directas no deben estar en la logica de negocio. Usar plantillas u objetos de respuesta.',
    suggestion: 'Usar un motor de plantillas (Blade, Twig).',
  },
  'bp-php-die-exit': {
    title: 'Llamada a die()/exit()',
    description: 'die() y exit() detienen la ejecucion abruptamente. Usar excepciones o retornos adecuados.',
    suggestion: 'Lanzar una excepcion o retornar una respuesta de error.',
  },
  'bp-php-global': {
    title: 'Uso de la palabra clave global',
    description: 'Las variables globales hacen el codigo dificil de probar. Usar inyeccion de dependencias.',
    suggestion: 'Pasar valores como parametros de funcion o usar inyeccion de dependencias.',
  },
  'bp-php-suppress-error': {
    title: 'Supresion de errores con operador @',
    description: 'El operador @ silencia errores, ocultando bugs.',
    suggestion: 'Eliminar @ y manejar errores con try/catch.',
  },
  'bp-php-empty-catch': {
    title: 'Bloque catch vacio',
    description: 'Los bloques catch vacios tragan errores silenciosamente.',
    suggestion: 'Agregar registro.',
  },
  'bp-php-var-dump': {
    title: 'Salida de depuracion (var_dump/print_r)',
    description: 'La salida de depuracion no debe estar en codigo de produccion.',
    suggestion: 'Eliminar la salida de depuracion o usar un framework de registro adecuado.',
  },
  'bp-laravel-dd': {
    title: 'Llamada a dd() en el codigo',
    description: 'dd() detiene la ejecucion y no debe estar en codigo de produccion.',
    suggestion: 'Reemplazar con Log::debug($data).',
  },
  'bp-laravel-env-in-code': {
    title: 'env() usado fuera de archivos de configuracion',
    description: 'Usar env() directamente en el codigo retorna null cuando la configuracion esta en cache.',
    suggestion: 'Acceder mediante config(\'app.my_key\').',
  },
  'bp-laravel-raw-query': {
    title: 'DB::raw() con interpolacion de variables',
    description: 'Interpolar variables en DB::raw() es vulnerable a inyeccion SQL.',
    suggestion: 'Usar bindings de parametros.',
  },
  'bp-laravel-query-in-loop': {
    title: 'Consulta Eloquent dentro de bucle (N+1)',
    description: 'Ejecutar consultas Eloquent dentro de bucles causa problemas de consultas N+1.',
    suggestion: 'Usar carga anticipada: User::with(\'posts\', \'profile\')->get().',
  },
  'bp-laravel-no-validation': {
    title: 'Metodo store() del controlador sin validacion',
    description: 'Los metodos store/update del controlador deben validar la entrada.',
    suggestion: 'Usar un Form Request.',
  },
  'bp-laravel-no-fillable': {
    title: 'Modelo Eloquent sin $fillable o $guarded',
    description: 'Los modelos sin $fillable o $guarded son vulnerables a asignacion masiva.',
    suggestion: 'Agregar protected $fillable = [\'name\', \'email\'].',
  },
  'bp-ruby-puts': {
    title: 'Sentencia puts en el codigo',
    description: 'puts no debe estar en codigo de produccion.',
    suggestion: 'Usar Rails.logger.info().',
  },
  'bp-ruby-rescue-all': {
    title: 'rescue sin especificar (captura todas las excepciones)',
    description: 'rescue sin especificar captura todas las excepciones.',
    suggestion: 'Usar rescue StandardError => e.',
  },
  'bp-ruby-eval': {
    title: 'Uso de eval()',
    description: 'eval() ejecuta codigo Ruby arbitrario. Riesgo de seguridad.',
    suggestion: 'Evitar eval(). Usar send() en su lugar.',
  },
  'bp-ruby-global-var': {
    title: 'Asignacion de variable global ($var)',
    description: 'Las variables globales hacen el codigo dificil de probar.',
    suggestion: 'Usar atributos de clase/modulo o inyeccion de dependencias.',
  },
  'bp-kotlin-println': {
    title: 'println() en el codigo',
    description: 'println() no debe estar en codigo de produccion.',
    suggestion: 'Usar un framework de registro.',
  },
  'bp-kotlin-force-unwrap': {
    title: 'Operador de desempaquetado forzado (!!)',
    description: '!! lanza NullPointerException si es null.',
    suggestion: 'Usar llamada segura: value?.property ?: defaultValue.',
  },
  'bp-kotlin-mutable-var': {
    title: 'Variable mutable (var) — considerar val',
    description: 'Preferir val (inmutable) sobre var.',
    suggestion: 'Usar val en lugar de var.',
  },
  'bp-swift-print': {
    title: 'print() en el codigo',
    description: 'print() no debe estar en codigo de produccion.',
    suggestion: 'Usar os_log.',
  },
  'bp-swift-force-unwrap': {
    title: 'Operador de desempaquetado forzado (!)',
    description: 'El desempaquetado forzado colapsa si es nil.',
    suggestion: 'Usar if let, guard let o ?? en su lugar.',
  },
  'bp-swift-force-cast': {
    title: 'Operador de cast forzado (as!)',
    description: 'El cast forzado colapsa si falla.',
    suggestion: 'Usar as? con optional binding.',
  },
  'bp-rust-unwrap': {
    title: 'Llamada a .unwrap()',
    description: 'unwrap() entra en panico si es Err/None.',
    suggestion: 'Usar match, if let o el operador ?.',
  },
  'bp-rust-expect': {
    title: 'Llamada a .expect()',
    description: 'expect() entra en panico con mensaje si es Err/None.',
    suggestion: 'Usar el operador ?.',
  },
  'bp-rust-println': {
    title: 'println!() en el codigo',
    description: 'println!() deberia usar registro adecuado.',
    suggestion: 'Usar el crate log.',
  },
  'bp-rust-clone': {
    title: 'Llamada a .clone() — verificar necesidad',
    description: 'El clonado excesivo anula los beneficios de copia cero.',
    suggestion: 'Considerar usar referencias (&T).',
  },
  'bp-c-printf': {
    title: 'printf() en el codigo',
    description: 'printf() deberia usar registro adecuado.',
    suggestion: 'Usar syslog().',
  },
  'bp-c-malloc-no-free': {
    title: 'malloc() — asegurar free() correspondiente',
    description: 'Cada malloc() debe tener su free().',
    suggestion: 'Asegurar un free() correspondiente o usar RAII.',
  },
  'bp-cpp-raw-pointer': {
    title: 'new sin proteccion — usar punteros inteligentes',
    description: 'new sin proteccion puede causar fugas de memoria.',
    suggestion: 'Usar std::make_unique<T>().',
  },
  'bp-c-goto': {
    title: 'Uso de la sentencia goto',
    description: 'goto hace que el flujo de control sea dificil de seguir.',
    suggestion: 'Usar bucles, funciones o break/continue.',
  },
  'bp-shell-unquoted-var': {
    title: 'Expansion de variable sin comillas',
    description: 'Las variables sin comillas sufren division de palabras.',
    suggestion: 'Siempre entrecomillar: "$variable".',
  },
  'bp-shell-eval': {
    title: 'Uso de eval en script de shell',
    description: 'eval es un riesgo de seguridad con entrada de usuario.',
    suggestion: 'Usar arreglos o expansion de parametros.',
  },
  'bp-shell-backtick': {
    title: 'Sustitucion de comandos con comillas invertidas',
    description: 'Las comillas invertidas son mas dificiles de anidar que $().',
    suggestion: 'Usar $(command) en su lugar.',
  },

  // ============================================================
  // SECURITY
  // ============================================================
  'sec-hardcoded-secret': {
    title: 'Posible secreto codificado directamente',
    description: 'Los secretos no deben estar codificados directamente en el codigo.',
    suggestion: 'Mover a variables de entorno.',
  },
  'sec-eval': {
    title: 'Uso de eval()',
    description: 'eval() ejecuta codigo arbitrario. Riesgo de seguridad.',
    suggestion: 'Usar JSON.parse() o un parser seguro.',
  },
  'sec-innerhtml': {
    title: 'Asignacion directa de innerHTML',
    description: 'Puede provocar XSS.',
    suggestion: 'Usar textContent o DOMPurify.sanitize().',
  },
  'sec-sql-concat': {
    title: 'Posible inyeccion SQL via interpolacion de cadenas',
    description: 'Las consultas SQL construidas con interpolacion son vulnerables.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'sec-cors-star': {
    title: 'Configuracion CORS permisiva',
    description: 'Permitir todos los origenes (*) expone la API.',
    suggestion: 'Restringir a dominios especificos.',
  },
  'sec-no-helmet': {
    title: 'Aplicacion Express sin verificacion de cabeceras de seguridad',
    description: 'Asegurar que las cabeceras de seguridad esten configuradas.',
    suggestion: 'Agregar el middleware helmet.',
  },
  'sec-http-link': {
    title: 'URL HTTP insegura',
    description: 'Usar HTTPS para comunicacion cifrada.',
    suggestion: 'Reemplazar http:// con https://.',
  },
  'sec-jwt-no-verify': {
    title: 'JWT decodificado sin verificacion',
    description: 'jwt.decode() es inseguro.',
    suggestion: 'Usar jwt.verify().',
  },
  'sec-python-exec': {
    title: 'Uso de exec()',
    description: 'exec() es un riesgo critico de seguridad.',
    suggestion: 'Evitar exec() por completo.',
  },
  'sec-python-pickle': {
    title: 'Deserializacion insegura con pickle',
    description: 'pickle.load() puede ejecutar codigo arbitrario.',
    suggestion: 'Usar json.loads().',
  },
  'sec-python-subprocess-shell': {
    title: 'subprocess con shell=True',
    description: 'Vulnerable a inyeccion de shell.',
    suggestion: 'Usar shell=False con argumentos en lista.',
  },
  'sec-python-os-system': {
    title: 'Uso de os.system()',
    description: 'Vulnerable a inyeccion de comandos.',
    suggestion: 'Usar subprocess.run().',
  },
  'sec-python-sql-format': {
    title: 'Inyeccion SQL via formato de cadenas',
    description: 'Los f-strings en SQL son vulnerables.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'sec-django-csrf-exempt': {
    title: 'Proteccion CSRF desactivada',
    description: '@csrf_exempt desactiva la proteccion CSRF.',
    suggestion: 'Eliminar @csrf_exempt.',
  },
  'sec-django-raw-sql': {
    title: 'Django raw() con formato de cadenas',
    description: 'El formato de cadenas con .raw() es vulnerable.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'sec-django-mark-safe': {
    title: 'Uso de mark_safe()',
    description: 'Evita el escape automatico. Riesgo de XSS.',
    suggestion: 'Usar format_html().',
  },
  'sec-django-no-auth': {
    title: 'Metodo de vista puede carecer de verificacion de autenticacion',
    description: 'Asegurar autenticacion adecuada.',
    suggestion: 'Agregar permission_classes.',
  },
  'sec-md5-hash': {
    title: 'Uso de hash MD5',
    description: 'MD5 esta criptograficamente roto.',
    suggestion: 'Usar SHA-256 o bcrypt.',
  },
  'sec-sha1-hash': {
    title: 'Uso de hash SHA-1',
    description: 'SHA-1 tiene colisiones conocidas.',
    suggestion: 'Usar SHA-256.',
  },
  'sec-math-random': {
    title: 'Math.random() en contexto sensible de seguridad',
    description: 'No es criptograficamente seguro.',
    suggestion: 'Usar crypto.randomUUID().',
  },
  'sec-path-traversal': {
    title: 'Posible vulnerabilidad de recorrido de rutas',
    description: 'La entrada del usuario en rutas de archivo es peligrosa.',
    suggestion: 'Validar con path.resolve().',
  },
  'sec-command-injection': {
    title: 'Posible inyeccion de comandos',
    description: 'Entrada del usuario en comandos de shell.',
    suggestion: 'Usar execFile() con arreglos de argumentos.',
  },
  'sec-unvalidated-redirect': {
    title: 'Redireccion no validada desde entrada de usuario',
    description: 'Ataques de redireccion abierta.',
    suggestion: 'Validar contra una lista blanca.',
  },
  'sec-no-rate-limit': {
    title: 'Endpoint de autenticacion puede carecer de limitacion de tasa',
    description: 'Vulnerable a fuerza bruta.',
    suggestion: 'Agregar limitacion de tasa.',
  },
  'sec-python-yaml-load': {
    title: 'yaml.load() inseguro',
    description: 'Puede ejecutar objetos arbitrarios.',
    suggestion: 'Usar yaml.safe_load().',
  },
  'sec-exposed-stack-trace': {
    title: 'Stack trace expuesto al cliente',
    description: 'Revela la estructura interna del codigo.',
    suggestion: 'Enviar un error generico al cliente.',
  },
  'sec-go-sql-concat': {
    title: 'Inyeccion SQL via concatenacion de cadenas (Go)',
    description: 'Vulnerable a inyeccion.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'sec-go-http-no-timeout': {
    title: 'Servidor HTTP sin timeouts',
    description: 'Vulnerable a Slowloris.',
    suggestion: 'Establecer ReadTimeout/WriteTimeout.',
  },
  'sec-csharp-sql-concat': {
    title: 'Inyeccion SQL via concatenacion de cadenas (C#)',
    description: 'Vulnerable a inyeccion.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'sec-csharp-response-write': {
    title: 'Response.Write() — posible XSS',
    description: 'Escritura sin codificacion.',
    suggestion: 'Usar HtmlEncoder.',
  },
  'sec-csharp-hardcoded-connectionstring': {
    title: 'Cadena de conexion codificada directamente',
    description: 'No debe estar codificada directamente.',
    suggestion: 'Usar IConfiguration.',
  },
  'sec-csharp-validate-antiforgery': {
    title: '[HttpPost] sin [ValidateAntiForgeryToken]',
    description: 'Vulnerable a CSRF.',
    suggestion: 'Agregar [ValidateAntiForgeryToken].',
  },
  'sec-csharp-html-raw': {
    title: 'Html.Raw() — posible XSS',
    description: 'Evita la codificacion automatica.',
    suggestion: 'Evitar con entrada de usuario.',
  },
  'sec-csharp-deserialization': {
    title: 'Deserializacion insegura (BinaryFormatter)',
    description: 'Vulnerable a ataques.',
    suggestion: 'Usar System.Text.Json.',
  },
  'sec-php-sql-concat': {
    title: 'Inyeccion SQL via concatenacion de cadenas (PHP)',
    description: 'Vulnerable.',
    suggestion: 'Usar sentencias preparadas.',
  },
  'sec-php-eval': {
    title: 'Uso de eval() en PHP',
    description: 'Ejecuta codigo arbitrario.',
    suggestion: 'Evitar eval().',
  },
  'sec-php-md5-password': {
    title: 'MD5 para hash de contrasenas (PHP)',
    description: 'MD5 no es adecuado.',
    suggestion: 'Usar password_hash().',
  },
  'sec-php-extract': {
    title: 'extract() en superglobal — inyeccion de variables',
    description: 'Crea variables desde datos no confiables.',
    suggestion: 'Acceder a superglobales directamente.',
  },
  'sec-php-system': {
    title: 'Ejecucion de comandos de shell (PHP)',
    description: 'Riesgo de inyeccion de comandos.',
    suggestion: 'Usar escapeshellarg().',
  },
  'sec-php-unserialize': {
    title: 'Deserializacion insegura (PHP unserialize)',
    description: 'Puede llevar a ejecucion de codigo.',
    suggestion: 'Usar json_decode().',
  },
  'sec-laravel-csrf-disable': {
    title: 'Proteccion CSRF desactivada globalmente',
    description: 'Desactiva CSRF para todas las rutas.',
    suggestion: 'Solo excluir rutas API especificas.',
  },
  'sec-laravel-debug-true': {
    title: 'APP_DEBUG=true en el entorno',
    description: 'Expone paginas de error detalladas.',
    suggestion: 'Establecer APP_DEBUG=false.',
  },
  'sec-ruby-system': {
    title: 'Ejecucion de comandos de shell (Ruby)',
    description: 'Riesgo de inyeccion de comandos.',
    suggestion: 'Usar la forma parametrizada.',
  },
  'sec-ruby-send': {
    title: 'Despacho dinamico de metodos con entrada de usuario',
    description: 'Puede llamar metodos arbitrarios.',
    suggestion: 'Validar contra una lista blanca.',
  },
  'sec-ruby-mass-assignment': {
    title: 'Asignacion masiva sin strong parameters',
    description: 'Permite ataques de asignacion masiva.',
    suggestion: 'Usar strong parameters.',
  },
  'sec-kotlin-sql-string': {
    title: 'Inyeccion SQL via interpolacion de cadenas (Kotlin)',
    description: 'Vulnerable.',
    suggestion: 'Usar PreparedStatement.',
  },
  'sec-swift-force-try': {
    title: 'try forzado (try!) — colapsa en error',
    description: 'Colapsa si la funcion lanza.',
    suggestion: 'Usar do/catch.',
  },
  'sec-c-gets': {
    title: 'Uso de gets() — desbordamiento de buffer',
    description: 'Sin verificacion de limites.',
    suggestion: 'Usar fgets().',
  },
  'sec-c-strcpy': {
    title: 'Funcion de cadena insegura (strcpy/strcat/sprintf)',
    description: 'Sin verificacion de limites.',
    suggestion: 'Usar strncpy(), snprintf().',
  },
  'sec-c-format-string': {
    title: 'Vulnerabilidad de cadena de formato',
    description: 'Cadena de formato controlada por el usuario.',
    suggestion: 'Usar printf("%s", user_input).',
  },
  'sec-shell-curl-pipe': {
    title: 'curl | bash — ejecucion remota de codigo',
    description: 'Ejecuta codigo remoto.',
    suggestion: 'Descargar primero, revisar y luego ejecutar.',
  },
  'sec-shell-chmod-777': {
    title: 'chmod 777 — permisos de escritura para todos',
    description: 'Cualquier usuario puede leer/escribir/ejecutar.',
    suggestion: 'Usar permisos minimos.',
  },

  // ============================================================
  // PERFORMANCE
  // ============================================================
  'perf-sync-fs': {
    title: 'Operacion de sistema de archivos sincrona',
    description: 'Bloquea el bucle de eventos.',
    suggestion: 'Usar versiones asincronas.',
  },
  'perf-nested-loop': {
    title: 'Bucle anidado detectado',
    description: 'Puede indicar O(n^2).',
    suggestion: 'Usar Map/Set para busquedas.',
  },
  'perf-select-star': {
    title: 'Consulta SELECT *',
    description: 'Obtiene todas las columnas.',
    suggestion: 'Seleccionar solo las columnas necesarias.',
  },
  'perf-no-index-hint': {
    title: 'find de MongoDB sin lean()',
    description: 'lean() mejora el rendimiento.',
    suggestion: 'Agregar .lean().',
  },
  'perf-string-concat-loop': {
    title: 'Concatenacion de cadenas en bucle',
    description: 'Ineficiente.',
    suggestion: 'Usar Array.join().',
  },
  'perf-python-list-comprehension': {
    title: 'Bucle con append en lugar de comprension de lista',
    description: 'Mas lento que la comprension.',
    suggestion: 'Usar comprension de lista.',
  },
  'perf-python-plus-concat': {
    title: 'Concatenacion excesiva de cadenas con +',
    description: 'Crea objetos intermedios.',
    suggestion: 'Usar f-strings o join().',
  },
  'perf-python-time-sleep': {
    title: 'time.sleep() bloqueante',
    description: 'Bloquea el hilo.',
    suggestion: 'Usar asyncio.sleep().',
  },
  'perf-django-no-select-related': {
    title: 'QuerySet sin select_related/prefetch_related',
    description: 'Causa consultas N+1.',
    suggestion: 'Agregar .select_related().',
  },
  'perf-django-count-vs-len': {
    title: 'Uso de len() en QuerySet en lugar de .count()',
    description: 'Obtiene todas las filas.',
    suggestion: 'Usar .count().',
  },
  'perf-django-all-in-template': {
    title: 'Consulta .all() sin filtrar',
    description: 'Puede cargar la tabla completa.',
    suggestion: 'Agregar paginacion.',
  },
  'perf-spread-in-reduce': {
    title: 'Operador spread en reduce (copia O(n^2))',
    description: 'Copia el acumulador en cada iteracion.',
    suggestion: 'Mutar el acumulador directamente.',
  },
  'perf-json-parse-loop': {
    title: 'JSON.parse() dentro de bucle',
    description: 'Costoso en bucle.',
    suggestion: 'Parsear una vez antes del bucle.',
  },
  'perf-regex-in-loop': {
    title: 'RegExp creado dentro de bucle',
    description: 'Se recompila en cada iteracion.',
    suggestion: 'Mover fuera del bucle.',
  },
  'perf-large-array-spread': {
    title: 'Multiples spreads de arreglo (3+)',
    description: 'Crea copias intermedias.',
    suggestion: 'Usar concat().',
  },
  'perf-no-pagination': {
    title: 'Consulta a base de datos sin limite/paginacion',
    description: 'Puede retornar miles de registros.',
    suggestion: 'Agregar .limit() o paginacion.',
  },
  'perf-unoptimized-image': {
    title: 'Formato de imagen no optimizado',
    description: 'PNG/JPG pueden ser mas pequenos.',
    suggestion: 'Usar WebP o AVIF.',
  },
  'perf-go-string-concat': {
    title: 'Concatenacion de cadenas en bucle de Go',
    description: 'Muchas asignaciones de memoria.',
    suggestion: 'Usar strings.Builder.',
  },
  'perf-go-goroutine-no-limit': {
    title: 'Goroutine creada en bucle sin limite',
    description: 'Puede agotar la memoria.',
    suggestion: 'Usar un pool de workers.',
  },
  'perf-java-string-plus-loop': {
    title: 'Concatenacion de cadenas con += en bucle de Java',
    description: 'Crea objetos intermedios.',
    suggestion: 'Usar StringBuilder.',
  },
  'perf-csharp-tolist-unnecessary': {
    title: '.ToList() antes de operacion LINQ',
    description: 'Fuerza la evaluacion inmediata.',
    suggestion: 'Eliminar el .ToList() intermedio.',
  },
  'perf-csharp-gc-collect': {
    title: 'Llamada manual a GC.Collect()',
    description: 'Perjudica el rendimiento.',
    suggestion: 'Dejar que el runtime gestione el GC.',
  },
  'perf-csharp-string-concat-loop': {
    title: 'Concatenacion de cadenas en bucle de C#',
    description: 'Crea objetos temporales.',
    suggestion: 'Usar StringBuilder.',
  },
  'perf-csharp-sync-over-async': {
    title: 'Bloqueo sincrono sobre asincrono (.Result / .Wait())',
    description: 'Puede causar deadlocks.',
    suggestion: 'Usar await en su lugar.',
  },
  'perf-csharp-exception-control-flow': {
    title: 'Excepcion usada para flujo de control',
    description: 'Costoso.',
    suggestion: 'Usar TryParse, TryGetValue.',
  },
  'perf-csharp-ef-no-tracking': {
    title: 'Consulta EF sin AsNoTracking',
    description: 'Rastrea entidades innecesariamente.',
    suggestion: 'Agregar .AsNoTracking().',
  },
  'perf-csharp-nested-foreach': {
    title: 'Bucle foreach anidado (O(n^2))',
    description: 'Puede ser O(n^2).',
    suggestion: 'Usar Dictionary/HashSet.',
  },
  'perf-php-query-in-loop': {
    title: 'Consulta a base de datos dentro de bucle (PHP)',
    description: 'Problema N+1.',
    suggestion: 'Obtener todo antes del bucle.',
  },
  'perf-php-file-get-contents': {
    title: 'file_get_contents() para peticiones HTTP',
    description: 'Lento y carece de manejo de errores.',
    suggestion: 'Usar cURL o Guzzle.',
  },
  'perf-laravel-no-eager-loading': {
    title: 'Posible consulta N+1 — falta carga anticipada',
    description: 'Consultas N+1.',
    suggestion: 'Cargar anticipadamente con ::with().',
  },
  'perf-laravel-model-all': {
    title: 'Model::all() carga la tabla completa',
    description: 'Carga todo en memoria.',
    suggestion: 'Usar paginate() o chunk().',
  },
  'perf-ruby-n-plus-one': {
    title: 'Posible consulta N+1 (Ruby)',
    description: 'Carga dentro de bucle.',
    suggestion: 'Usar .includes().',
  },
  'perf-kotlin-string-concat': {
    title: 'Concatenacion de cadenas en bucle de Kotlin',
    description: 'Crea objetos intermedios.',
    suggestion: 'Usar buildString.',
  },
  'perf-rust-collect-iter': {
    title: '.collect() seguido inmediatamente de .iter()',
    description: 'Desperdicia una asignacion de memoria.',
    suggestion: 'Encadenar iteradores directamente.',
  },
  'perf-c-realloc-loop': {
    title: 'realloc() dentro de bucle',
    description: 'Copias de memoria repetidas.',
    suggestion: 'Pre-asignar memoria.',
  },

  // ============================================================
  // RENDERING
  // ============================================================
  'render-inline-function': {
    title: 'Funcion flecha en linea en prop JSX',
    description: 'Crea nuevas referencias en cada renderizado.',
    suggestion: 'Extraer a useCallback.',
  },
  'render-inline-object': {
    title: 'Objeto de estilo en linea en JSX',
    description: 'Crea nuevas referencias en cada renderizado.',
    suggestion: 'Mover el estilo fuera del componente.',
  },
  'render-missing-key': {
    title: 'Prop key faltante en renderizado de lista',
    description: 'Debe tener una key unica.',
    suggestion: 'Agregar key={item.id}.',
  },
  'render-large-useeffect': {
    title: 'Cuerpo de useEffect grande',
    description: 'Dificil de mantener.',
    suggestion: 'Dividir en efectos mas pequenos.',
  },
  'render-index-as-key': {
    title: 'Indice de arreglo usado como key',
    description: 'Problemas con reordenamiento.',
    suggestion: 'Usar un identificador unico estable.',
  },
  'render-django-no-cache': {
    title: 'Consulta a base de datos en plantilla Django',
    description: 'Lento en plantillas.',
    suggestion: 'Mover la consulta a la vista.',
  },
  'render-django-unescaped': {
    title: 'Variable de plantilla sin escapar con |safe',
    description: 'Desactiva el escape automatico.',
    suggestion: 'Eliminar |safe o sanitizar.',
  },
  'render-usestate-object': {
    title: 'useState con objeto (considerar useReducer)',
    description: 'Puede causar re-renderizados innecesarios.',
    suggestion: 'Usar useReducer o dividir el estado.',
  },
  'render-no-memo-component': {
    title: 'Componente con props desestructuradas sin envolver en memo',
    description: 'Puede re-renderizarse innecesariamente.',
    suggestion: 'Envolver con React.memo.',
  },
  'render-useeffect-no-deps': {
    title: 'useEffect sin arreglo de dependencias',
    description: 'Se ejecuta en cada renderizado.',
    suggestion: 'Agregar arreglo de dependencias.',
  },
  'render-large-component': {
    title: 'Componente grande detectado — verificar tamano',
    description: 'Los componentes grandes son dificiles de probar.',
    suggestion: 'Dividir en sub-componentes.',
  },
  'render-dangerouslysetinnerhtml': {
    title: 'Uso de dangerouslySetInnerHTML',
    description: 'Evita el escape de React. Riesgo de XSS.',
    suggestion: 'Sanitizar con DOMPurify.',
  },
  'render-razor-raw-html': {
    title: '@Html.Raw() en vista Razor',
    description: 'Evita la codificacion automatica.',
    suggestion: 'Usar @Model.Property.',
  },
  'render-razor-viewbag': {
    title: 'Uso de ViewBag en vista Razor',
    description: 'Dinamico y propenso a errores.',
    suggestion: 'Usar ViewModels fuertemente tipados.',
  },
  'render-php-echo-raw': {
    title: 'Salida sin escapar en Blade ({!! !!})',
    description: 'Evita el escape automatico de Blade.',
    suggestion: 'Usar {{ $variable }}.',
  },
  'render-swift-main-thread': {
    title: 'Actualizacion de UI en hilo secundario (Swift)',
    description: 'Las actualizaciones de UI deben estar en el hilo principal.',
    suggestion: 'Usar DispatchQueue.main.async.',
  },
  'render-kotlin-findviewbyid': {
    title: 'Uso de findViewById() (Android)',
    description: 'Verboso y propenso a errores.',
    suggestion: 'Usar ViewBinding.',
  },

  // ============================================================
  // ARCHITECTURE
  // ============================================================
  'arch-circular-import': {
    title: 'Importacion relativa al padre detectada',
    description: 'Puede indicar dependencias circulares.',
    suggestion: 'Usar alias de rutas.',
  },
  'arch-god-function': {
    title: 'Funcion potencialmente grande',
    description: 'Puede estar haciendo demasiado.',
    suggestion: 'Extraer en funciones mas pequenas.',
  },
  'arch-mixed-concerns': {
    title: 'Mezcla de responsabilidades de API y DOM',
    description: 'Viola la separacion de responsabilidades.',
    suggestion: 'Separar la API del DOM.',
  },
  'arch-env-direct': {
    title: 'Acceso directo a process.env',
    description: 'Acceso a variables de entorno disperso.',
    suggestion: 'Centralizar en un modulo de configuracion.',
  },
  'arch-python-circular': {
    title: 'Indicacion de importacion circular',
    description: 'Problema de acoplamiento.',
    suggestion: 'Usar inyeccion de dependencias.',
  },
  'arch-django-fat-view': {
    title: 'Vista/viewset con demasiada logica',
    description: 'Mover la logica de negocio a servicios.',
    suggestion: 'Extraer a services.py.',
  },
  'arch-django-logic-in-serializer': {
    title: 'Logica de negocio en serializer',
    description: 'Solo deberia manejar validacion.',
    suggestion: 'Mover a la capa de servicios.',
  },
  'arch-python-god-class': {
    title: 'Clase dios con demasiados metodos',
    description: 'Viola el Principio de Responsabilidad Unica (SRP).',
    suggestion: 'Dividir en clases mas pequenas.',
  },
  'arch-django-import-settings': {
    title: 'Importacion directa de la configuracion de Django',
    description: 'Crea acoplamiento fuerte.',
    suggestion: 'Usar un helper de configuracion centralizado.',
  },
  'arch-barrel-reexport': {
    title: 'Patron de re-exportacion barrel',
    description: 'Puede causar dependencias circulares.',
    suggestion: 'Importar directamente desde el origen.',
  },
  'arch-deep-import': {
    title: 'Importacion relativa profunda (4+ niveles arriba)',
    description: 'Estructura de modulos deficiente.',
    suggestion: 'Usar alias de rutas.',
  },
  'arch-hardcoded-url': {
    title: 'URL de API codificada directamente',
    description: 'No permite cambiar entre entornos.',
    suggestion: 'Usar configuracion de entorno.',
  },
  'arch-business-in-controller': {
    title: 'Logica de negocio compleja en el manejador de ruta',
    description: 'Los manejadores deben ser delgados.',
    suggestion: 'Extraer a la capa de servicios.',
  },
  'arch-go-package-naming': {
    title: 'Nombre generico de paquete Go (util/helper/common)',
    description: 'Organizacion deficiente.',
    suggestion: 'Nombrar segun su proposito.',
  },
  'arch-go-interface-too-large': {
    title: 'Interfaz Go grande (10+ metodos)',
    description: 'Viola el Principio de Segregacion de Interfaces (ISP).',
    suggestion: 'Dividir en interfaces mas pequenas.',
  },
  'arch-java-god-class': {
    title: 'Clase Java muy grande (clase dios)',
    description: 'Viola el Principio de Responsabilidad Unica (SRP).',
    suggestion: 'Dividir en clases mas pequenas.',
  },
  'arch-csharp-static-helper': {
    title: 'Clase estatica helper/utility',
    description: 'Dificil de probar.',
    suggestion: 'Convertir en servicio inyectable.',
  },
  'arch-csharp-new-in-constructor': {
    title: 'Instanciacion directa en lugar de inyeccion de dependencias',
    description: 'Acoplamiento fuerte.',
    suggestion: 'Usar inyeccion por constructor.',
  },
  'arch-csharp-logic-in-view': {
    title: 'Logica en vista Razor',
    description: 'Viola la separacion de responsabilidades.',
    suggestion: 'Mover al controlador/ViewModel.',
  },
  'arch-csharp-hardcoded-url': {
    title: 'URL codificada directamente en codigo C#',
    description: 'No permite cambiar entre entornos.',
    suggestion: 'Usar appsettings.json.',
  },
  'arch-php-global-function': {
    title: 'Funcion independiente grande (PHP)',
    description: 'Deberia organizarse en clases.',
    suggestion: 'Refactorizar en una clase.',
  },
  'arch-php-mixed-html': {
    title: 'PHP y HTML mezclados',
    description: 'Viola la separacion de responsabilidades.',
    suggestion: 'Usar un motor de plantillas.',
  },
  'arch-ruby-fat-model': {
    title: 'Modelo ActiveRecord con demasiada logica',
    description: 'Extraer en concerns/servicios.',
    suggestion: 'Usar concerns u objetos de servicio.',
  },
  'arch-kotlin-god-class': {
    title: 'Clase Kotlin grande',
    description: 'Viola el Principio de Responsabilidad Unica (SRP).',
    suggestion: 'Dividir en clases mas pequenas.',
  },

  // ============================================================
  // DATABASE
  // ============================================================
  'db-raw-sql-interpolation': {
    title: 'Consulta SQL con interpolacion de cadenas',
    description: 'Vulnerable a inyeccion SQL.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'db-no-limit': {
    title: 'Consulta sin LIMIT',
    description: 'Puede retornar resultados sin limite.',
    suggestion: 'Agregar un limite.',
  },
  'db-select-all': {
    title: 'Consulta SELECT * FROM',
    description: 'Obtiene todas las columnas.',
    suggestion: 'Especificar las columnas necesarias.',
  },
  'db-hardcoded-credentials': {
    title: 'Credenciales de base de datos codificadas directamente',
    description: 'Deberian usar variables de entorno.',
    suggestion: 'Usar variables de entorno.',
  },
  'db-no-transaction': {
    title: 'Multiples operaciones de BD sin transaccion',
    description: 'Riesgo de inconsistencia de datos.',
    suggestion: 'Envolver en una transaccion.',
  },
  'db-n-plus-one': {
    title: 'Posible patron de consulta N+1',
    description: 'Consulta dentro de bucle.',
    suggestion: 'Usar consultas por lote o includes.',
  },
  'db-django-raw-sql': {
    title: 'SQL crudo via cursor de conexion Django',
    description: 'Evita las protecciones del ORM.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'db-django-no-index': {
    title: 'Modelo Django sin Meta.indexes',
    description: 'Faltan indices para rendimiento.',
    suggestion: 'Agregar indices en Meta.',
  },
  'db-django-save-loop': {
    title: 'Model.save() dentro de un bucle',
    description: 'N consultas UPDATE individuales.',
    suggestion: 'Usar bulk_update.',
  },
  'db-django-create-loop': {
    title: 'Model.objects.create() dentro de un bucle',
    description: 'N consultas INSERT individuales.',
    suggestion: 'Usar bulk_create.',
  },
  'db-csharp-sql-string-concat': {
    title: 'SQL con concatenacion de cadenas en C#',
    description: 'Riesgo de inyeccion SQL.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'db-csharp-ef-save-in-loop': {
    title: 'SaveChanges() dentro de un bucle',
    description: 'N viajes de ida y vuelta a la base de datos.',
    suggestion: 'Llamar una vez despues del bucle.',
  },
  'db-csharp-ef-include-all': {
    title: 'Multiples llamadas .Include()',
    description: 'Carga datos excesivos.',
    suggestion: 'Solo incluir lo que necesitas.',
  },
  'db-csharp-ef-no-where': {
    title: 'Consulta EF sin .Where()',
    description: 'Carga la tabla completa.',
    suggestion: 'Agregar clausula .Where().',
  },
  'db-php-sql-concat': {
    title: 'Inyeccion SQL via concatenacion (PHP)',
    description: 'Vulnerable.',
    suggestion: 'Usar sentencias preparadas con PDO.',
  },
  'db-php-mysql-deprecated': {
    title: 'Funciones mysql_* obsoletas',
    description: 'Eliminadas en PHP 7+.',
    suggestion: 'Migrar a PDO.',
  },
  'db-ruby-raw-sql': {
    title: 'Inyeccion SQL via interpolacion (Ruby)',
    description: 'Vulnerable.',
    suggestion: 'Usar consultas parametrizadas.',
  },
  'db-kotlin-sql-concat': {
    title: 'Inyeccion SQL via concatenacion de cadenas (Kotlin/Java)',
    description: 'Vulnerable.',
    suggestion: 'Usar parametros con nombre de JPA.',
  },

  // ============================================================
  // STRUCTURAL (dynamic templates with placeholders)
  // ============================================================
  'struct-large-file': {
    title: 'Archivo grande ({0} lineas)',
    description: '{1} tiene {0} lineas. Los archivos grandes son dificiles de mantener y entender.',
    suggestion: 'Dividir en modulos mas pequenos y enfocados. Cada archivo debe tener una sola responsabilidad.',
  },
  'struct-long-function': {
    title: 'Funcion larga: {0} ({1} lineas)',
    description: 'La funcion "{0}" tiene {1} lineas. Las funciones largas son dificiles de probar y entender.',
    suggestion: 'Extraer bloques logicos en funciones auxiliares mas pequenas. Cada funcion debe hacer una sola cosa.',
  },
  'struct-high-complexity': {
    title: 'Alta complejidad: {0} (complejidad: {1})',
    description: 'La funcion "{0}" tiene complejidad ciclomatica de {1}. Las funciones complejas son propensas a errores y dificiles de probar.',
    suggestion: 'Reducir ramificaciones extrayendo condiciones en funciones con nombres descriptivos, usando retornos tempranos o aplicando patrones de tabla.',
  },
  'struct-deep-nesting': {
    title: 'Anidamiento profundo en {0} ({1} niveles)',
    description: 'La funcion "{0}" tiene {1} niveles de anidamiento. El anidamiento profundo reduce la legibilidad.',
    suggestion: 'Usar retornos tempranos (guard clauses), extraer logica anidada en funciones, o aplanar con async/await.',
  },
  'struct-too-many-params': {
    title: 'Demasiados parametros: {0} ({1} params)',
    description: 'La funcion "{0}" toma {1} parametros. Muchos parametros hacen la API dificil de usar y sugieren que la funcion hace demasiado.',
    suggestion: 'Agrupar parametros relacionados en un objeto de opciones/configuracion, o dividir la funcion en mas pequenas.',
  },
  'struct-async-no-error': {
    title: 'Async sin manejo de errores: {0}',
    description: 'La funcion async "{0}" no tiene try/catch. Los rechazos de promesas no manejados pueden colapsar el proceso.',
    suggestion: 'Envolver la logica async en try/catch, o asegurar que el llamador maneje los errores.',
  },
  'struct-god-class': {
    title: 'Clase dios: {0} ({1} metodos)',
    description: 'La clase "{0}" tiene {1} metodos. Esto probablemente viola el Principio de Responsabilidad Unica.',
    suggestion: 'Dividir en clases mas pequenas usando composicion. Agrupar metodos relacionados en clases enfocadas separadas.',
  },
  'struct-duplicate-code': {
    title: 'Codigo duplicado detectado',
    description: 'Se encontraron bloques de codigo similares. El codigo duplicado aumenta el costo de mantenimiento.',
    suggestion: 'Extraer el codigo duplicado en una funcion o modulo compartido.',
  },
};
