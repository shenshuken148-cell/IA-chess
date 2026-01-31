# 🎯 Ajedrez Multijugador con IA

Aplicación web completa de ajedrez multijugador con soporte para jugar contra bots de IA (Stockfish).

## 📁 Estructura del Proyecto

```
chess-multiplayer/
│
├── server.js              # Servidor Node.js con Express y Socket.io
├── package.json           # Dependencias del proyecto
│
└── public/
    ├── index.html         # Interfaz principal
    ├── style.css          # Estilos
    └── client.js          # Lógica del cliente
```

## 🚀 Instalación

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Iniciar el servidor:**
   ```bash
   npm start
   ```

3. **Abrir en el navegador:**
   ```
   http://localhost:3000
   ```

## 🎮 Características

### ✅ Funcionalidades Implementadas

1. **Sistema de Salas**
   - Crear sala nueva con ID único
   - Unirse a sala mediante ID
   - Máximo 2 jugadores por sala

2. **Juego Multijugador**
   - Sincronización en tiempo real con Socket.io
   - Validación de movimientos con chess.js
   - Tablero visual con chessboard.js

3. **Inteligencia Artificial**
   - Integración con Stockfish.js
   - Jugar contra el bot cuando no hay segundo jugador
   - Nivel de dificultad configurable

4. **Chat en Vivo**
   - Mensajes instantáneos entre jugadores
   - Historial de conversación

5. **Control de Turnos**
   - Solo puedes mover tus propias piezas
   - Validación estricta de turnos
   - Indicador visual del turno actual

## 🔐 Manejo de Turnos - Explicación Detallada

### En el Cliente (client.js)

```javascript
function onDragStart(source, piece, position, orientation) {
  // 1. Verificar si el juego terminó
  if (game.game_over()) return false;
  
  // 2. No permitir mover piezas del oponente
  // Las piezas blancas empiezan con 'w', las negras con 'b'
  if ((playerColor === 'white' && piece.search(/^b/) !== -1) ||
      (playerColor === 'black' && piece.search(/^w/) !== -1)) {
    return false;
  }
  
  // 3. Verificar que sea tu turno
  // game.turn() retorna 'w' para blancas, 'b' para negras
  if ((playerColor === 'white' && game.turn() === 'b') ||
      (playerColor === 'black' && game.turn() === 'w')) {
    return false;
  }
}
```

### En el Servidor (server.js)

```javascript
socket.on('makeMove', ({ roomId, move, fen }) => {
  const room = rooms.get(roomId);
  
  // 1. Buscar al jugador en la sala
  const player = room.players.find(p => p.id === socket.id);
  
  // 2. Verificar que es el turno del color correcto
  if (!player || player.color !== room.turn) {
    socket.emit('error', 'No es tu turno');
    return;
  }
  
  // 3. Actualizar el turno
  room.turn = room.turn === 'white' ? 'black' : 'white';
  
  // 4. Broadcast del movimiento
  io.to(roomId).emit('moveMade', { move, fen, turn: room.turn });
});
```

### Flujo de Validación

1. **Cliente intenta mover pieza:**
   - ¿Es tu color? → Si no, bloquear
   - ¿Es tu turno? → Si no, bloquear
   - ¿Movimiento válido? → chess.js valida reglas

2. **Servidor recibe movimiento:**
   - ¿Sala existe? → Si no, error
   - ¿Color correcto? → Si no, error
   - ¿Turno correcto? → Si no, error
   - Todo OK → Actualizar y transmitir

3. **Ambos clientes actualizan:**
   - Reciben nuevo FEN (posición)
   - Actualizan tablero visual
   - Cambian indicador de turno

## 🤖 Configuración de Stockfish

El bot utiliza Stockfish.js cargado desde CDN. Puedes ajustar la dificultad en `client.js`:

```javascript
stockfish.postMessage('setoption name Skill Level value 5');
// Valores: 0 (fácil) - 20 (máximo)
```

## 📡 Eventos de Socket.io

### Cliente → Servidor
- `createRoom` - Crear nueva sala
- `joinRoom` - Unirse a sala
- `playWithBot` - Iniciar partida vs bot
- `makeMove` - Realizar movimiento
- `sendMessage` - Enviar mensaje de chat

### Servidor → Cliente
- `roomCreated` - Sala creada exitosamente
- `roomJoined` - Unido a sala
- `gameStart` - Iniciar partida
- `moveMade` - Movimiento realizado
- `newMessage` - Nuevo mensaje de chat
- `playerDisconnected` - Jugador desconectado
- `error` - Error en operación

## 🎨 Personalización

### Cambiar colores del tablero
En `index.html`, después de crear el tablero:

```javascript
const config = {
  // ... configuración existente
  pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
};
```

### Ajustar nivel del bot
En `client.js`, función `initializeStockfish()`:

```javascript
stockfish.postMessage('setoption name Skill Level value 10'); // 0-20
stockfish.postMessage('go depth 15'); // Profundidad de búsqueda
```

## 🐛 Solución de Problemas

### El bot no mueve
- Verificar que Stockfish.js se cargó correctamente
- Abrir consola del navegador para ver errores
- Probar con otro navegador (Chrome/Firefox recomendados)

### Movimientos no sincronizados
- Verificar conexión a internet
- Reiniciar servidor
- Limpiar caché del navegador

### Sala llena al intentar unirse
- El creador debe estar conectado
- Verificar que el ID sea correcto
- Crear una nueva sala si persiste

## 📄 Licencia

MIT - Uso libre para proyectos personales y comerciales.

## 🤝 Contribuciones

¡Las contribuciones son bienvenidas! Algunas ideas:
- Sistema de ELO/ranking
- Historial de partidas
- Tiempo límite por movimiento
- Diferentes temas visuales
- Análisis de partida con Stockfish
