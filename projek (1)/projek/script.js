/* ========================================
   ECO-MIND COMPLETE - SCRIPT JS
   Mental Health & Environmental Platform
   ======================================== */

// ========== KONFIGURASI ==========
const API_URL = 'https://6a75fddc32ae114127841894.mockapi.io/database';
const WEATHER_API_KEY = 'YOUR_OPENWEATHER_API_KEY';
const AIR_QUALITY_API = 'https://api.waqi.info/feed/';

let allUsers = [];
let currentUser = null;
let journalEntries = [];
let challengeLog = [];
let moodChart = null;
let activityChart = null;
let currentMood = 0;
let isLoginMode = true;
let chatHistory = [];

// ========== DOM REFS ==========
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ========== PRELOADER ==========
window.addEventListener('load', () => {
  const preloader = $('#preloader');
  if (preloader) setTimeout(() => preloader.classList.add('hide'), 500);
  AOS.init({ duration: 800, once: true, offset: 80, easing: 'ease-out-cubic' });
  initApp();
});

// ========== INIT APP ==========
function initApp() {
  loadAllUsers();
  loadJournalData();
  loadChallengeData();
  loadChatHistory();
  fetchAirQuality();
  setupEventListeners();
  updateUI();
  
  // Hapus semua session yang tersimpan
  localStorage.removeItem('ecomind_user');
  localStorage.removeItem('ecomind_session_active');
  localStorage.removeItem('ecomind_session_start');
  
  // Set currentUser ke null
  currentUser = null;
  hideUserUI();
  
  // Tampilkan modal login
  setTimeout(() => {
    openAuthModal('login');
    showToast('🔐 Silakan login untuk mengakses EcoMind', 'info');
  }, 800);
}

// ========== USER MANAGEMENT ==========
function loadAllUsers() {
  const saved = localStorage.getItem('ecomind_users');
  if (saved) {
    try {
      allUsers = JSON.parse(saved);
    } catch(e) { 
      allUsers = []; 
    }
  } else {
    // Create default demo account
    allUsers = [
      {
        id: '1',
        name: 'Demo User',
        email: 'demo@ecomind.com',
        password: 'demo123',
        points: 0,
        createdAt: new Date().toISOString()
      }
    ];
    saveAllUsers();
  }
}

function saveAllUsers() {
  localStorage.setItem('ecomind_users', JSON.stringify(allUsers));
}

function loadUserData() {
  // TIDAK ADA session persistence - user harus login setiap kali buka website
  const saved = localStorage.getItem('ecomind_user');
  if (saved) {
    // Hapus session yang tersimpan
    localStorage.removeItem('ecomind_user');
    localStorage.removeItem('ecomind_session_active');
  }
  currentUser = null;
  hideUserUI();
}

function saveUserData() {
  // Simpan user data ke allUsers
  if (currentUser) {
    const index = allUsers.findIndex(u => u.id === currentUser.id);
    if (index !== -1) {
      allUsers[index] = currentUser;
      saveAllUsers();
    }
    // TIDAK menyimpan session ke localStorage
  }
}

function showUserUI() {
  const authBtns = $('#authButtons');
  const userProfile = $('#userProfile');
  const userNameDisplay = $('#userNameDisplay');
  
  if (authBtns) authBtns.style.display = 'none';
  if (userProfile) userProfile.style.display = 'flex';
  if (userNameDisplay) userNameDisplay.textContent = currentUser?.name || 'User';
}

function hideUserUI() {
  const authBtns = $('#authButtons');
  const userProfile = $('#userProfile');
  if (authBtns) authBtns.style.display = 'flex';
  if (userProfile) userProfile.style.display = 'none';
}

// ========== AUTH MODAL ==========
const authModal = $('#authModal');
const authForm = $('#authForm');
const authModalTitle = $('#authModalTitle');
const authSubmitBtn = $('#authSubmitBtn');
const switchAuthBtn = $('#switchAuthBtn');
const closeAuthModal = $('#closeAuthModal');

function openAuthModal(mode = 'login') {
  isLoginMode = mode === 'login';
  authModalTitle.innerHTML = `<i class="fas fa-${isLoginMode ? 'sign-in-alt' : 'user-plus'}"></i> ${isLoginMode ? 'Login' : 'Daftar'}`;
  authSubmitBtn.innerHTML = `<i class="fas fa-${isLoginMode ? 'sign-in-alt' : 'user-plus'}"></i> ${isLoginMode ? 'Login' : 'Daftar'}`;
  switchAuthBtn.innerHTML = isLoginMode ? 'Belum punya akun? <strong>Daftar</strong>' : 'Sudah punya akun? <strong>Login</strong>';
  document.getElementById('nameField').style.display = isLoginMode ? 'none' : 'block';
  document.getElementById('regName').required = !isLoginMode;
  authForm.reset();
  authModal.classList.add('active');
  
  // Pre-fill demo credentials untuk memudahkan testing
  if (isLoginMode) {
    document.getElementById('authEmail').value = 'demo@ecomind.com';
    document.getElementById('authPassword').value = 'demo123';
  }
}

