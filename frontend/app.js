/* ============================================================
   CineBook India – Full App Controller
   Handles: Auth (Login + Sign Up), Hero Slider, Movies, Shows,
            Seats, Booking, Admin, My Tickets
   Currency: Indian Rupees (₹)
   ============================================================ */

const API_URL      = 'http://localhost:3000';
const STANDARD_PRICE = 250;   // ₹250 per Standard seat
const PREMIUM_PRICE  = 450;   // ₹450 per Premium seat
const CONV_FEE_PCT   = 0.05;  // 5% convenience fee

/* ================================================================
   AUTH MODULE
   ================================================================ */
const auth = {
    currentUser: null,

    /* Built-in admin – regular users stored in localStorage */
    SYSTEM_USERS: [
        { id: 'admin', email: 'admin', password: 'admin123', role: 'admin', name: 'Admin' },
        { id: 'u1',    email: 'user',  password: 'user123',  role: 'user',  name: 'John Doe' },
    ],

    _loginType: 'user',

    init() {
        const saved = sessionStorage.getItem('cinebook_user');
        if (saved) {
            this.currentUser = JSON.parse(saved);
        }
        this.renderAuthBar();
    },

    /* Return all users (system + registered) */
    getAllUsers() {
        const registered = JSON.parse(localStorage.getItem('cinebook_registered_users') || '[]');
        return [...this.SYSTEM_USERS, ...registered];
    },

    /* ---------- Render Auth Bar ---------- */
    renderAuthBar() {
        const area = document.getElementById('auth-area');
        if (!area) return;
        if (this.currentUser) {
            const isAdmin = this.currentUser.role === 'admin';
            area.innerHTML = `
                ${isAdmin ? `<button class="admin-panel-btn" onclick="adminPanel.open()">⚙️ Admin</button>` : ''}
                <div class="user-chip">
                    <div class="avatar">${this.currentUser.name[0].toUpperCase()}</div>
                    <span>${this.currentUser.name.split(' ')[0]}</span>
                    <span class="logout-link" onclick="auth.logout()">Logout</span>
                </div>
            `;
        } else {
            area.innerHTML = `
                <button class="auth-btn login" onclick="auth.openLoginModal()">Login</button>
                <button class="auth-btn signup" onclick="auth.openSignupModal()">Sign Up</button>
            `;
        }
    },

    /* ---------- LOGIN ---------- */
    openLoginModal() {
        document.getElementById('login-modal').classList.remove('hidden');
        this.switchTab('user');
    },

    closeLoginModal() {
        document.getElementById('login-modal').classList.add('hidden');
        const errEl = document.getElementById('login-error');
        if (errEl) errEl.classList.add('hidden');
    },

    switchTab(type) {
        this._loginType = type;
        const titleEl    = document.getElementById('login-title');
        const subtitleEl = document.getElementById('login-subtitle');
        document.getElementById('tab-user')?.classList.toggle('active', type === 'user');
        document.getElementById('tab-admin')?.classList.toggle('active', type === 'admin');
        if (type === 'admin') {
            if (titleEl)    titleEl.textContent    = 'Admin Login';
            if (subtitleEl) subtitleEl.textContent = 'Manage movies, shows & bookings';
        } else {
            if (titleEl)    titleEl.textContent    = 'Welcome Back!';
            if (subtitleEl) subtitleEl.textContent = 'Login to book your seats';
        }
    },

    handleLogin(e) {
        e.preventDefault();
        const email    = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value.trim();
        const user     = this.getAllUsers().find(u => u.email === email && u.password === password);

        const errEl = document.getElementById('login-error');

        if (!user) {
            errEl.textContent = 'Invalid email or password.';
            errEl.classList.remove('hidden');
            return;
        }
        if (this._loginType === 'admin' && user.role !== 'admin') {
            errEl.textContent = 'This account does not have admin access.';
            errEl.classList.remove('hidden');
            return;
        }

        this.currentUser = user;
        sessionStorage.setItem('cinebook_user', JSON.stringify(user));
        this.closeLoginModal();
        this.renderAuthBar();
        showToast(`Welcome back, ${user.name}! 🎬`, 'success');
    },

    /* ---------- SIGN UP ---------- */
    openSignupModal() {
        document.getElementById('signup-modal').classList.remove('hidden');
        const errEl = document.getElementById('signup-error');
        if (errEl) errEl.classList.add('hidden');
    },

    closeSignupModal() {
        document.getElementById('signup-modal').classList.add('hidden');
    },

    handleSignup(e) {
        e.preventDefault();
        const name     = document.getElementById('signup-name').value.trim();
        const email    = document.getElementById('signup-email-field').value.trim().toLowerCase();
        const phone    = document.getElementById('signup-phone').value.trim();
        const password = document.getElementById('signup-password').value;
        const confirm  = document.getElementById('signup-confirm').value;
        const errEl    = document.getElementById('signup-error');

        const showErr = (msg) => { errEl.textContent = msg; errEl.classList.remove('hidden'); };

        if (password !== confirm) { showErr('Passwords do not match.'); return; }
        if (password.length < 6) { showErr('Password must be at least 6 characters.'); return; }

        const existing = this.getAllUsers().find(u => u.email === email || u.email === phone);
        if (existing) { showErr('An account with this email already exists.'); return; }

        const newUser = {
            id:       `u_${Date.now()}`,
            email,
            phone,
            password,
            role:     'user',
            name,
        };

        const registered = JSON.parse(localStorage.getItem('cinebook_registered_users') || '[]');
        registered.push(newUser);
        localStorage.setItem('cinebook_registered_users', JSON.stringify(registered));

        // Auto-login
        this.currentUser = newUser;
        sessionStorage.setItem('cinebook_user', JSON.stringify(newUser));
        this.closeSignupModal();
        this.renderAuthBar();
        showToast(`Account created! Welcome, ${name}! 🎉`, 'success');
    },

    /* ---------- LOGOUT ---------- */
    logout() {
        this.currentUser = null;
        sessionStorage.removeItem('cinebook_user');
        this.renderAuthBar();
        app.showHome();
        showToast('Logged out successfully.', 'info');
    },

    requireLogin() {
        if (!this.currentUser) {
            this.openLoginModal();
            return false;
        }
        return true;
    }
};

