const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

io.on("connection", (socket) => {
  console.log("Spieler verbunden:", socket.id);

  socket.on("joinGame", (name) => {
    socket.name = name;
    io.emit("playerJoined", name);
  });

  socket.on("updateScore", (data) => {
    io.emit("scoreUpdated", data);
  });

  socket.on("disconnect", () => {
    console.log("Spieler getrennt");
  });
});

server.listen(process.env.PORT || 3000, () => {
  console.log("Jeopardy Server läuft!");
});
