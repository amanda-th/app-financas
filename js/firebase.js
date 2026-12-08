import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Esta chave pode ser pública. Quem protege os dados são as REGRAS do Realtime Database
// (cada usuário só lê/escreve em financas/<seu uid>).
const firebaseConfig = {
    apiKey: "AIzaSyBRO8iETqoCnvNk-uS3kop1qWYUkHvylS0",
    authDomain: "financas-e5595.firebaseapp.com",
    databaseURL: "https://financas-e5595-default-rtdb.firebaseio.com",
    projectId: "financas-e5595",
    storageBucket: "financas-e5595.firebasestorage.app",
    messagingSenderId: "360293437041",
    appId: "1:360293437041:web:bcb0fee0f05ce4e68d15d0"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);