/* ================================================================
   HERO SLIDER
   ================================================================ */
const heroSlider = {
    currentIndex: 0,
    autoTimer: null,
    slides: [],

    init(movies) {
        const container = document.getElementById('hero-slides');
        const dotsEl    = document.getElementById('hero-dots');
        if (!container || !dotsEl) return;

        this.slides = movies.filter(m => !m.comingSoon).slice(0, 5);
        container.innerHTML = '';
        dotsEl.innerHTML    = '';

        this.slides.forEach((m, i) => {
            const slide = document.createElement('div');
            slide.className = `hero-slide${i === 0 ? ' active' : ''}`;
            slide.style.backgroundImage = `url('${m.poster_url || ''}')`;
            slide.innerHTML = `
                <div class="hero-slide-overlay">
                    <h1>${m.name}</h1>
                    <p>${m.duration} mins &nbsp;·&nbsp; ${m.language} &nbsp;·&nbsp; ${m.genre || 'Cinema'}</p>
                    <div class="hero-cta-row">
                        <button class="primary-btn" style="width:auto;padding:.6rem 1.8rem;"
                            onclick="app.showMovieDetails(app.movies.find(x=>x.movie_id===${m.movie_id}))">🎫 Book Now</button>
                    </div>
                </div>
            `;
            container.appendChild(slide);

            const dot = document.createElement('div');
            dot.className = `hero-dot${i === 0 ? ' active' : ''}`;
            dot.onclick = () => this.goTo(i);
            dotsEl.appendChild(dot);
        });

        this.startAuto();
    },

    goTo(idx) {
        const slides = document.querySelectorAll('.hero-slide');
        const dots   = document.querySelectorAll('.hero-dot');
        if (!slides.length) return;
        slides[this.currentIndex]?.classList.remove('active');
        dots[this.currentIndex]?.classList.remove('active');
        this.currentIndex = (idx + this.slides.length) % this.slides.length;
        slides[this.currentIndex]?.classList.add('active');
        dots[this.currentIndex]?.classList.add('active');
    },

    next() { this.goTo(this.currentIndex + 1); },
    prev() { this.goTo(this.currentIndex - 1); },

    startAuto() {
        clearInterval(this.autoTimer);
        this.autoTimer = setInterval(() => this.next(), 5000);
    }
};

/* ================================================================
   ADMIN PANEL
   ================================================================ */
