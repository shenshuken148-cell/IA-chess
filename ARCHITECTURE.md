# 🏗️ Arquitectura del Sistema de Ajedrez Multijugador

## Diagrama de Flujo de Comunicación

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENTE 1 (Blancas)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐   │
│  │  index.html  │  │  client.js   │  │  Chessboard.js     │   │
│  │  (UI/Vista)  │◄─┤  (Lógica)    │◄─┤  Chess.js          │   │
│  └──────┬───────┘  └──────┬───────┘  └────────────────────┘   │
│         │                  │                                     │
│         │                  │ Socket.io                          │
│         └──────────────────┼────────────────┐                  │
└────────────────────────────┼────────────────┼──────────────────┘
                             │                │
                             ▼                │
         ┌───────────────────────────────────┼──────────────────┐
         │         SERVIDOR (Node.js)        │                  │
         │  ┌─────────────────────────────┐  │                  │
         │  │      server.js              │  │                  │
         │  │  ┌──────────────────────┐   │  │                  │
         │  │  │  Express Server      │   │  │                  │
         │  │  │  - Servir archivos   │   │  │                  │
         │  │  └──────────────────────┘   │  │                  │
         │  │  ┌──────────────────────┐   │  │                  │
         │  │  │  Socket.io Server    │   │  │                  │
         │  │  │  - Gestión de salas  │   │  │                  │
         │  │  │  - Validación turnos │   │  │                  │
         │  │  │  - Broadcast moves   │   │  │                  │
         │  │  └──────────────────────┘   │  │                  │
         │  │  ┌──────────────────────┐   │  │                  │
         │  │  │  Rooms (Map)         │   │  │                  │
         │  │  │  - roomId → data     │   │  │                  │
         │  │  └──────────────────────┘   │  │                  │
         │  └─────────────────────────────┘  │                  │
         └───────────────────────────────────┼──────────────────┘
                             ▲                │
                             │ Socket.io      │
         ┌───────────────────┼────────────────┘                  
         │                   │                                     
┌────────┼───────────────────┼─────────────────────────────────┐
│        │                   │      CLIENTE 2 (Negras/Bot)     │
│  ┌─────┴────────┐  ┌───────┴──────┐  ┌────────────────────┐ │
│  │  index.html  │  │  client.js   │  │  Stockfish.js      │ │
│  │  (UI/Vista)  │◄─┤  (Lógica)    │◄─┤  (Solo para Bot)   │ │
│  └──────────────┘  └──────────────┘  └────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

## 🔄 Flujo de un Movimiento (Paso a Paso)

### Jugador Humano mueve:

```
1. USUARIO arrastra pieza
   └─► onDragStart()
       ├─► ✓ Verificar: ¿Es mi pieza?
       ├─► ✓ Verificar: ¿Es mi turno?
       └─► ✓ Permitir arrastre

2. USUARIO suelta pieza
   └─► onDrop()
       └─► chess.js valida movimiento
           ├─► ✗ INVÁLIDO → snapback (volver pieza)
           └─► ✓ VÁLIDO → Continuar

3. CLIENTE emite evento
   socket.emit('makeMove', {
     roomId: 'ABC123',
     move: { from: 'e2', to: 'e4' },
     fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR'
   })

4. SERVIDOR recibe y valida
   ├─► ✓ ¿Sala existe?
   ├─► ✓ ¿Es jugador válido?
   ├─► ✓ ¿Es su turno?
   └─► ✓ Todo OK → Actualizar sala

5. SERVIDOR broadcast a todos
   io.to(roomId).emit('moveMade', {
     move: {...},
     fen: 'nueva posición',
     turn: 'black'
   })

6. AMBOS CLIENTES actualizan
   ├─► game.load(fen) → Actualizar estado
   ├─► board.position(fen) → Actualizar visual
   └─► updateStatus() → Cambiar turno UI

7. SI es BOT y su turno
   └─► makeBotMove()
       └─► Stockfish calcula → Repite proceso desde paso 3
```

## 🗄️ Estructura de Datos

### Objeto Room (servidor)
```javascript
{
  id: 'ABC123',
  players: [
    { id: 'socket-id-1', name: 'Juan', color: 'white' },
    { id: 'socket-id-2', name: 'María', color: 'black' }
  ],
  gameState: 'rnbqkbnr/pppppppp/...',  // FEN string
  turn: 'white',                        // Turno actual
  chat: [
    { playerName: 'Juan', message: 'Hola!', timestamp: '...' }
  ],
  isBot: false                          // true si juega contra bot
}
```

### Variables del Cliente
```javascript
let game;           // Instancia de Chess() - reglas y estado
let board;          // Instancia de Chessboard() - visualización
let playerColor;    // 'white' o 'black' - color asignado
let currentRoomId;  // ID de la sala actual
let isPlayingBot;   // true si juega contra IA
let stockfish;      // Instancia del motor Stockfish
```

## 🎯 Puntos Clave de Control de Turnos

### 1️⃣ Validación Visual (onDragStart)
```javascript
// Impide que el usuario pueda arrastrar
if (playerColor === 'white' && piece.startsWith('b')) return false;
if (game.turn() !== playerColor[0]) return false;
```

### 2️⃣ Validación Lógica (chess.js)
```javascript
// chess.js valida reglas del ajedrez
const move = game.move({ from, to });
if (!move) return 'snapback'; // Movimiento ilegal
```

### 3️⃣ Validación de Servidor
```javascript
// Doble verificación en el servidor
if (player.color !== room.turn) {
  socket.emit('error', 'No es tu turno');
  return;
}
```

## 🔐 Seguridad del Sistema

### Capas de Protección:
1. **Cliente**: Interfaz no permite arrastrar piezas incorrectas
2. **Chess.js**: Valida todas las reglas del ajedrez
3. **Servidor**: Verifica identidad y turno del jugador
4. **Socket.io**: Conexiones autenticadas por sala

### Prevención de Trampas:
- ✅ No se puede mover pieza del oponente (validación visual + lógica)
- ✅ No se puede mover fuera de turno (validación servidor)
- ✅ No se pueden hacer movimientos ilegales (chess.js)
- ✅ No se puede acceder a sala sin unirse (Socket.io rooms)

## 📊 Estados del Juego

```
[Inicio]
   ↓
[Menú Principal]
   ├─► [Crear Sala] → [Esperando...] → [Juego Activo]
   ├─► [Unirse] ────────────────────► [Juego Activo]
   └─► [Vs Bot] ─────────────────────► [Juego Activo]
                                           ↓
                                    [Fin del Juego]
                                    (Jaque Mate/Empate)
```

## 🚀 Optimizaciones Implementadas

1. **Sincronización Eficiente**
   - Solo se envía el FEN (posición), no todo el historial
   - Uso de rooms de Socket.io (no broadcast global)

2. **Validación Dual**
   - Cliente valida primero (mejor UX)
   - Servidor valida después (seguridad)

3. **Stockfish Asíncrono**
   - Web Worker no bloquea UI
   - Timeout para simular "pensamiento"

4. **Gestión de Memoria**
   - Salas eliminadas al desconectar
   - Map() en lugar de Object para mejor performance