function closeAuthModalFn() {
  authModal.classList.remove('active');
}

authForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const name = document.getElementById('regName').value.trim();

  if (isLoginMode) {
    // LOGIN
    const found = allUsers.find(u => u.email === email && u.password === password);
    if (found) {
      currentUser = found;
      saveUserData();
      showUserUI();
      closeAuthModalFn();
      showToast('👋 Selamat datang kembali, ' + currentUser.name + '!', 'success');
      updateUI();
      loadJournalData();
      loadChallengeData();
    } else {
      const userExists = allUsers.find(u => u.email === email);
      if (userExists) {
        showToast('❌ Password salah!', 'error');
      } else {
        showToast('❌ Email tidak terdaftar! Silakan daftar terlebih dahulu.', 'error');
        setTimeout(() => {
          openAuthModal('register');
          document.getElementById('authEmail').value = email;
        }, 2000);
      }
    }
  } else {
    // REGISTER
    if (!name || name.length < 2) {
      showToast('❌ Nama lengkap minimal 2 karakter!', 'error');
      return;
    }
    
    if (allUsers.find(u => u.email === email)) {
      showToast('❌ Email sudah terdaftar! Silakan login.', 'error');
      setTimeout(() => {
        openAuthModal('login');
        document.getElementById('authEmail').value = email;
      }, 2000);
      return;
    }
    
    if (password.length < 6) {
      showToast('❌ Password minimal 6 karakter!', 'error');
      return;
    }
    
    const newUser = {
      id: Date.now().toString(),
      name: name,
      email: email,
      password: password,
      points: 0,
      createdAt: new Date().toISOString()
    };
    
    allUsers.push(newUser);
    saveAllUsers();
    currentUser = newUser;
    saveUserData();
    showUserUI();
    closeAuthModalFn();
    showToast('🎉 Selamat bergabung, ' + currentUser.name + '!', 'success');
    updateUI();
  }
});

switchAuthBtn?.addEventListener('click', () => {
  openAuthModal(isLoginMode ? 'register' : 'login');
});

closeAuthModal?.addEventListener('click', closeAuthModalFn);
authModal?.addEventListener('click', (e) => { if (e.target === authModal) closeAuthModalFn(); });

// ========== LOGOUT ==========
document.getElementById('logoutBtn')?.addEventListener('click', (e) => {
  e.preventDefault();
  
  // Hapus semua data session
  localStorage.removeItem('ecomind_user');
  localStorage.removeItem('ecomind_session_active');
  
  currentUser = null;
  hideUserUI();
  showToast('👋 Anda telah logout', 'info');
  updateUI();
  
  // Tampilkan modal login setelah logout
  setTimeout(() => {
    openAuthModal('login');
  }, 1000);
});

// ========== CHALLENGES ==========
const challenges = [
  { id: 'ch1', icon: '🌳', title: 'Tanam Pohon', desc: 'Tanam 1 pohon di sekitar rumah', points: 10 },
  { id: 'ch2', icon: '♻️', title: 'Daur Ulang', desc: 'Pilah sampah organik & anorganik', points: 8 },
  { id: 'ch3', icon: '💧', title: 'Hemat Air', desc: 'Kurangi pemakaian air 20% hari ini', points: 6 },
  { id: 'ch4', icon: '💡', title: 'Hemat Listrik', desc: 'Matikan lampu & elektronik tidak terpakai', points: 5 },
  { id: 'ch5', icon: '🚲', title: 'Bersepeda', desc: 'Gunakan sepeda untuk perjalanan <5km', points: 8 },
  { id: 'ch6', icon: '🏖️', title: 'Bersih Pantai', desc: 'Kumpulkan sampah di pantai/sungai', points: 12 },
  { id: 'ch7', icon: '🌱', title: 'Urban Farming', desc: 'Tanam sayuran di pekarangan/pot', points: 10 },
  { id: 'ch8', icon: '🧘', title: 'Meditasi Alam', desc: 'Meditasi di luar ruangan 10 menit', points: 5 },
];

function loadChallengeData() {
  const saved = localStorage.getItem('ecomind_challenges');
  if (saved) {
    try {
      challengeLog = JSON.parse(saved);
    } catch(e) { challengeLog = []; }
  }
}

function saveChallengeData() {
  localStorage.setItem('ecomind_challenges', JSON.stringify(challengeLog));
}

