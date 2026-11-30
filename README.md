# Mensajero WebRTC en dos nodos Docker

Laboratorio individual de Sistemas Distribuidos de la UTP. La propuesta conecta dos navegadores mediante WebRTC y dos servidores de señalización desplegados con Docker Compose.

- [Informe de investigación](docs/Investigacion.pdf)
- [Fuentes de los cuatro diagramas UML](docs/uml/)
- [Bitácora de trabajo](BITACORA.md)

La fase de investigación está preparada para revisión docente. La construcción comienza después de la aprobación de la arquitectura.

## Avance experimental por consola

Con Git, Docker y Compose instalados, selecciona esta rama y ejecuta:

```sh
git switch avance-consola
docker compose up --build
```

En dos terminales, ejecuta respectivamente `docker compose exec node-a npm run cli` y `docker compose exec node-b npm run cli`. Espera la presencia de ambos y escribe un mensaje en cada terminal. En una tercera, `docker compose logs node-a node-b` permite comparar el mismo id al emitir y recibir. B resuelve node-a por DNS de Docker. Cierra con Ctrl+D y detén los servicios con `docker compose down`.
