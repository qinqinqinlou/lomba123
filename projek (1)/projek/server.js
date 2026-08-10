/* ========================================
   ECO-MIND BACKEND SERVER
   Authentication & Data Encryption
   ======================================== */

   const express = require('express');
   const cors = require('cors');
   const bcrypt = require('bcryptjs');
   const jwt = require('jsonwebtoken');
   const crypto = require('crypto');
   
   const app = express();
   const PORT = process.env.PORT || 3000;
   const JWT_SECRET = process.env.JWT_SECRET || 'ecomind-secret-key-2026';
   const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'ecomind-encryption-key-32bytes-long!!';
   
   // Middleware
   app.use(cors());
   app.use(express.json({ limit: '10mb' }));
   
   // ========== ENCRYPTION ==========
   function encryptData(text) {
     const cipher = crypto.createCipher('aes-256-cbc', ENCRYPTION_KEY);
     let encrypted = cipher.update(text, 'utf8', 'hex');
     encrypted += cipher.final('hex');
     return encrypted;
   }
   
   function decryptData(encrypted) {
     const decipher = crypto.createDecipher('aes-256-cbc', ENCRYPTION_KEY);
     let decrypted = decipher.update(encrypted, 'hex', 'utf8');
     decrypted += decipher.final('utf8');
     return decrypted;
   }
   
   // ========== IN-MEMORY STORAGE ==========
   let users = [];
   let journals = [];
   
   // ========== AUTH MIDDLEWARE ==========
   function authenticateToken(req, res, next) {
     const authHeader = req.headers['authorization'];
     const token = authHeader && authHeader.split(' ')[1];
     
     if (!token) {
       return res.status(401).json({ error: 'Access denied. No token provided.' });
     }
     
     try {
       const decoded = jwt.verify(token, JWT_SECRET);
       req.user = decoded;
       next();
     } catch (error) {
       return res.status(403).json({ error: 'Invalid token.' });
     }
   }
   
   // ========== ROUTES ==========
   
   // Health check
   app.get('/api/health', (req, res) => {
     res.json({ status: 'ok', message: 'EcoMind API is running' });
   });
   
   // ===== AUTH =====
   app.post('/api/auth/register', async (req, res) => {
     try {
       const { name, email, password } = req.body;
       
       // Validation
       if (!name || !email || !password) {
         return res.status(400).json({ error: 'Semua field wajib diisi' });
       }
       if (password.length < 6) {
         return res.status(400).json({ error: 'Password minimal 6 karakter' });
       }
       
       // Check existing user
       if (users.find(u => u.email === email)) {
         return res.status(400).json({ error: 'Email sudah terdaftar' });
       }
       
       // Hash password
       const salt = await bcrypt.genSalt(10);
       const hashedPassword = await bcrypt.hash(password, salt);
       
       // Create user
       const user = {
         id: Date.now().toString(),
         name,
         email,
         password: hashedPassword,
         points: 0,
         createdAt: new Date().toISOString()
       };
       
       users.push(user);
       
       // Generate token
       const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
       
       res.status(201).json({
         message: 'Registrasi berhasil',
         token,
         user: {
           id: user.id,
           name: user.name,
           email: user.email,
           points: user.points
         }
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   app.post('/api/auth/login', async (req, res) => {
     try {
       const { email, password } = req.body;
       
       if (!email || !password) {
         return res.status(400).json({ error: 'Email dan password wajib diisi' });
       }
       
       const user = users.find(u => u.email === email);
       if (!user) {
         return res.status(401).json({ error: 'Email atau password salah' });
       }
       
       const validPassword = await bcrypt.compare(password, user.password);
       if (!validPassword) {
         return res.status(401).json({ error: 'Email atau password salah' });
       }
       
       const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
       
       res.json({
         message: 'Login berhasil',
         token,
         user: {
           id: user.id,
           name: user.name,
           email: user.email,
           points: user.points
         }
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   // ===== USER PROFILE =====
   app.get('/api/user/profile', authenticateToken, (req, res) => {
     const user = users.find(u => u.id === req.user.id);
     if (!user) {
       return res.status(404).json({ error: 'User tidak ditemukan' });
     }
     
     res.json({
       id: user.id,
       name: user.name,
       email: user.email,
       points: user.points,
       createdAt: user.createdAt
     });
   });
   
   app.put('/api/user/profile', authenticateToken, async (req, res) => {
     try {
       const { name, password } = req.body;
       const user = users.find(u => u.id === req.user.id);
       
       if (!user) {
         return res.status(404).json({ error: 'User tidak ditemukan' });
       }
       
       if (name) user.name = name;
       if (password && password.length >= 6) {
         const salt = await bcrypt.genSalt(10);
         user.password = await bcrypt.hash(password, salt);
       }
       
       res.json({
         message: 'Profil berhasil diupdate',
         user: {
           id: user.id,
           name: user.name,
           email: user.email,
           points: user.points
         }
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   // ===== JOURNALS =====
   app.post('/api/journal', authenticateToken, (req, res) => {
     try {
       const { mood, note, activity, date } = req.body;
       
       if (!mood || mood < 1 || mood > 5) {
         return res.status(400).json({ error: 'Mood harus antara 1-5' });
       }
       
       // Encrypt note for privacy
       const encryptedNote = note ? encryptData(note) : '';
       
       const entry = {
         id: Date.now().toString(),
         userId: req.user.id,
         mood,
         note: encryptedNote,
         activity: activity || '',
         date: date || new Date().toISOString()
       };
       
       journals.push(entry);
       
       // Add points for consistent journaling
       const user = users.find(u => u.id === req.user.id);
       if (user) {
         const todayEntries = journals.filter(j => 
           j.userId === req.user.id && 
           new Date(j.date).toDateString() === new Date().toDateString()
         );
         if (todayEntries.length === 1) {
           user.points = (user.points || 0) + 2;
         }
       }
       
       res.status(201).json({
         message: 'Jurnal berhasil disimpan',
         entry: {
           ...entry,
           note: note // Return decrypted for response
         }
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   app.get('/api/journal', authenticateToken, (req, res) => {
     try {
       const userJournals = journals
         .filter(j => j.userId === req.user.id)
         .sort((a, b) => new Date(b.date) - new Date(a.date));
       
       // Decrypt notes for response
       const decrypted = userJournals.map(j => ({
         ...j,
         note: j.note ? decryptData(j.note) : ''
       }));
       
       res.json(decrypted);
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   // ===== CHALLENGES =====
   app.post('/api/challenges', authenticateToken, (req, res) => {
     try {
       const { challengeId, points } = req.body;
       const user = users.find(u => u.id === req.user.id);
       
       if (!user) {
         return res.status(404).json({ error: 'User tidak ditemukan' });
       }
       
       const challenge = {
         id: challengeId,
         userId: req.user.id,
         points: points || 0,
         completedAt: new Date().toISOString()
       };
       
       user.points = (user.points || 0) + (points || 0);
       
       res.json({
         message: 'Tantangan berhasil diselesaikan',
         points: user.points
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   // ===== STATS =====
   app.get('/api/stats', authenticateToken, (req, res) => {
     try {
       const userJournals = journals.filter(j => j.userId === req.user.id);
       const user = users.find(u => u.id === req.user.id);
       
       const totalJournals = userJournals.length;
       const avgMood = totalJournals > 0 
         ? userJournals.reduce((s, j) => s + j.mood, 0) / totalJournals 
         : 0;
       
       // Calculate streak
       let streak = 0;
       if (totalJournals > 0) {
         const dates = userJournals.map(j => new Date(j.date).toDateString());
         const uniqueDates = [...new Set(dates)].sort();
         const today = new Date().toDateString();
         let currentDate = new Date();
         while (uniqueDates.includes(currentDate.toDateString())) {
           streak++;
           currentDate.setDate(currentDate.getDate() - 1);
         }
       }
       
       res.json({
         totalJournals,
         avgMood: Math.round(avgMood * 10) / 10,
         streak,
         points: user?.points || 0,
         totalActivities: userJournals.filter(j => j.activity).length
       });
     } catch (error) {
       res.status(500).json({ error: 'Internal server error' });
     }
   });
   
   // ===== AIR QUALITY (Proxy) =====
   app.get('/api/air-quality', async (req, res) => {
     try {
       const { lat, lon } = req.query;
       if (!lat || !lon) {
         return res.status(400).json({ error: 'Parameter lat dan lon wajib diisi' });
       }
       
       const response = await fetch(
         `https://api.waqi.info/feed/geo:${lat};${lon}/?token=demo`
       );
       const data = await response.json();
       
       res.json(data);
     } catch (error) {
       res.status(500).json({ error: 'Gagal mengambil data kualitas udara' });
     }
   });
   
   // ========== START SERVER ==========
   app.listen(PORT, () => {
     console.log(`🌿 EcoMind Server running on http://localhost:${PORT}`);
     console.log('📚 API Endpoints:');
     console.log('  POST /api/auth/register  - Register user');
     console.log('  POST /api/auth/login     - Login user');
     console.log('  GET  /api/user/profile   - Get user profile');
     console.log('  PUT  /api/user/profile   - Update user profile');
     console.log('  POST /api/journal        - Save journal entry');
     console.log('  GET  /api/journal        - Get journal entries');
     console.log('  POST /api/challenges     - Complete challenge');
     console.log('  GET  /api/stats          - Get user stats');
     console.log('  GET  /api/air-quality    - Get air quality data');
   });