function renderChallenges() {
  const grid = document.getElementById('challengesGrid');
  if (!grid) return;

  const completedIds = challengeLog.filter(c => c.userId === currentUser?.id).map(c => c.id);
  const totalPoints = challengeLog
    .filter(c => c.userId === currentUser?.id)
    .reduce((sum, c) => sum + c.points, 0);
  
  document.getElementById('totalPoints').textContent = totalPoints;
  document.getElementById('heroPoints').textContent = totalPoints;
  document.getElementById('dashboardPoints').textContent = totalPoints;

  grid.innerHTML = challenges.map(ch => {
    const completed = completedIds.includes(ch.id);
    return `
      <div class="challenge-card" data-id="${ch.id}" onclick="toggleChallenge('${ch.id}')">
        <div class="challenge-icon">${ch.icon}</div>
        <h3>${ch.title}</h3>
        <p>${ch.desc}</p>
        <div class="challenge-meta">
          <span class="challenge-points-badge">⭐ ${ch.points} poin</span>
          <span class="challenge-status ${completed ? 'completed' : 'pending'}">
            ${completed ? '✅ Selesai' : '⏳ Belum'}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

function toggleChallenge(id) {
  if (!currentUser) {
    showToast('⚠️ Silakan login terlebih dahulu!', 'error');
    openAuthModal('login');
    return;
  }

  const idx = challengeLog.findIndex(c => c.id === id && c.userId === currentUser.id);
  if (idx !== -1) {
    challengeLog.splice(idx, 1);
    showToast('❌ Tantangan dibatalkan', 'info');
  } else {
    const challenge = challenges.find(c => c.id === id);
    if (challenge) {
      challengeLog.push({ 
        ...challenge, 
        userId: currentUser.id,
        completedAt: new Date().toISOString() 
      });
      if (currentUser) {
        currentUser.points = (currentUser.points || 0) + challenge.points;
        saveUserData();
      }
      showToast(`🎉 Selamat! +${challenge.points} poin ketenangan!`, 'success');
    }
  }
  saveChallengeData();
  renderChallenges();
  updateUI();
}

// ========== JOURNAL ==========
function loadJournalData() {
  const saved = localStorage.getItem('ecomind_journal');
  if (saved) {
    try {
      journalEntries = JSON.parse(saved);
    } catch(e) { journalEntries = []; }
  }
}

function saveJournalData() {
  localStorage.setItem('ecomind_journal', JSON.stringify(journalEntries));
}

function renderJournalHistory() {
  const container = document.getElementById('journalHistory');
  if (!container) return;

  const userEntries = journalEntries.filter(e => e.userId === currentUser?.id);
  
  if (userEntries.length === 0) {
    container.innerHTML = '<p style="color:var(--text-light); text-align:center; padding:20px;">Belum ada jurnal. Mulai tulis sekarang!</p>';
    return;
  }

  const moodEmojis = ['😢', '😟', '😐', '😊', '🤩'];
  container.innerHTML = userEntries.slice().reverse().map(entry => `
    <div class="journal-entry">
      <div class="entry-header">
        <span class="entry-mood">${moodEmojis[entry.mood - 1] || '😐'} ${entry.mood}/5</span>
        <span class="entry-date">${new Date(entry.date).toLocaleDateString('id-ID')}</span>
      </div>
      ${entry.note ? `<div class="entry-note">${entry.note}</div>` : ''}
      ${entry.activity ? `<div class="entry-activity">🌿 ${entry.activity}</div>` : ''}
    </div>
  `).join('');
}

function saveJournal() {
  if (!currentUser) {
    showToast('⚠️ Silakan login terlebih dahulu!', 'error');
    openAuthModal('login');
    return;
  }

  const mood = parseInt(document.getElementById('moodValue').value);
  const note = document.getElementById('journalNote').value.trim();
  const activity = document.getElementById('greenActivity').value;

  if (mood === 0) {
    showToast('⚠️ Pilih emosi Anda terlebih dahulu!', 'error');
    return;
  }

  const entry = {
    id: Date.now().toString(),
    userId: currentUser.id,
    mood: mood,
    note: note,
    activity: activity,
    date: new Date().toISOString()
  };

  journalEntries.push(entry);
  saveJournalData();
  renderJournalHistory();
  updateUI();

  document.getElementById('moodValue').value = 0;
  document.getElementById('journalNote').value = '';
  document.getElementById('greenActivity').value = '';
  document.querySelectorAll('.mood-option').forEach(el => el.classList.remove('selected'));
  document.getElementById('moodLabel').textContent = 'Pilih emosi di atas';

  showToast('📝 Jurnal berhasil disimpan!', 'success');
  updateCharts();
}

// ========== MOOD SELECTOR ==========
document.querySelectorAll('.mood-option').forEach(el => {
  el.addEventListener('click', function() {
    document.querySelectorAll('.mood-option').forEach(o => o.classList.remove('selected'));
    this.classList.add('selected');
    const value = parseInt(this.dataset.value);
    document.getElementById('moodValue').value = value;
    const labels = ['Sangat Buruk', 'Buruk', 'Biasa', 'Baik', 'Sangat Baik'];
    document.getElementById('moodLabel').textContent = labels[value - 1] || 'Pilih emosi di atas';
  });
});

// ========== ENHANCED AI CHATBOT ==========
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');

function loadChatHistory() {
  const saved = localStorage.getItem('ecomind_chat_history');
  if (saved) {
    try {
      chatHistory = JSON.parse(saved);
    } catch(e) { chatHistory = []; }
  }
}

function saveChatHistory() {
  localStorage.setItem('ecomind_chat_history', JSON.stringify(chatHistory));
}

// ========== ADVANCED AI KNOWLEDGE BASE ==========
const aiKnowledge = {
  'stres': {
    symptoms: ['tegang', 'cemas', 'sulit tidur', 'mudah marah', 'lelah'],
    solutions: [
      '🧘 Teknik Pernapasan 4-7-8: Tarik napas 4 detik, tahan 7 detik, hembuskan 8 detik. Ulangi 4 kali.',
      '🌿 Aromaterapi dengan minyak lavender atau peppermint dapat menenangkan pikiran.',
      '🚶 Jalan kaki 15 menit di alam terbuka sambil mendengarkan suara alam.',
      '📝 Tulis 3 hal yang Anda syukuri hari ini untuk mengalihkan fokus.',
      '🎵 Dengarkan musik instrumental atau suara alam selama 10 menit.'
    ],
    activities: ['meditasi', 'berjalan di taman', 'journaling', 'yoga ringan']
  },
  'cemas': {
    symptoms: ['gelisah', 'jantung berdebar', 'keringat dingin', 'sulit fokus'],
    solutions: [
      '👀 Teknik Grounding 5-4-3-2-1: Sebutkan 5 hal yang Anda lihat, 4 yang bisa disentuh, 3 yang didengar, 2 yang dicium, 1 yang dirasakan.',
      '🌱 Berkebun atau menyentuh tanah dapat mengurangi kecemasan hingga 30%.',
      '📱 Kurangi screen time 1 jam sebelum tidur untuk menenangkan pikiran.',
      '🧘 Meditasi mindfulness selama 5 menit setiap pagi.',
      '💪 Olahraga ringan seperti stretching atau yoga.'
    ],
    activities: ['berkebun', 'meditasi', 'berjalan', 'stretching']
  },
  'depresi': {
    symptoms: ['sedih berkepanjangan', 'kehilangan minat', 'lelah', 'putus asa'],
    solutions: [
      '☀️ Terapi Sinar Matahari: Habiskan 15 menit di bawah sinar matahari pagi.',
      '🏃 Aktivitas fisik ringan seperti berjalan atau bersepeda dapat meningkatkan endorfin.',
      '📝 Jurnal syukur: Tulis 3 hal positif setiap hari.',
      '👥 Ceritakan perasaan Anda pada orang terdekat atau profesional.',
      '🎨 Ekspresikan diri melalui seni: menggambar, menulis, atau musik.'
    ],
    activities: ['berjalan di alam', 'bersepeda', 'seni', 'sosialisasi']
  },
  'kelelahan': {
    symptoms: ['lelah', 'kurang energi', 'sulit berkonsentrasi', 'mengantuk'],
    solutions: [
      '💤 Istirahat yang cukup: Tidur 7-8 jam setiap malam.',
      '🥗 Konsumsi makanan bergizi: sayuran hijau, protein, dan buah-buahan.',
      '💧 Minum air putih minimal 2 liter sehari untuk menjaga hidrasi.',
      '🧘 Ambil jeda 5 menit setiap jam untuk peregangan.',
      '🌿 Kurangi kafein dan gula berlebih.'
    ],
    activities: ['tidur cukup', 'makan sehat', 'istirahat', 'meditasi']
  },
  'marah': {
    symptoms: ['mudah tersinggung', 'emosi meledak', 'tegang', 'frustasi'],
    solutions: [
      '🧘 Hitung sampai 10 sebelum merespons situasi yang memicu amarah.',
      '🏃 Salurkan energi dengan aktivitas fisik: lari atau push-up.',
      '🌊 Mandi air dingin untuk meredakan ketegangan.',
      '📝 Tulis perasaan Anda di jurnal untuk melepaskan emosi.',
      '🎵 Dengarkan musik yang menenangkan.'
    ],
    activities: ['olahraga', 'menulis', 'meditasi', 'berjalan']
  },
  'kesepian': {
    symptoms: ['merasa sendiri', 'terisolasi', 'sedih', 'kosong'],
    solutions: [
      '👥 Hubungi teman atau keluarga melalui video call.',
      '🌳 Ikuti komunitas atau grup dengan minat yang sama.',
      '🐾 Pertimbangkan untuk memelihara hewan peliharaan.',
      '📚 Bergabung dengan klub buku atau kursus online.',
      '🧘 Meditasi untuk menerima perasaan dan menemukan kedamaian.'
    ],
    activities: ['sosialisasi', 'komunitas', 'hewan peliharaan', 'hobi']
  },
  'lingkungan': {
    solutions: [
      '🌳 Tanam minimal 1 pohon setiap bulan untuk mengurangi CO2.',
      '♻️ Pisahkan sampah organik dan anorganik untuk daur ulang.',
      '💡 Gunakan lampu LED dan matikan peralatan listrik saat tidak digunakan.',
      '🚲 Gunakan sepeda atau transportasi umum untuk perjalanan dekat.',
      '💧 Hemat air dengan mematikan keran saat sikat gigi dan cuci piring.'
    ],
    activities: ['menanam pohon', 'daur ulang', 'hemat energi', 'bersepeda']
  }
};

// ========== AI RESPONSE ENGINE ==========
function analyzeUserMessage(message) {
  const lower = message.toLowerCase();
  
  let detectedIssues = [];
  let sentiment = 'neutral';
  let urgency = 'low';
  
  const emotionMap = {
    'stres': ['stres', 'stress', 'tekanan', 'tertekan', 'kewalahan'],
    'cemas': ['cemas', 'khawatir', 'gelisah', 'takut', 'panik'],
    'depresi': ['depresi', 'sedih', 'putus asa', 'hampa', 'down'],
    'kelelahan': ['lelah', 'capek', 'letih', 'lesu', 'energi'],
    'marah': ['marah', 'kesal', 'jengkel', 'frustasi', 'emosi'],
    'kesepian': ['sepi', 'sendiri', 'terisolasi', 'sunyi', 'kosong']
  };
  
  for (const [issue, keywords] of Object.entries(emotionMap)) {
    if (keywords.some(k => lower.includes(k))) {
      detectedIssues.push(issue);
    }
  }
  
  if (lower.includes('tolong') || lower.includes('bantu') || lower.includes('darurat')) {
    urgency = 'high';
  }
  
  const positiveWords = ['senang', 'bahagia', 'gembira', 'baik', 'positif'];
  const negativeWords = ['buruk', 'sulit', 'parah', 'berat', 'mengerikan'];
  
  if (positiveWords.some(w => lower.includes(w))) sentiment = 'positive';
  if (negativeWords.some(w => lower.includes(w))) sentiment = 'negative';
  
  return { detectedIssues, sentiment, urgency };
}

function generateSmartResponse(message, context) {
  const lower = message.toLowerCase();
  const { detectedIssues, sentiment, urgency } = analyzeUserMessage(message);
  
  let responses = [];
  let activities = [];
  let priority = 'general';
  
  if (urgency === 'high' || lower.includes('bunuh') || lower.includes('mati')) {
    return {
      text: '⚠️ Saya mendengar Anda sedang dalam situasi yang sulit. Mohon segera hubungi profesional kesehatan mental atau hotline krisis:\n\n📞 Hotline Kesehatan Jiwa: 119\n📱 Sahabat Perempuan: 021-390-0100\n💚 Anda berharga dan ada orang yang peduli pada Anda.',
      priority: 'emergency',
      activities: ['hubungi profesional', 'hotline krisis']
    };
  }
  
  if (detectedIssues.length > 0) {
    const primaryIssue = detectedIssues[0];
    const knowledge = aiKnowledge[primaryIssue];
    
    if (knowledge) {
      const randomSolutions = knowledge.solutions
        .sort(() => 0.5 - Math.random())
        .slice(0, 3);
      
      activities = knowledge.activities || [];
      
      responses = [
        `Saya memahami Anda sedang merasa ${primaryIssue}. Itu adalah perasaan yang valid dan wajar.`,
        ...randomSolutions,
        `💡 Aktivitas yang bisa Anda coba: ${activities.slice(0, 3).map(a => `✨ ${a}`).join(', ')}.`
      ];
      
      if (currentUser && journalEntries.some(j => j.userId === currentUser.id)) {
        const recentMoods = journalEntries
          .filter(j => j.userId === currentUser.id)
          .slice(-5);
        if (recentMoods.length > 0) {
          const avgMood = recentMoods.reduce((s, j) => s + j.mood, 0) / recentMoods.length;
          if (avgMood < 3) {
            responses.push('📊 Dari jurnal Anda, saya melihat tren mood yang menurun. Ini adalah tanda bahwa Anda mungkin butuh dukungan tambahan. Jangan ragu untuk berbicara dengan orang terdekat.');
          }
        }
      }
    }
  }
  
  if (lower.includes('lingkungan') || lower.includes('hijau') || lower.includes('ramah') || lower.includes('eco')) {
    const envSolutions = aiKnowledge['lingkungan'].solutions
      .sort(() => 0.5 - Math.random())
      .slice(0, 3);
    responses.push('🌿 Berikut beberapa aktivitas ramah lingkungan yang bisa Anda coba:');
    responses.push(...envSolutions);
  }
  
  if (lower.includes('cuaca') || lower.includes('hujan') || lower.includes('panas') || lower.includes('outdoor')) {
    responses.push('⛅ Perhatikan kondisi cuaca sebelum aktivitas outdoor:');
    if (lower.includes('hujan')) {
      responses.push('🌧️ Saat hujan, coba aktivitas indoor seperti yoga, membaca, atau journaling.');
    } else if (lower.includes('panas')) {
      responses.push('☀️ Saat cuaca panas, lindungi diri dengan topi dan tabir surya. Minum air yang cukup!');
    } else {
      responses.push('🌤️ Cuaca cerah adalah waktu yang tepat untuk jalan-jalan di taman atau bersepeda!');
    }
  }
  
  if (responses.length === 0) {
    const generalAdvice = [
      '💚 Terima kasih sudah berbagi. Bagaimana kalau kita fokus pada hal positif hari ini?',
      '🌿 Coba aktivitas sederhana: berjalan 10 menit di luar ruangan sambil menikmati alam.',
      '🧘 Luangkan 5 menit untuk meditasi pernapasan. Ini sangat baik untuk kesehatan mental.',
      '📝 Tulis 3 hal yang Anda syukuri hari ini untuk meningkatkan mood.',
      '🌱 Ingin mencoba tantangan hijau? Klik menu Tantangan untuk mulai!'
    ];
    responses.push(generalAdvice[Math.floor(Math.random() * generalAdvice.length)]);
    
    if (currentUser) {
      const userEntries = journalEntries.filter(j => j.userId === currentUser.id);
      if (userEntries.length > 0) {
        const lastMood = userEntries[userEntries.length - 1]?.mood || 3;
        if (lastMood < 3) {
          responses.push('😊 Saya sarankan Anda mencoba tantangan "Meditasi Alam" untuk meningkatkan mood.');
        } else {
          responses.push('🎉 Mood Anda sedang baik! Saatnya mencoba tantangan "Tanam Pohon" untuk kontribusi positif.');
        }
      }
    }
  }
  
  if (sentiment === 'negative') {
    const quotes = [
      '💪 "Kekuatan tidak berasal dari kemampuan fisik, tetapi dari kemauan yang tak tergoyahkan." - Mahatma Gandhi',
      '🌟 "Setiap hari adalah kesempatan baru untuk menjadi versi terbaik dari diri Anda."',
      '🌱 "Seperti tanaman yang tumbuh, Anda juga akan berkembang melalui setiap tantangan."',
      '💚 "Kesehatan mental bukanlah tujuan, tetapi proses. Setiap langkah kecil berarti."'
    ];
    responses.push(quotes[Math.floor(Math.random() * quotes.length)]);
  }
  
  if (currentUser && context) {
    const userEntries = journalEntries.filter(j => j.userId === currentUser.id);
    if (userEntries.length > 0) {
      const recentMoods = userEntries.slice(-7);
      const avgRecentMood = recentMoods.reduce((s, j) => s + j.mood, 0) / recentMoods.length;
      
      if (avgRecentMood < 3 && recentMoods.length >= 3) {
        responses.push(`📉 Saya perhatikan dalam seminggu terakhir mood Anda cenderung turun. Pertimbangkan untuk mencoba aktivitas relaksasi secara rutin. Saya sarankan "Meditasi Alam" selama 10 menit setiap pagi.`);
      }
    }
  }
  
  return {
    text: responses.join('\n\n'),
    priority: detectedIssues.length > 0 ? 'high' : 'general',
    activities: activities.slice(0, 3),
    sentiment: sentiment
  };
}

// ========== CHATBOT UI FUNCTIONS ==========
function addChatMessage(text, isUser = false, options = {}) {
  const div = document.createElement('div');
  div.className = `message ${isUser ? 'user' : 'bot'}`;
  const avatarIcon = isUser ? 'fa-user' : 'fa-leaf';
  
  let messageContent = text;
  
  if (!isUser) {
    messageContent = messageContent.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    messageContent = messageContent.replace(/\n/g, '<br>');
    
    if (options.activities && options.activities.length > 0) {
      messageContent += '<div class="chat-activities">';
      options.activities.forEach(activity => {
        messageContent += `<span class="suggestion-chip" onclick="chatInput.value='Aktivitas ${activity}'; sendChatMessage();">✨ ${activity}</span>`;
      });
      messageContent += '</div>';
    }
  }
  
  div.innerHTML = `
    <div class="message-avatar"><i class="fas ${avatarIcon}"></i></div>
    <div class="message-content">${messageContent}</div>
  `;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  
  chatHistory.push({
    text: text,
    isUser: isUser,
    timestamp: new Date().toISOString()
  });
  saveChatHistory();
}

function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  addChatMessage(text, true);
  chatInput.value = '';

  const typingDiv = document.createElement('div');
  typingDiv.className = 'message bot';
  typingDiv.id = 'typingIndicator';
  typingDiv.innerHTML = `
    <div class="message-avatar"><i class="fas fa-leaf"></i></div>
    <div class="message-content"><em>🤔 Menganalisis...</em></div>
  `;
  chatMessages.appendChild(typingDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  setTimeout(() => {
    typingDiv.remove();
    
    let context = '';
    if (currentUser) {
      const userEntries = journalEntries.filter(j => j.userId === currentUser.id);
      if (userEntries.length > 0) {
        const lastEntry = userEntries[userEntries.length - 1];
        context = `User's last mood: ${lastEntry.mood}/5, note: ${lastEntry.note || 'no note'}`;
      }
    }
    
    const response = generateSmartResponse(text, context);
    addChatMessage(response.text, false, { activities: response.activities });
    
    if (response.priority === 'emergency') {
      setTimeout(() => {
        const quickReplies = document.createElement('div');
        quickReplies.className = 'message bot';
        quickReplies.innerHTML = `
          <div class="message-avatar"><i class="fas fa-leaf"></i></div>
          <div class="message-content">
            <div class="chat-activities">
              <span class="suggestion-chip" onclick="window.open('https://yankes.kemkes.go.id')">🏥 Cari Bantuan</span>
              <span class="suggestion-chip" onclick="window.open('tel:119')">📞 Hubungi 119</span>
            </div>
          </div>
        `;
        chatMessages.appendChild(quickReplies);
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }, 1000);
    }
  }, 1500 + Math.random() * 1500);
}

