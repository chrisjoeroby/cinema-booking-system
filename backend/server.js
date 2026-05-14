const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

// API: Get all movies
app.get('/movies', (req, res) => {
    db.all("SELECT * FROM Movies", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// API: Get shows for a specific movie
app.get('/shows/:movieId', (req, res) => {
    const movieId = req.params.movieId;
    const query = `
        SELECT sh.show_id, sh.show_time, sh.date, sc.name as screen_name, th.name as theatre_name
        FROM Shows sh
        JOIN Screens sc ON sh.screen_id = sc.screen_id
        JOIN Theatres th ON sc.theatre_id = th.theatre_id
        WHERE sh.movie_id = ?
    `;
    db.all(query, [movieId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// API: Get seats for a specific show
app.get('/seats/:showId', (req, res) => {
    const showId = req.params.showId;
    const query = `
        SELECT s.seat_id, s.seat_number, s.type,
               CASE WHEN bs.booking_seat_id IS NOT NULL THEN 1 ELSE 0 END AS is_booked
        FROM Seats s
        JOIN Shows sh ON s.screen_id = sh.screen_id
        LEFT JOIN Booking_Seats bs ON s.seat_id = bs.seat_id AND bs.booking_id IN (SELECT booking_id FROM Bookings WHERE show_id = ?)
        WHERE sh.show_id = ?
    `;
    db.all(query, [showId, showId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// API: Create a new booking
app.post('/booking', (req, res) => {
    // req.body: { customer_name, customer_phone, show_id, seat_ids: [1,2,3], total_amount }
    const { customer_name, customer_phone, show_id, seat_ids, total_amount } = req.body;
    
    if (!customer_name || !customer_phone || !show_id || !seat_ids || seat_ids.length === 0) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        // Simple concurrency check: Are any of these seats already booked for this show?
        const placeholders = seat_ids.map(() => '?').join(',');
        const checkQuery = `
            SELECT count(*) as booked_count 
            FROM Booking_Seats bs
            JOIN Bookings b ON bs.booking_id = b.booking_id
            WHERE b.show_id = ? AND bs.seat_id IN (${placeholders})
        `;
        
        db.get(checkQuery, [show_id, ...seat_ids], (err, row) => {
            if (err) {
                db.run("ROLLBACK");
                return res.status(500).json({ error: "Database error during seat check" });
            }
            if (row.booked_count > 0) {
                db.run("ROLLBACK");
                return res.status(400).json({ error: "One or more seats are already booked." });
            }

            // Insert Customer
            db.run("INSERT INTO Customers (name, phone) VALUES (?, ?)", [customer_name, customer_phone], function(err) {
                if (err) {
                    db.run("ROLLBACK");
                    return res.status(500).json({ error: "Could not create customer" });
                }
                const customer_id = this.lastID;

                // Insert Booking
                db.run("INSERT INTO Bookings (customer_id, show_id, total_amount) VALUES (?, ?, ?)", [customer_id, show_id, total_amount], function(err) {
                    if (err) {
                        db.run("ROLLBACK");
                        return res.status(500).json({ error: "Could not create booking" });
                    }
                    const booking_id = this.lastID;

                    // Insert Booking_Seats
                    const stmt = db.prepare("INSERT INTO Booking_Seats (booking_id, seat_id) VALUES (?, ?)");
                    seat_ids.forEach(seat_id => {
                        stmt.run(booking_id, seat_id);
                    });
                    stmt.finalize();

                    db.run("COMMIT", (err) => {
                        if (err) {
                            return res.status(500).json({ error: "Transaction commit failed" });
                        }
                        res.status(201).json({ message: "Booking successful", booking_id });
                    });
                });
            });
        });
    });
});

// API: Get booking details
app.get('/booking/:id', (req, res) => {
    const bookingId = req.params.id;
    const query = `
        SELECT b.booking_id, b.total_amount, b.booking_date, c.name as customer_name, c.phone as customer_phone,
               m.name as movie_name, sh.show_time, sh.date, sc.name as screen_name, th.name as theatre_name
        FROM Bookings b
        JOIN Customers c ON b.customer_id = c.customer_id
        JOIN Shows sh ON b.show_id = sh.show_id
        JOIN Movies m ON sh.movie_id = m.movie_id
        JOIN Screens sc ON sh.screen_id = sc.screen_id
        JOIN Theatres th ON sc.theatre_id = th.theatre_id
        WHERE b.booking_id = ?
    `;
    db.get(query, [bookingId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: "Booking not found" });
        
        // Get seats for this booking
        db.all("SELECT s.seat_number FROM Booking_Seats bs JOIN Seats s ON bs.seat_id = s.seat_id WHERE bs.booking_id = ?", [bookingId], (err, seats) => {
            if (err) return res.status(500).json({ error: err.message });
            row.seats = seats.map(s => s.seat_number);
            res.json(row);
        });
    });
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