const adminPanel = {
    open() {
        if (!auth.currentUser || auth.currentUser.role !== 'admin') {
            showToast('Admin access only!', 'error');
            return;
        }
        document.getElementById('admin-modal').classList.remove('hidden');
        this.showTab('add-movie');
    },

    close() { document.getElementById('admin-modal').classList.add('hidden'); },

    showTab(tab) {
        document.querySelectorAll('.admin-tab-content').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.admin-tab-btn').forEach(el => el.classList.remove('active'));
        document.getElementById(`admin-${tab}`)?.classList.add('active');
        if (event && event.currentTarget) event.currentTarget.classList.add('active');
        if (tab === 'view-bookings') this.loadBookings();
    },

    addMovie(e) {
        e.preventDefault();
        const newMovie = {
            movie_id:  Date.now(),
            name:      document.getElementById('admin-movie-name').value,
            duration:  parseInt(document.getElementById('admin-movie-duration').value),
            language:  document.getElementById('admin-movie-lang').value,
            poster_url:document.getElementById('admin-movie-poster').value || 'https://via.placeholder.com/300x420?text=New+Movie',
            genre:     document.getElementById('admin-movie-genre').value || 'General',
            rating:    document.getElementById('admin-movie-rating').value || 'UA',
        };
        app.movies.push(newMovie);
        document.getElementById('admin-success').classList.remove('hidden');
        document.getElementById('add-movie-form').reset();
        setTimeout(() => document.getElementById('admin-success')?.classList.add('hidden'), 3000);
        showToast(`'${newMovie.name}' added!`, 'success');
    },

    loadBookings() {
        const el = document.getElementById('admin-bookings-list');
        const bookings = JSON.parse(localStorage.getItem('cinebook_bookings') || '[]');
        if (!bookings.length) { el.innerHTML = '<p class="loading-text">No bookings yet.</p>'; return; }
        el.innerHTML = bookings.map(b => `
            <div class="admin-booking-row">
                <div>
                    <strong>#${b.booking_id}</strong><br>
                    <span style="color:var(--text-muted);font-size:.78rem">${b.customer_name} · ${b.customer_phone}</span>
                </div>
                <div style="text-align:right">
                    <span style="color:var(--accent);font-weight:700">₹${Number(b.total_amount).toLocaleString('en-IN')}</span><br>
                    <span style="color:var(--text-muted);font-size:.78rem">${b.movie_name}</span>
                </div>
            </div>
        `).join('');
    }
};

/* ================================================================
   SEARCH
   ================================================================ */
const search = {
    init() {
        const input = document.getElementById('search-input');
        const dd    = document.getElementById('search-dropdown');
        if (!input || !dd) return;

        input.addEventListener('input', () => {
            const q = input.value.toLowerCase().trim();
            if (!q || !app.movies.length) { dd.classList.remove('open'); return; }
            const results = app.movies.filter(m => m.name.toLowerCase().includes(q)).slice(0, 6);
            if (!results.length) { dd.classList.remove('open'); return; }
            dd.innerHTML = results.map(m => `
                <div class="search-result-item" data-id="${m.movie_id}">
                    <img src="${m.poster_url}" alt="${m.name}" onerror="this.src='https://via.placeholder.com/36x48'">
                    <div>
                        <div style="font-weight:600;font-size:.88rem">${m.name}</div>
                        <div style="font-size:.75rem;color:var(--text-muted)">${m.duration} mins · ${m.language}</div>
                    </div>
                </div>
            `).join('');
            dd.querySelectorAll('.search-result-item').forEach(item => {
                item.addEventListener('click', () => {
                    const movie = app.movies.find(x => x.movie_id == item.dataset.id);
                    if (movie) app.showMovieDetails(movie);
                    input.value = '';
                    dd.classList.remove('open');
                });
            });
            dd.classList.add('open');
        });

        document.addEventListener('click', (e) => {
            if (!document.getElementById('search-bar-container')?.contains(e.target)) {
                dd.classList.remove('open');
            }
        });
    }
};

/* ================================================================
   TOAST NOTIFICATION
   ================================================================ */
function showToast(msg, type = 'info') {
    const existing = document.getElementById('toast-el');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'toast-el';
    const colors = { success: '#22c55e', error: '#ef4444', info: '#6ec6ff' };
    const c = colors[type] || colors.info;
    toast.style.cssText = `
        position:fixed; bottom:24px; left:50%; transform:translateX(-50%) translateY(20px);
        background:${c}18; border:1px solid ${c}55; color:${c};
        padding:.65rem 1.5rem; border-radius:50px; font-size:.9rem; font-weight:600;
        z-index:9999; backdrop-filter:blur(12px); white-space:nowrap;
        opacity:0; transition:all .3s; box-shadow:0 4px 20px rgba(0,0,0,.4);
    `;
    toast.textContent = msg;
    document.body.appendChild(toast);
    requestAnimationFrame(() => { toast.style.opacity='1'; toast.style.transform='translateX(-50%) translateY(0)'; });
    setTimeout(() => { toast.style.opacity='0'; setTimeout(() => toast.remove(), 300); }, 3200);
}