// ========== CHATBOT EVENT LISTENERS ==========
sendChatBtn?.addEventListener('click', sendChatMessage);
chatInput?.addEventListener('keydown', (e) => { 
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChatMessage();
  }
});

document.querySelectorAll('.suggestion-chip').forEach(chip => {
  chip.addEventListener('click', function() {
    chatInput.value = this.dataset.text;
    sendChatMessage();
  });
});

document.getElementById('clearChatBtn')?.addEventListener('click', () => {
  if (confirm('Yakin ingin membersihkan riwayat chat?')) {
    chatMessages.innerHTML = `
      <div class="message bot">
        <div class="message-avatar"><i class="fas fa-leaf"></i></div>
        <div class="message-content">
          <p>🧹 Chat telah dibersihkan. Ada yang bisa saya bantu hari ini? 😊</p>
          <p>💡 Saya bisa membantu Anda dengan:<br>
          • Kesehatan mental (stres, cemas, depresi)<br>
          • Aktivitas ramah lingkungan<br>
          • Rekomendasi berdasarkan mood Anda</p>
        </div>
      </div>
    `;
    chatHistory = [];
    saveChatHistory();
    showToast('🧹 Riwayat chat dibersihkan', 'info');
  }
});

// ========== AIR QUALITY ==========
async function fetchAirQuality() {
  try {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        document.getElementById('aqiLocation').textContent = `📍 Mendeteksi lokasi...`;
        
        try {
          const response = await fetch(
            `https://api.waqi.info/feed/geo:${latitude};${longitude}/?token=demo`
          );
          const data = await response.json();
          
          if (data.status === 'ok') {
            const aqi = data.data.aqi;
            document.getElementById('aqiValue').textContent = aqi;
            document.getElementById('aqiLocation').textContent = `📍 ${data.data.city.name}`;
            document.getElementById('aqiTime').textContent = `🕐 ${new Date(data.data.time.iso).toLocaleTimeString('id-ID')}`;
            
            let label = 'Baik';
            if (aqi > 300) label = 'Berbahaya';
            else if (aqi > 200) label = 'Sangat Tidak Sehat';
            else if (aqi > 150) label = 'Tidak Sehat';
            else if (aqi > 100) label = 'Kurang Sehat';
            else if (aqi > 50) label = 'Sedang';
            document.getElementById('aqiLabel').textContent = label;
          } else {
            document.getElementById('aqiLabel').textContent = 'Tidak tersedia';
          }
        } catch (e) {
          console.log('Air quality API error:', e);
          document.getElementById('aqiLabel').textContent = 'Demo mode';
          document.getElementById('aqiValue').textContent = '42';
          document.getElementById('aqiLocation').textContent = '📍 Jakarta, Indonesia';
        }
      }, () => {
        document.getElementById('aqiLocation').textContent = '📍 Lokasi tidak diizinkan';
      });
    }
  } catch (e) {
    console.error('Error fetching air quality:', e);
  }
}

