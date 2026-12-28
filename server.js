const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

io.on("connection", (socket) => {
    console.log("Spieler verbunden:", socket.id);

    socket.on("buzz", (name) => {
        io.emit("buzz", {
            name: name,
            id: socket.id
        });
    });

    socket.on("disconnect", () => {
        console.log("Spieler getrennt:", socket.id);
    });
});

server.listen(3000, "0.0.0.0", () => {
    console.log("Jeopardy läuft auf http://localhost:3000");
});