/* ================================================================
   MAIN APP
   ================================================================ */
const app = {
    movies: [],
    currentMovie: null,
    currentShow: null,
    seats: [],
    selectedSeats: new Set(),
    activeGenre: 'All',

    contentEl: null,

    async init() {
        this.contentEl = document.getElementById('app-content');
        auth.init();
        search.init();

        document.getElementById('home-link').addEventListener('click', e => { e.preventDefault(); this.showHome(); });
        document.getElementById('nav-home')?.addEventListener('click', e => { e.preventDefault(); this.showHome(); });
        document.getElementById('nav-my-tickets')?.addEventListener('click', e => { e.preventDefault(); this.showMyTickets(); });

        await this.showHome();
    },

    /* ---- API ---- */
    async fetchAPI(endpoint, options = {}) {
        try {
            const res = await fetch(`${API_URL}${endpoint}`, { headers: { 'Content-Type': 'application/json' }, ...options });
            if (!res.ok) throw new Error(`${res.status}`);
            return await res.json();
        } catch {
            return this.getMockData(endpoint);
        }
    },

    /* ---- HOME ---- */
    async showHome() {
        this.contentEl.innerHTML = document.getElementById('home-template').innerHTML;

        document.getElementById('filter-tabs').addEventListener('click', e => {
            if (!e.target.classList.contains('filter-tab')) return;
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            this.activeGenre = e.target.dataset.genre;
            this.renderMovieGrid();
            this.renderComingSoon();
        });
        document.getElementById('sort-select').addEventListener('change', () => this.renderMovieGrid());

        const movies = await this.fetchAPI('/movies');
        this.movies = movies;
        heroSlider.init(movies);
        this.renderMovieGrid();
        this.renderComingSoon();
        search.init();
    },

    getFilteredMovies() {
        let list = this.movies.filter(m => !m.comingSoon);
        if (this.activeGenre !== 'All') list = list.filter(m => (m.genre || '').toLowerCase().includes(this.activeGenre.toLowerCase()));
        const sort = document.getElementById('sort-select')?.value || 'default';
        if (sort === 'name')     list.sort((a, b) => a.name.localeCompare(b.name));
        if (sort === 'duration') list.sort((a, b) => b.duration - a.duration);
        return list;
    },

    renderMovieGrid() {
        const grid = document.getElementById('movie-grid');
        if (!grid) return;
        const list = this.getFilteredMovies();
        if (!list.length) { grid.innerHTML = '<p class="loading-text">No movies match this filter.</p>'; return; }
        grid.innerHTML = '';
        list.forEach((m, i) => grid.appendChild(this.buildMovieCard(m, i)));
    },

    renderComingSoon() {
        const grid = document.getElementById('coming-soon-grid');
        if (!grid) return;
        const list = this.movies.filter(m => m.comingSoon);
        if (!list.length) { grid.innerHTML = '<p class="loading-text">Check back soon!</p>'; return; }
        grid.innerHTML = '';
        list.forEach((m, i) => grid.appendChild(this.buildMovieCard(m, i, true)));
    },

    buildMovieCard(m, i, comingSoon = false) {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.style.animationDelay = `${i * 0.06}s`;
        card.innerHTML = `
            <img class="movie-poster" src="${m.poster_url}" alt="${m.name}" onerror="this.src='https://via.placeholder.com/300x420?text=${encodeURIComponent(m.name)}'">
            <div class="movie-card-overlay">
                <button class="overlay-book-btn">${comingSoon ? '🔔 Remind Me' : '🎫 Book Now'}</button>
            </div>
            <div class="movie-card-body">
                <h3>${m.name}</h3>
                <div class="movie-card-meta">
                    <span class="movie-card-rating">★ ${m.imdb || '8.5'}</span>
                    <span class="movie-card-genre-badge">${m.genre || 'Cinema'}</span>
                </div>
                <div class="movie-card-meta" style="margin-top:.25rem">
                    <span>${m.duration} mins</span><span>·</span><span>${m.language}</span>
                </div>
            </div>
        `;
        card.addEventListener('click', () => this.showMovieDetails(m));
        card.querySelector('.overlay-book-btn').addEventListener('click', e => {
            e.stopPropagation();
            if (comingSoon) { showToast(`Reminder set for "${m.name}"! 🔔`, 'info'); return; }
            this.showMovieDetails(m);
        });
        return card;
    },

    /* ---- MOVIE DETAILS ---- */
    async showMovieDetails(movie) {
        if (!movie) return;
        this.currentMovie = movie;
        this.currentShow  = null;
        this.selectedSeats.clear();
        window.scrollTo({ top: 0, behavior: 'smooth' });

        this.contentEl.innerHTML = document.getElementById('movie-details-template').innerHTML;

        const backdrop = document.getElementById('movie-backdrop');
        if (backdrop) backdrop.style.backgroundImage = `url('${movie.poster_url}')`;

        document.getElementById('detail-poster').src         = movie.poster_url;
        document.getElementById('detail-title').textContent   = movie.name;
        document.getElementById('detail-duration').textContent = movie.duration;
        document.getElementById('detail-language').textContent = movie.language;
        document.getElementById('detail-genre').textContent   = movie.genre || 'Action';
        document.getElementById('detail-rating').textContent  = movie.rating || 'UA';
        document.getElementById('detail-description').textContent = movie.description || 'An epic cinematic experience.';

        document.getElementById('back-home-btn').addEventListener('click', () => this.showHome());

        // Date tabs – next 7 days
        const dateTabs = document.getElementById('date-tabs');
        const today = new Date();
        const dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() + i); return d; });
        dateTabs.innerHTML = dates.map((d, i) => `
            <button class="date-tab${i === 0 ? ' active' : ''}" data-date="${d.toISOString().split('T')[0]}">
                <span>${d.toLocaleString('en-IN', { weekday: 'short' })}</span>
                ${d.getDate()} ${d.toLocaleString('en-IN', { month: 'short' })}
            </button>
        `).join('');
        dateTabs.addEventListener('click', e => {
            const btn = e.target.closest('.date-tab');
            if (!btn) return;
            dateTabs.querySelectorAll('.date-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            this.loadShows(movie);
        });

        await this.loadShows(movie);
    },

    async loadShows(movie) {
        const showList = document.getElementById('show-list');
        if (!showList) return;
        showList.innerHTML = '<p class="loading-text">Loading shows...</p>';
        const shows = await this.fetchAPI(`/shows/${movie.movie_id}`);
        showList.innerHTML = '';
        if (!shows.length) { showList.innerHTML = '<p class="loading-text">No shows available.</p>'; return; }
        shows.forEach(show => {
            const card = document.createElement('div');
            card.className = 'show-card';
            card.innerHTML = `
                <div class="show-time">${show.show_time}</div>
                <div class="show-date">${show.date}</div>
                <div class="show-venue">📍 ${show.theatre_name || 'PVR Cinemas'} · ${show.screen_name}</div>
            `;
            card.addEventListener('click', () => {
                document.querySelectorAll('.show-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                setTimeout(() => this.selectShow(show), 300);
            });
            showList.appendChild(card);
        });
    },

    /* ---- SEAT SELECTION ---- */
    async selectShow(show) {
        this.currentShow = show;
        this.selectedSeats.clear();
        window.scrollTo({ top: 0, behavior: 'smooth' });

        this.contentEl.innerHTML = document.getElementById('seat-selection-template').innerHTML;

        const infoBar = document.getElementById('show-info-bar');
        if (infoBar) {
            infoBar.innerHTML = `
                <strong>${this.currentMovie.name}</strong>
                <span class="show-info-separator">|</span>
                <span>${show.show_time} · ${show.date}</span>
                <span class="show-info-separator">|</span>
                <span>📍 ${show.theatre_name || 'PVR Cinemas'}</span>
            `;
        }

        document.getElementById('back-to-movie-btn').addEventListener('click', () => this.showMovieDetails(this.currentMovie));
        document.getElementById('panel-book-btn').addEventListener('click', () => this.openBookingForm());

        const grid = document.getElementById('seats-grid');
        grid.innerHTML = '<p class="loading-text" style="grid-column:span 5">Loading seats...</p>';

        this.seats = await this.fetchAPI(`/seats/${show.show_id}`);
        this.renderSeats();
        this.updatePanel();
    },

    renderSeats() {
        const grid = document.getElementById('seats-grid');
        if (!grid) return;
        grid.innerHTML = '';

        const rows = {};
        this.seats.forEach(s => {
            const row = s.seat_number.replace(/[0-9]/g, '').trim();
            if (!rows[row]) rows[row] = [];
            rows[row].push(s);
        });

        Object.entries(rows).forEach(([rowLabel, seats]) => {
            const label = document.createElement('div');
            label.className = 'seat-row-label';
            label.textContent = `Row ${rowLabel}`;
            grid.appendChild(label);

            seats.forEach(seat => {
                const el = document.createElement('div');
                const isPremium = seat.type === 'Premium';
                el.className = `seat ${seat.is_booked ? 'booked' : 'available'}${isPremium ? ' premium' : ''}`;
                el.textContent = seat.seat_number;
                el.dataset.id  = seat.seat_id;
                el.title       = `${seat.seat_number} · ${seat.type} · ₹${isPremium ? PREMIUM_PRICE : STANDARD_PRICE}`;

                if (!seat.is_booked) {
                    el.addEventListener('click', () => {
                        if (this.selectedSeats.has(seat.seat_id)) {
                            this.selectedSeats.delete(seat.seat_id);
                            el.classList.remove('selected');
                        } else {
                            this.selectedSeats.add(seat.seat_id);
                            el.classList.add('selected');
                        }
                        this.updatePanel();
                    });
                }
                grid.appendChild(el);
            });
        });
    },

    calculateTotal() {
        let total = 0;
        this.selectedSeats.forEach(id => {
            const seat = this.seats.find(s => s.seat_id === id);
            total += seat?.type === 'Premium' ? PREMIUM_PRICE : STANDARD_PRICE;
        });
        return total;
    },

    updatePanel() {
        const count = this.selectedSeats.size;
        const total = this.calculateTotal();
        const seatNames = Array.from(this.selectedSeats).map(id => this.seats.find(s => s.seat_id === id)?.seat_number || id);
        const panelSeats = document.getElementById('panel-selected-seats');
        const panelTotal = document.getElementById('panel-total');
        const panelBtn   = document.getElementById('panel-book-btn');
        if (panelSeats) panelSeats.textContent = count > 0 ? seatNames.join(', ') : 'None';
        if (panelTotal) panelTotal.textContent = `₹${total.toLocaleString('en-IN')}`;
        if (panelBtn)   panelBtn.disabled       = count === 0;
    },

    /* ---- BOOKING FORM ---- */
    openBookingForm() {
        if (!auth.requireLogin()) return;
        if (this.selectedSeats.size === 0) { showToast('Please select at least one seat.', 'error'); return; }
        window.scrollTo({ top: 0, behavior: 'smooth' });

        this.contentEl.innerHTML = document.getElementById('booking-form-template').innerHTML;
        document.getElementById('back-to-seats-btn').addEventListener('click', () => this.selectShow(this.currentShow));

        const total    = this.calculateTotal();
        const convFee  = Math.round(total * CONV_FEE_PCT);
        const grand    = total + convFee;
        const seatNames = Array.from(this.selectedSeats).map(id => this.seats.find(s => s.seat_id === id)?.seat_number || id);

        document.getElementById('summary-grand-total').textContent = `₹${total.toLocaleString('en-IN')}`;
        document.getElementById('summary-conv-fee').textContent    = `₹${convFee.toLocaleString('en-IN')}`;
        document.getElementById('summary-final').textContent       = `₹${grand.toLocaleString('en-IN')}`;

        document.getElementById('summary-movie-info').innerHTML = `
            <img src="${this.currentMovie.poster_url}" alt="${this.currentMovie.name}" onerror="this.src='https://via.placeholder.com/52x68'">
            <div>
                <div class="sm-title">${this.currentMovie.name}</div>
                <div class="sm-meta">${this.currentShow.show_time} · ${this.currentShow.date}</div>
                <div class="sm-meta">📍 ${this.currentShow.theatre_name || 'PVR Cinemas'}</div>
            </div>
        `;

        document.getElementById('summary-rows').innerHTML = seatNames.map(sn => {
            const seat  = this.seats.find(s => s.seat_number === sn);
            const price = seat?.type === 'Premium' ? PREMIUM_PRICE : STANDARD_PRICE;
            return `<div class="summary-row"><span>${sn} (${seat?.type || 'Standard'})</span><span>₹${price.toLocaleString('en-IN')}</span></div>`;
        }).join('');

        // Payment option toggle
        document.querySelectorAll('.payment-opt').forEach(opt => {
            opt.addEventListener('click', () => {
                document.querySelectorAll('.payment-opt').forEach(o => o.classList.remove('selected'));
                opt.classList.add('selected');
            });
        });

        // Pre-fill name
        if (auth.currentUser) document.getElementById('customer-name').value = auth.currentUser.name;

        document.getElementById('customer-form').addEventListener('submit', e => this.submitBooking(e));
    },

    async submitBooking(e) {
        e.preventDefault();
        const name    = document.getElementById('customer-name').value;
        const phone   = document.getElementById('customer-phone').value;
        const email   = document.getElementById('customer-email').value;
        const total   = this.calculateTotal();
        const convFee = Math.round(total * CONV_FEE_PCT);
        const grand   = total + convFee;
        const seatIds = Array.from(this.selectedSeats);

        const btn = document.getElementById('confirm-booking-btn');
        btn.disabled    = true;
        btn.textContent = '⏳ Processing...';

        await new Promise(r => setTimeout(r, 1800));

        let bookingId;
        try {
            const res = await fetch(`${API_URL}/booking`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customer_name: name, customer_phone: phone, show_id: this.currentShow.show_id, seat_ids: seatIds, total_amount: grand })
            });
            if (!res.ok) throw new Error('fail');
            const data = await res.json();
            bookingId = data.booking_id;
        } catch {
            bookingId = `CB${Date.now()}`;
        }

        const seatNames = seatIds.map(id => this.seats.find(s => s.seat_id === id)?.seat_number || id);

        const booking = {
            booking_id:     bookingId,
            user_id:        auth.currentUser?.id || 'guest',
            movie_name:     this.currentMovie.name,
            movie_id:       this.currentMovie.movie_id,
            poster_url:     this.currentMovie.poster_url,
            show_time:      this.currentShow.show_time,
            show_date:      this.currentShow.date,
            theatre:        this.currentShow.theatre_name || 'PVR Cinemas',
            screen:         this.currentShow.screen_name,
            customer_name:  name,
            customer_phone: phone,
            customer_email: email,
            seats:          seatNames,
            total_amount:   grand,
            booked_at:      new Date().toISOString(),
            status:         'confirmed',
        };

        // Persist to localStorage
        const existing = JSON.parse(localStorage.getItem('cinebook_bookings') || '[]');
        existing.unshift(booking);
        localStorage.setItem('cinebook_bookings', JSON.stringify(existing.slice(0, 100)));

        this.showModal(bookingId, grand, seatNames);
    },

    showModal(bookingId, amount, seatNames) {
        document.getElementById('modal-booking-id').textContent  = bookingId;
        document.getElementById('modal-movie').textContent       = this.currentMovie.name;
        document.getElementById('modal-show-info').textContent   = `${this.currentShow.show_time} · ${this.currentShow.date} · ${this.currentShow.theatre_name || 'PVR Cinemas'}`;
        document.getElementById('modal-seats').textContent       = (seatNames || []).join(', ');
        document.getElementById('modal-amount').textContent      = `₹${amount.toLocaleString('en-IN')}`;
        document.getElementById('booking-modal').classList.remove('hidden');
        showToast('Booking confirmed! 🎉', 'success');
    },

    closeModal() {
        document.getElementById('booking-modal').classList.add('hidden');
        this.showMyTickets();  // Go to My Tickets after confirmation
    },

    /* ---- MY TICKETS ---- */
    showMyTickets() {
        if (!auth.requireLogin()) return;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.contentEl.innerHTML = document.getElementById('my-tickets-template').innerHTML;

        const userId   = auth.currentUser.id;
        const allBooks = JSON.parse(localStorage.getItem('cinebook_bookings') || '[]');
        const myBooks  = allBooks.filter(b => b.user_id === userId);

        const container = document.getElementById('tickets-list');
        if (!myBooks.length) {
            container.innerHTML = `
                <div class="empty-tickets-state">
                    <div class="empty-icon">🎟️</div>
                    <h3>No Tickets Yet</h3>
                    <p>You haven't booked any tickets. Start exploring movies!</p>
                    <button class="primary-btn" onclick="app.showHome()">Browse Movies</button>
                </div>
            `;
            return;
        }

        container.innerHTML = myBooks.map(b => {
            const seats    = Array.isArray(b.seats) ? b.seats.join(', ') : b.seats;
            const dateStr  = b.booked_at ? new Date(b.booked_at).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : '';
            const status   = b.status || 'confirmed';
            return `
                <div class="ticket-card">
                    <div class="ticket-movie-strip">
                        <img src="${b.poster_url || ''}" alt="${b.movie_name}" onerror="this.style.background='var(--surface2)'">
                    </div>
                    <div class="ticket-perforation"></div>
                    <div class="ticket-body">
                        <div class="ticket-top">
                            <div class="ticket-movie-name">${b.movie_name}</div>
                            <span class="ticket-status-badge ${status}">${status === 'confirmed' ? '✅ Confirmed' : '❌ Cancelled'}</span>
                        </div>
                        <div class="ticket-meta-row">
                            <span>🕐 ${b.show_time}</span>
                            <span>🗓 ${b.show_date}</span>
                            <span>📍 ${b.theatre}</span>
                            ${b.screen ? `<span>🎬 ${b.screen}</span>` : ''}
                        </div>
                        <div class="ticket-bottom">
                            <div>
                                <div class="ticket-seats">Seats: <strong>${seats}</strong></div>
                                <div class="ticket-booking-id">Booking ID: ${b.booking_id} &nbsp;·&nbsp; Booked ${dateStr}</div>
                            </div>
                            <div class="ticket-amount">₹${Number(b.total_amount).toLocaleString('en-IN')}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    /* ---- MOCK DATA (offline fallback) ---- */
    getMockData(endpoint) {
        if (endpoint === '/movies') {
            return [
                { movie_id:1, name:'Inception', duration:148, language:'English', genre:'Sci-Fi', rating:'UA', imdb:'8.8', poster_url:'https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg', description:'A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea into the mind of a CEO.' },
                { movie_id:2, name:'Interstellar', duration:169, language:'English', genre:'Sci-Fi', rating:'UA', imdb:'8.6', poster_url:'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg', description:"A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival." },
                { movie_id:3, name:'Oppenheimer', duration:180, language:'English', genre:'Drama', rating:'A', imdb:'8.3', poster_url:'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg', description:'The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb during WWII.' },
                { movie_id:4, name:'Kalki 2898 AD', duration:181, language:'Telugu', genre:'Action', rating:'UA', imdb:'7.2', poster_url:'https://image.tmdb.org/t/p/w500/pUI43goFbezp9tBWkHbZMjnMKRp.jpg', description:'In the distant future, a warrior rises to protect the world against a powerful evil force.' },
                { movie_id:5, name:'Pushpa 2', duration:210, language:'Telugu', genre:'Action', rating:'A', imdb:'7.8', poster_url:'https://image.tmdb.org/t/p/w500/dMDpVJ5GJaBoKYGYRYsW99rJ63y.jpg', description:'Pushpa Raj continues to expand his red sandalwood smuggling empire while battling corrupt system.' },
                { movie_id:6, name:'Dunki', duration:161, language:'Hindi', genre:'Drama', rating:'UA', imdb:'6.8', poster_url:'https://image.tmdb.org/t/p/w500/dCRXVJNhGHrTqOrxDhk8gIVLMi4.jpg', description:'The story of illegal immigration through the eyes of common people wanting a better life.', comingSoon:true },
                { movie_id:7, name:'Fighter', duration:167, language:'Hindi', genre:'Action', rating:'UA', imdb:'6.5', poster_url:'https://image.tmdb.org/t/p/w500/yFmkZQpHo7GKmqGiI97M3wnwMEf.jpg', description:"India's first aerial action franchise based on the lives of air force personnel.", comingSoon:true },
            ];
        }
        if (endpoint.startsWith('/shows/')) {
            const id = parseInt(endpoint.split('/')[2] || 1);
            return [
                { show_id: id*10+1, show_time:'10:30 AM', date:'2026-03-25', screen_name:'Screen 1', theatre_name:'PVR Cinemas' },
                { show_id: id*10+2, show_time:'01:45 PM', date:'2026-03-25', screen_name:'Screen 2', theatre_name:'INOX' },
                { show_id: id*10+3, show_time:'04:30 PM', date:'2026-03-25', screen_name:'Screen A', theatre_name:'Cinepolis' },
                { show_id: id*10+4, show_time:'07:00 PM', date:'2026-03-25', screen_name:'Screen 1', theatre_name:'PVR Cinemas' },
                { show_id: id*10+5, show_time:'10:15 PM', date:'2026-03-25', screen_name:'Gold Class', theatre_name:'PVR Cinemas' },
            ];
        }
        if (endpoint.startsWith('/seats/')) {
            const rows = ['A','B','C','D','E'];
            const seats = [];
            rows.forEach((row, ri) => {
                for (let c = 1; c <= 10; c++) {
                    seats.push({ seat_id: ri*10+c, seat_number:`${row}${c}`, type: ri >= 3 ? 'Premium' : 'Standard', is_booked: Math.random() > 0.72 });
                }
            });
            return seats;
        }
        return [];
    }
};

/* ================================================================
   BOOT
   ================================================================ */
document.addEventListener('DOMContentLoaded', () => { app.init(); });
