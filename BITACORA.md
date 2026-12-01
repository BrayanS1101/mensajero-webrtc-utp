# Bitácora del mensajero WebRTC

## 30 de noviembre de 2026 · Investigación y arquitectura

Sesión asistida por Codex, iniciada aproximadamente a las 18:15 (Bogotá). Se revisó el enunciado, se delimitó el alcance a la rúbrica obligatoria, se consultaron fuentes técnicas, se preparó el PDF y se generaron cuatro diagramas UML. La IA ayudó con investigación, redacción, diagramación y verificación. El estudiante revisará el contenido antes de la sustentación.

El sistema no disponía de Java en el PATH. Para renderizar los diagramas se utilizó PlantUML con el runtime Java incluido en PyCharm. La propuesta queda pendiente de revisión docente.

Tiempo de preparación y verificación del informe en esta sesión: aproximadamente 8 minutos.

## 30 de noviembre · Construcción experimental

Por indicación del usuario se continúa como ejercicio de prueba de Codex. Esta decisión no acredita aprobación docente. Se implementaron los servidores, el enlace por nombre, el cliente de consola y el despliegue con proxy HTTPS. La IA generó el código y preparó las pruebas.

## 30 de noviembre · Integración y verificación de extremo a extremo

Sesión experimental con Codex, aproximadamente de 18:28 a 18:43 (Bogotá). Se instalaron Colima, Docker, Compose, Buildx y FFmpeg. Se probó la rama avance-consola de manera independiente. En main se implementaron chat, audio, video, presencia y transferencias con verificación SHA-256. El primer clon falló al montar el Caddyfile en la VM. Al incluir el archivo en la imagen se pudo levantar el clon y comprobar HTTPS con la autoridad local de Caddy.

Dos sesiones de Chrome con cámara y micrófono sintéticos intercambiaron paquetes RTP de audio y video. Se comprobó la llamada iniciada por ambos extremos, el silencio, el apagado de cámara y el chat sin permisos de captura. Se compararon los hashes de archivos de texto, audio, video, imagen y un binario de 21 MiB. Se interrumpió una transferencia cerrando el receptor y se repitió después de reconectar. También se reinició node-b y se volvió a enviar texto. Se ajustó la activación de pistas para esperar la aceptación y se ocultó el último fotograma al colgar.

La IA intervino en implementación, diagnóstico, diseño y ejecución de pruebas, elaboración del manual y montaje del video de evidencia. La demostración corresponde al laboratorio local con medios sintéticos. La sustentación y la valoración académica corresponden al estudiante y al docente.
