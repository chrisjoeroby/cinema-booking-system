-- Database: SQLite (3NF Schema)

CREATE TABLE IF NOT EXISTS Movies (
    movie_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    duration INTEGER NOT NULL, -- in minutes
    language TEXT NOT NULL,
    poster_url TEXT
);

CREATE TABLE IF NOT EXISTS Theatres (
    theatre_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Screens (
    screen_id INTEGER PRIMARY KEY AUTOINCREMENT,
    theatre_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    total_seats INTEGER NOT NULL,
    FOREIGN KEY(theatre_id) REFERENCES Theatres(theatre_id)
);

CREATE TABLE IF NOT EXISTS Shows (
    show_id INTEGER PRIMARY KEY AUTOINCREMENT,
    movie_id INTEGER NOT NULL,
    screen_id INTEGER NOT NULL,
    show_time TEXT NOT NULL,
    date TEXT NOT NULL,
    FOREIGN KEY(movie_id) REFERENCES Movies(movie_id),
    FOREIGN KEY(screen_id) REFERENCES Screens(screen_id)
);

CREATE TABLE IF NOT EXISTS Customers (
    customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Seats (
    seat_id INTEGER PRIMARY KEY AUTOINCREMENT,
    screen_id INTEGER NOT NULL,
    seat_number TEXT NOT NULL, -- e.g. A1, B2
    type TEXT DEFAULT 'Standard',
    FOREIGN KEY(screen_id) REFERENCES Screens(screen_id)
);

CREATE TABLE IF NOT EXISTS Bookings (
    booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    show_id INTEGER NOT NULL,
    total_amount REAL NOT NULL,
    booking_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(customer_id) REFERENCES Customers(customer_id),
    FOREIGN KEY(show_id) REFERENCES Shows(show_id)
);

CREATE TABLE IF NOT EXISTS Booking_Seats (
    booking_seat_id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL,
    seat_id INTEGER NOT NULL,
    FOREIGN KEY(booking_id) REFERENCES Bookings(booking_id),
    FOREIGN KEY(seat_id) REFERENCES Seats(seat_id)
);

-- Preliminary Data

INSERT INTO Movies (name, duration, language, poster_url) VALUES 
('Inception', 148, 'English', 'https://image.tmdb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg'),
('Interstellar', 169, 'English', 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'),
('Oppenheimer', 180, 'English', 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg');

INSERT INTO Theatres (name, location) VALUES 
('PVR Cinemas', 'Mumbai'),
('INOX', 'Delhi');

INSERT INTO Screens (theatre_id, name, total_seats) VALUES 
(1, 'Screen 1', 10),
(2, 'Screen A', 10);

INSERT INTO Shows (movie_id, screen_id, show_time, date) VALUES 
(1, 1, '18:00', '2026-03-25'),
(2, 1, '21:00', '2026-03-25'),
(3, 2, '19:30', '2026-03-26');

-- Generate 10 seats for screen 1
INSERT INTO Seats (screen_id, seat_number, type) VALUES 
(1, 'A1', 'Standard'), (1, 'A2', 'Standard'), (1, 'A3', 'Standard'), (1, 'A4', 'Standard'), (1, 'A5', 'Standard'),
(1, 'B1', 'Premium'), (1, 'B2', 'Premium'), (1, 'B3', 'Premium'), (1, 'B4', 'Premium'), (1, 'B5', 'Premium');

-- Generate 10 seats for screen 2
INSERT INTO Seats (screen_id, seat_number, type) VALUES 
(2, 'A1', 'Standard'), (2, 'A2', 'Standard'), (2, 'A3', 'Standard'), (2, 'A4', 'Standard'), (2, 'A5', 'Standard'),
(2, 'B1', 'Premium'), (2, 'B2', 'Premium'), (2, 'B3', 'Premium'), (2, 'B4', 'Premium'), (2, 'B5', 'Premium');
