# Mensajero WebRTC en dos nodos Docker

Laboratorio experimental de Sistemas Distribuidos de la UTP. Cada usuario entra por un nodo diferente. El chat y los archivos funcionan antes de encender la cámara.

## Arranque

Se requieren Git, Docker con Compose v2 o posterior, un navegador con WebRTC, cámara y micrófono para la llamada. Se necesita Internet durante la primera construcción. Con Docker Desktop inicia el motor. En macOS con Homebrew y Colima instala docker, docker-compose y docker-buildx, habilita los plugins en el CLI e inicia Colima.

```sh
git clone https://github.com/BrayanS1101/mensajero-webrtc-utp.git
cd mensajero-webrtc-utp
docker compose up --build
```

En otra terminal ejecuta `docker compose ps`. Abre <https://localhost:8443> para A y <https://localhost:8444> para B. Usa una sola pestaña activa por nodo. El servicio interno de cada nodo escucha en TCP 3000. El proxy publica TCP 8443 y 8444. El navegador negocia los puertos WebRTC dinámicamente.

### Certificado y acceso desde la LAN

Exporta el certificado público después del primer arranque. Impórtalo como autoridad confiable en el almacén del navegador o del sistema de cada equipo de prueba. Comprueba que el navegador reconozca la conexión segura antes de conceder permisos.

```sh
docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt /tmp/mensajero-root.crt
```

En macOS abre Acceso a Llaveros, importa el certificado en el llavero de inicio de sesión, abre sus propiedades y activa la confianza para SSL. Para dos equipos, guarda en un archivo `.env` del proyecto la línea `LAB_HOST=192.168.1.10`, sustituyendo el ejemplo por la IP LAN real del anfitrión. Ejecuta otra vez `docker compose up -d` y abre ambas URL con esa IP. Permite los puertos publicados y la comunicación entre equipos en el firewall. Usa auriculares para evitar acople.

### Primer avance por consola

Cierra las pestañas del mensajero. En terminales separadas ejecuta los dos clientes. Escribe una línea en cada uno y verifica su llegada al opuesto. Ctrl+D cierra cada cliente.

```sh
docker compose exec node-a npm run cli
docker compose exec node-b npm run cli
docker compose logs -f node-a node-b
```

Los logs muestran nodo, sentido, tipo, identificador y texto de la prueba. Al reabrir las pestañas, el chat web circula por el canal WebRTC. Para detener los servicios ejecuta `docker compose down`. El volumen conserva la autoridad local.

## Uso y problemas conocidos

1. Espera **Otro usuario conectado** en ambos extremos. Escribe un mensaje y pulsa **Enviar**.
2. Pulsa **Iniciar llamada**, concede ambos permisos y acepta desde el otro nodo. Durante la llamada puedes silenciar el micrófono, apagar la cámara y colgar.
3. Elige un archivo y pulsa **Enviar archivo**. La barra representa los bytes procesados. El receptor puede descargarlo después de verificar tamaño y SHA-256. Los formatos multimedia compatibles ofrecen vista previa.
4. Si se deniegan permisos, habilítalos en el navegador y vuelve a llamar. Si un extremo se desconecta, vuelve a abrirlo. Un archivo interrumpido debe enviarse de nuevo.
5. La verificación usa memoria proporcional al archivo. En redes que bloqueen la conexión directa configura `ICE_SERVERS` en `.env` con una lista JSON de servidores ICE y vuelve a crear los nodos. Ejemplo de estructura TURN: `[{"urls":"turn:servidor:3478","username":"usuario","credential":"credencial-temporal"}]`. Los clientes reciben estas credenciales. El laboratorio está diseñado para una LAN de confianza y dos usuarios, sin cuentas ni historial persistente.

## Documentación

- [Investigación](docs/Investigacion.pdf)
- [Diagramas UML editables](docs/uml/)
- [Bitácora](BITACORA.md)
- [Manual técnico, manual de usuario y explicación del proyecto](docs/Documento-final.pdf)
- [Video de demostración con ambos navegadores y subtítulos en español](docs/Demostracion.mp4)
- [Rama del primer avance por consola](https://github.com/BrayanS1101/mensajero-webrtc-utp/tree/avance-consola)

## Repetir las pruebas de navegador

Con los servicios en ejecución en localhost, ambos nodos libres, Chrome instalado y Node.js 24 o posterior, ejecuta:

```sh
npm --prefix pruebas ci
npm --prefix pruebas test
```

La prueba abre dos contextos temporales de Chrome con dispositivos multimedia sintéticos. Comprueba presencia, chat, RTP de audio y video, controles, permisos e integridad de archivos en los receptores. El navegador de prueba permite el certificado local en esos contextos. Para uso interactivo sigue las instrucciones de confianza anteriores.
