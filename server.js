
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD || "JEOPARDY-2026";

let teams = [
  { id: "t1", name: "Team 1", score: 0, color: "#795cff" },
  { id: "t2", name: "Team 2", score: 0, color: "#00b9a8" }
];

let players = [];
let question = {
  text: "",
  answer: "",
  active: false,
  revealed: false,
  locked: false,
  winner: null
};

const admins = new Set();

function sendState() {
  const safePlayers = players.map(p => ({
    id: p.id,
    name: p.name,
    teamId: p.teamId,
    color: p.color,
    online: p.online
  }));

  const publicQuestion = {
    text: question.text,
    active: question.active,
    revealed: question.revealed,
    locked: question.locked,
    winner: question.winner
  };

  io.emit("gameState", {
    teams,
    players: safePlayers,
    question: publicQuestion
  });

  // Die richtige Antwort wird ausschließlich an Admins gesendet.
  for (const id of admins) {
    io.to(id).emit("adminAnswer", question.answer);
  }
}

io.on("connection", socket => {
  socket.on("getState", () => {
    socket.emit("gameState", {
      teams,
      players: players.map(p => ({
        id: p.id,
        name: p.name,
        teamId: p.teamId,
        color: p.color,
        online: p.online
      })),
      question: {
        text: question.text,
        active: question.active,
        revealed: question.revealed,
        locked: question.locked,
        winner: question.winner
      }
    });
  });

  socket.on("adminLogin", password => {
    if (password === ADMIN_PASSWORD) {
      admins.add(socket.id);
      socket.emit("adminResult", true);
      socket.emit("adminAnswer", question.answer);
    } else {
      socket.emit("adminResult", false);
    }
  });

  socket.on("join", data => {
    if (!data || !teams.some(t => t.id === data.teamId)) return;

    const id = "p" + Math.random().toString(36).slice(2, 10);

    const player = {
      id,
      name: String(data.name || "Spieler").slice(0, 24),
      teamId: data.teamId,
      color: teams.find(t => t.id === data.teamId).color,
      online: true,
      socketId: socket.id
    };

    players.push(player);
    socket.data.playerId = id;
    socket.emit("joined", id);
    sendState();
  });

  socket.on("buzz", () => {
    const player = players.find(p => p.id === socket.data.playerId);

    if (!player || !question.active || question.locked) return;

    question.locked = true;
    question.winner = player.id;
    sendState();
  });

  socket.on("adminAction", action => {
    if (!admins.has(socket.id)) return;

    if (action.type === "addTeam" && teams.length < 5) {
      teams.push({
        id: "t" + Math.random().toString(36).slice(2, 8),
        name: "Neues Team",
        score: 0,
        color: ["#795cff", "#00b9a8", "#f06b9a", "#e59a32", "#4386e8"][teams.length]
      });
    }

    if (action.type === "renameTeam") {
      const t = teams.find(t => t.id === action.id);
      if (t) t.name = String(action.name).slice(0, 24);
    }

    if (action.type === "removeTeam" && teams.length > 2) {
      teams = teams.filter(t => t.id !== action.id);
      players = players.filter(p => p.teamId !== action.id);
    }

    if (action.type === "addPlayer") {
      if (teams.some(t => t.id === action.teamId)) {
        players.push({
          id: "p" + Math.random().toString(36).slice(2, 9),
          name: String(action.name || "Spieler").slice(0, 24),
          teamId: action.teamId,
          color: action.color || "#795cff",
          online: false,
          socketId: null
        });
      }
    }

    if (action.type === "renamePlayer") {
      const p = players.find(p => p.id === action.id);
      if (p) p.name = String(action.name).slice(0, 24);
    }

    if (action.type === "movePlayer") {
      const p = players.find(p => p.id === action.id);
      if (p && teams.some(t => t.id === action.teamId)) {
        p.teamId = action.teamId;
      }
    }

    if (action.type === "removePlayer") {
      players = players.filter(p => p.id !== action.id);
    }

    if (action.type === "startQuestion") {
      question = {
        text: String(action.text || "").slice(0, 500),
        answer: String(action.answer || "").slice(0, 300),
        active: true,
        revealed: false,
        locked: false,
        winner: null
      };
    }

    if (action.type === "revealAnswer") {
      question.revealed = true;
    }

    if (action.type === "resetBuzzers") {
      question.locked = false;
      question.winner = null;
    }

    if (action.type === "endQuestion") {
      question.active = false;
    }

    if (action.type === "score") {
      const t = teams.find(t => t.id === action.id);
      if (t) t.score = Math.max(0, t.score + Number(action.delta || 0));
    }

    if (action.type === "resetGame") {
      teams.forEach(t => t.score = 0);
      question = {
        text: "",
        answer: "",
        active: false,
        revealed: false,
        locked: false,
        winner: null
      };
    }

    sendState();
  });

  socket.on("disconnect", () => {
    admins.delete(socket.id);
    const p = players.find(p => p.socketId === socket.id);
    if (p) {
      p.online = false;
      p.socketId = null;
      sendState();
    }
  });
});

server.listen(process.env.PORT || 3000, () => {
  console.log("Jeopardy läuft!");
});