// ========== CHARTS ==========
function updateCharts() {
  const userEntries = journalEntries.filter(e => e.userId === currentUser?.id);
  
  const moodCtx = document.getElementById('moodChart');
  if (moodCtx) {
    if (moodChart) moodChart.destroy();
    
    const last7 = userEntries.slice(-7);
    const labels = last7.map(e => new Date(e.date).toLocaleDateString('id-ID', { weekday: 'short' }));
    const data = last7.map(e => e.mood);
    
    moodChart = new Chart(moodCtx, {
      type: 'line',
      data: {
        labels: labels.length ? labels : ['-'],
        datasets: [{
          label: 'Mood',
          data: data.length ? data : [0],
          borderColor: '#0d7a3e',
          backgroundColor: 'rgba(13,122,62,0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: ['#ef5350', '#ffa726', '#ffd54f', '#66bb6a', '#26a69a'],
          pointRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { min: 0, max: 5, ticks: { stepSize: 1 } },
          x: { grid: { display: false } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  const activityCtx = document.getElementById('activityChart');
  if (activityCtx) {
    if (activityChart) activityChart.destroy();
    
    const activityCount = {};
    userEntries.forEach(e => {
      if (e.activity) {
        const label = e.activity.split('-').join(' ');
        activityCount[label] = (activityCount[label] || 0) + 1;
      }
    });
    
    const labels = Object.keys(activityCount);
    const data = Object.values(activityCount);
    
    activityChart = new Chart(activityCtx, {
      type: 'doughnut',
      data: {
        labels: labels.length ? labels : ['Belum ada aktivitas'],
        datasets: [{
          data: data.length ? data : [1],
          backgroundColor: ['#0d7a3e', '#2e9b4e', '#4caf50', '#66bb6a', '#81c784', '#a5d6a7', '#c8e6c9'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { size: 10 } } } }
      }
    });
  }
}

// ========== DASHBOARD STATS ==========
function updateDashboardStats() {
  const userEntries = journalEntries.filter(e => e.userId === currentUser?.id);
  const userChallenges = challengeLog.filter(c => c.userId === currentUser?.id);
  
  const totalJournals = userEntries.length;
  const totalActivities = userEntries.filter(e => e.activity).length;
  const avgMood = totalJournals > 0 ? (userEntries.reduce((s, e) => s + e.mood, 0) / totalJournals) : 0;
  
  let streak = 0;
  if (totalJournals > 0) {
    const dates = userEntries.map(e => new Date(e.date).toDateString());
    const uniqueDates = [...new Set(dates)].sort();
    const today = new Date().toDateString();
    let currentDate = new Date();
    while (uniqueDates.includes(currentDate.toDateString())) {
      streak++;
      currentDate.setDate(currentDate.getDate() - 1);
    }
  }
  
  document.getElementById('statMoodAvg').textContent = avgMood > 0 ? avgMood.toFixed(1) : '-';
  document.getElementById('statStreak').textContent = streak;
  document.getElementById('statTotalActivities').textContent = totalActivities;
  document.getElementById('statCo2Saved').textContent = Math.round(totalActivities * 2.5);
  document.getElementById('dashboardChallenges').textContent = userChallenges.length;
  document.getElementById('dashboardJournals').textContent = totalJournals;
  document.getElementById('heroChallenges').textContent = userChallenges.length;
  
  const points = userChallenges.reduce((s, c) => s + c.points, 0);
  const level = Math.floor(points / 50) + 1;
  document.getElementById('userLevel').textContent = level;
  
  const progress = ((points % 50) / 50) * 100;
  document.getElementById('pointsProgress').style.width = progress + '%';
}

// ========== UPDATE UI ==========
function updateUI() {
  renderChallenges();
  renderJournalHistory();
  updateDashboardStats();
  updateCharts();
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
  document.getElementById('loginBtn')?.addEventListener('click', () => openAuthModal('login'));
  document.getElementById('registerBtn')?.addEventListener('click', () => openAuthModal('register'));
  document.getElementById('saveJournalBtn')?.addEventListener('click', saveJournal);
  document.getElementById('themeBtn')?.addEventListener('click', toggleTheme);
  
  document.getElementById('hamburger')?.addEventListener('click', function() {
    this.classList.toggle('active');
    document.getElementById('navMenu').classList.toggle('open');
  });
  
  window.addEventListener('scroll', () => {
    const btn = document.getElementById('scrollTop');
    btn.classList.toggle('visible', window.scrollY > 400);
  });
  document.getElementById('scrollTop')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', function() {
      document.getElementById('hamburger')?.classList.remove('active');
      document.getElementById('navMenu')?.classList.remove('open');
      document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
      this.classList.add('active');
    });
  });
}

// ========== THEME ==========
function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const newTheme = current === 'dark' ? '' : 'dark';
  html.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme || 'light');
  const btn = document.getElementById('themeBtn');
  btn.innerHTML = current === 'dark' ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
}

const savedTheme2 = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme2 === 'dark' ? 'dark' : '');
if (savedTheme2 === 'dark') document.getElementById('themeBtn').innerHTML = '<i class="fas fa-sun"></i>';

// ========== TOAST ==========
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => toast.classList.remove('show'), 4000);
}

// ========== KEYBOARD SHORTCUTS ==========
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (authModal?.classList.contains('active')) closeAuthModalFn();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    document.getElementById('searchInput')?.focus();
  }
});

// ========== INIT ==========
console.log('🌿 EcoMind Complete loaded successfully!');
console.log('🔐 Login required every time you open the website');
console.log('🧠 AI Chatbot Enhanced with advanced mental health support!');
console.log('💡 Features:');
console.log('  • Advanced mental health analysis');
console.log('  • Personalized recommendations');
console.log('  • Mood tracking integration');
console.log('  • Emergency support system');
console.log('  • Login required on every visit');
console.log('📝 Demo account: demo@ecomind.com / demo123');