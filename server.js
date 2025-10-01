
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const actionCards = [
  {id:1,type:'action',text:'Mimez un pré-job briefing'},
  {id:2,type:'action',text:'Un collègue arrive en retard. Expliquez'},
  {id:3,type:'action',text:'Un membre ne comprend pas son rôle'},
  {id:4,type:'action',text:'L'équipe veut commencer sans briefing'},
  {id:5,type:'action',text:'Alarme → minute d'arrêt'}
];
const qcmCards = [
  {id:41,type:'qcm',question:'Quand faire une minute d'arrêt ?',choices:['Avant tâche','Imprévu','Toutes les h','Jamais'],answer:1},
  {id:42,type:'qcm',question:'Que signifie PFI ?',choices:['Proc Formation','Pratiques Fiabilisation','Plan Fin Inter','Problème Fonctionnement'],answer:1}
];
const fullDeck = [...actionCards,...qcmCards].sort(()=>Math.random()-0.5);

const rooms = {};
function makeCode(){ return Math.random().toString(36).substring(2,6).toUpperCase(); }

app.use(express.static(join(__dirname,'public')));

io.on('connection', socket => {
  socket.on('createRoom',()=>{
    const code = makeCode();
    rooms[code] = {players:[],deck:[...fullDeck],current:null};
    socket.join(code);
    rooms[code].players.push({id:socket.id,name:'',role:null,pos:0});
    socket.emit('roomCreated',code);
  });
  socket.on('joinRoom',({code,name})=>{
    code = code.toUpperCase();
    if(!rooms[code]) return socket.emit('err','Code invalide');
    if(rooms[code].players.length>=4) return socket.emit('err','Salle pleine');
    socket.join(code);
    const roles = ['Électricien','Pilote procédé','Chef équipe','QA'];
    const used = rooms[code].players.map(p=>p.role);
    const avail = roles.filter(r=>!used.includes(r));
    const role = avail.length?avail[0]:roles[Math.floor(Math.random()*4)];
    rooms[code].players.push({id:socket.id,name,role,pos:0});
    io.to(code).emit('players',rooms[code].players);
  });
  socket.on('rollDice',()=>{
    const code = getRoom(socket.id);
    if(!code) return;
    const dice = 1+Math.floor(Math.random()*6);
    io.to(code).emit('diceRolled',dice);
  });
  socket.on('drawCard',()=>{
    const code = getRoom(socket.id);
    if(!code) return;
    const room = rooms[code];
    if(room.deck.length===0) return io.to(code).emit('deckEmpty');
    const card = room.deck.pop();
    room.current = card;
    io.to(code).emit('cardDrawn',card);
  });
  socket.on('answerQcm',({correct})=>{
    const code = getRoom(socket.id);
    io.to(code).emit('qcmAnswered',correct);
  });
  socket.on('movePawn',({id,steps})=>{
    const code = getRoom(socket.id);
    const p = rooms[code].players.find(x=>x.id===id);
    p.pos = Math.max(0,Math.min(35,p.pos+steps));
    io.to(code).emit('pawnMoved',rooms[code].players);
    if(p.pos===35) io.to(code).emit('winner',p.id);
  });
  socket.on('disconnect',()=>{
    for(const c in rooms){
      rooms[c].players = rooms[c].players.filter(pl=>pl.id!==socket.id);
      io.to(c).emit('players',rooms[c].players);
      if(rooms[c].players.length===0) delete rooms[c];
    }
  });
  function getRoom(id){ for(const c in rooms) if(rooms[c].players.some(p=>p.id===id)) return c; return null; }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT,()=>console.log('🚀 Server port',PORT));
