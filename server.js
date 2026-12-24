const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Inline Data Schemas
const PatientSchema = new mongoose.Schema({
    name: String,
    tokenNumber: Number,
    status: { type: String, enum: ['waiting', 'serving', 'completed'], default: 'waiting' }
});

const ClinicSchema = new mongoose.Schema({
    clinicId: { type: String, unique: true },
    currentAverageConsultationTime: { type: Number, default: 10 },
    queue: [PatientSchema]
});

const Clinic = mongoose.model('Clinic', ClinicSchema);

// Failover Memory Store Engine (Runs smoothly if MongoDB daemon isn't turned on)
global.memoryDb = {
    "main_hub": { clinicId: "main_hub", currentAverageConsultationTime: 10, queue: [] }
};
let databaseRunning = false;

io.on('connection', (socket) => {
    // Join Clinic Room Channel Matrix
    socket.on('join_clinic', async (clinicId) => {
        socket.join(clinicId);
        let state = databaseRunning ? await Clinic.findOne({ clinicId }) : global.memoryDb[clinicId];
        if (databaseRunning && !state) state = await Clinic.create({ clinicId, queue: [] });
        socket.emit('queue_state', state);
    });

    // Handle Entry Addition
    socket.on('add_patient', async ({ clinicId, name }) => {
        let state = databaseRunning ? await Clinic.findOne({ clinicId }) : global.memoryDb[clinicId];
        const nextToken = state.queue.length + 1;
        
        state.queue.push({ name, tokenNumber: nextToken, status: 'waiting' });
        if (databaseRunning) { await state.save(); }
        
        io.to(clinicId).emit('queue_updated', state);
    });

    // Handle Token State Advancement ("Call Next")
    socket.on('next_patient', async ({ clinicId }) => {
        let state = databaseRunning ? await Clinic.findOne({ clinicId }) : global.memoryDb[clinicId];
        
        const activeServing = state.queue.find(p => p.status === 'serving');
        if (activeServing) activeServing.status = 'completed';

        const nextWaiting = state.queue.find(p => p.status === 'waiting');
        if (nextWaiting) nextWaiting.status = 'serving';

        if (databaseRunning) { await state.save(); }
        io.to(clinicId).emit('queue_updated', state);
    });

    // Configure Consultation Average Timing
    socket.on('set_custom_time', async ({ clinicId, time }) => {
        let state = databaseRunning ? await Clinic.findOne({ clinicId }) : global.memoryDb[clinicId];
        state.currentAverageConsultationTime = time;
        if (databaseRunning) { await state.save(); }
        io.to(clinicId).emit('queue_updated', state);
    });

    // Reset Engine Workspace Status
    socket.on('reset_all_state', async ({ clinicId }) => {
        let state = databaseRunning ? await Clinic.findOne({ clinicId }) : global.memoryDb[clinicId];
        state.queue = [];
        if (databaseRunning) { await state.save(); }
        io.to(clinicId).emit('queue_updated', state);
    });
});

// Port Binding & DB Connection Protocol
// On Vercel there is no local MongoDB, so the memory store is used unless MONGODB_URI is set.
const PORT = process.env.PORT || 5000;
const MONGO = process.env.MONGODB_URI || (process.env.VERCEL ? '' : 'mongodb://127.0.0.1:27017/queuecure');
if (MONGO) {
    mongoose.connect(MONGO, { serverSelectionTimeoutMS: 4000 })
        .then(() => { databaseRunning = true; console.log("MongoDB connected."); })
        .catch(() => { console.log("MongoDB not found, using the memory store."); });
}
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
