
import { io } from 'https://esm.sh/socket.io-client@4.7.5'
const socket = io(`${location.protocol}//${location.hostname}:3001`);
socket.on('connect',()=>console.log('Connecté'));
