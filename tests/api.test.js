const fs = require('fs');
const path = require('path');

const TEST_DATA_FILE = path.join(__dirname, '..', 'data', 'test-data.txt');
const SEED_DATA_FILE = path.join(__dirname, '..', 'data', 'data.txt');

const db = require('../src/db');
db.setDataFile(TEST_DATA_FILE);

const SEED_DATA = JSON.parse(fs.readFileSync(SEED_DATA_FILE, 'utf-8'));

const request = require('supertest');
const app = require('../src/app');

function resetData() {
  fs.writeFileSync(TEST_DATA_FILE, JSON.stringify(SEED_DATA, null, 2), 'utf-8');
}

beforeAll(() => {
  resetData();
});

beforeEach(() => {
  resetData();
});

afterAll(() => {
  try {
    fs.unlinkSync(TEST_DATA_FILE);
  } catch (e) {
    // file may not exist
  }
});

describe('POST /signup', () => {
  test('creates a new user and returns 201', async () => {
    const res = await request(app)
      .post('/signup')
      .send({ username: 'rahul_gujjar', password: 'pass123', email: 'rahul@example.com' });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('User created successfully');
    expect(res.body.userId).toBe(1);
  });

  test('returns 400 when username is missing', async () => {
    const res = await request(app)
      .post('/signup')
      .send({ password: 'pass123', email: 'rahul@example.com' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Username, password, and email are required');
  });

  test('returns 400 when password is missing', async () => {
    const res = await request(app)
      .post('/signup')
      .send({ username: 'rahul', email: 'rahul@example.com' });

    expect(res.status).toBe(400);
  });

  test('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/signup')
      .send({ username: 'rahul', password: 'pass123' });

    expect(res.status).toBe(400);
  });

  test('returns 409 when username already exists', async () => {
    await request(app)
      .post('/signup')
      .send({ username: 'rahul', password: 'pass123', email: 'rahul@example.com' });

    const res = await request(app)
      .post('/signup')
      .send({ username: 'rahul', password: 'pass456', email: 'other@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Username already exists');
  });

  test('returns 409 when email already exists', async () => {
    await request(app)
      .post('/signup')
      .send({ username: 'rahul', password: 'pass123', email: 'rahul@example.com' });

    const res = await request(app)
      .post('/signup')
      .send({ username: 'different', password: 'pass456', email: 'rahul@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Email already exists');
  });

  test('assigns incremental user IDs', async () => {
    const r1 = await request(app)
      .post('/signup')
      .send({ username: 'alice', password: 'pass1', email: 'alice@example.com' });

    const r2 = await request(app)
      .post('/signup')
      .send({ username: 'bob', password: 'pass2', email: 'bob@example.com' });

    expect(r1.body.userId).toBe(1);
    expect(r2.body.userId).toBe(2);
  });
});

describe('GET /movies', () => {
  test('returns all movies with shows', async () => {
    const res = await request(app).get('/movies');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body[0].title).toBe('Inception');
    expect(res.body[0].shows).toHaveLength(3);
    expect(res.body[1].title).toBe('The Dark Knight');
    expect(res.body[2].title).toBe('Interstellar');
  });
});

describe('GET /movies/:movieId', () => {
  test('returns a specific movie', async () => {
    const res = await request(app).get('/movies/1');

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Inception');
    expect(res.body.genre).toBe('Sci-Fi');
    expect(res.body.duration).toBe(148);
    expect(res.body.shows).toHaveLength(3);
  });

  test('returns 404 when movie is not found', async () => {
    const res = await request(app).get('/movies/999');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Movie not found');
  });

  test('returns 400 for invalid movie id', async () => {
    const res = await request(app).get('/movies/abc');

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid movie ID');
  });
});

describe('GET /movies/:movieId/shows', () => {
  test('returns shows for a movie', async () => {
    const res = await request(app).get('/movies/1/shows');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body[0].showId).toBe(101);
    expect(res.body[0].time).toBe('10:00 AM');
  });

  test('returns 404 when movie is not found', async () => {
    const res = await request(app).get('/movies/999/shows');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Movie not found');
  });
});

describe('POST /bookings/:userId', () => {
  async function signupUser() {
    const res = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    return res.body.userId;
  }

  test('creates a booking and returns 201', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 3 });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Booking successful');
    expect(res.body.bookingId).toBe(1001);
    expect(res.body.movieTitle).toBe('Inception');
    expect(res.body.showTime).toBe('2:00 PM');
    expect(res.body.seats).toBe(3);
    expect(res.body.totalAmount).toBe(750);
  });

  test('deducts available seats after booking', async () => {
    const userId = await signupUser();

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 3 });

    const res = await request(app).get('/movies/1');
    const show = res.body.shows.find(s => s.showId === 102);
    expect(show.availableSeats).toBe(47);
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app)
      .post('/bookings/999')
      .send({ movieId: 1, showId: 102, seats: 2 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });

  test('returns 404 when movie is not found', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 999, showId: 102, seats: 2 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Movie not found');
  });

  test('returns 404 when show is not found', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 999, seats: 2 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Show not found');
  });

  test('returns 400 when not enough seats available', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 100 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Not enough seats available');
  });

  test('returns 400 when seats is zero', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 0 });

    expect(res.status).toBe(400);
  });

  test('returns 400 when seats is negative', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: -1 });

    expect(res.status).toBe(400);
  });

  test('returns 400 when required fields are missing', async () => {
    const userId = await signupUser();

    const res = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('movieId, showId, and seats are required');
  });

  test('generates sequential booking IDs starting from 1001', async () => {
    const userId = await signupUser();

    const b1 = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 101, seats: 1 });

    const b2 = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 1 });

    expect(b1.body.bookingId).toBe(1001);
    expect(b2.body.bookingId).toBe(1002);
  });
});

describe('GET /bookings/:userId', () => {
  test('returns all bookings for a user', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 101, seats: 2 });

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 2, showId: 201, seats: 1 });

    const res = await request(app).get(`/bookings/${userId}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].status).toBe('confirmed');
    expect(res.body[1].status).toBe('confirmed');
  });

  test('returns empty array for user with no bookings', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'newuser', password: 'pass123', email: 'new@example.com' });
    const userId = signup.body.userId;

    const res = await request(app).get(`/bookings/${userId}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app).get('/bookings/999');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });
});

describe('GET /bookings/:userId/:bookingId', () => {
  test('returns a specific booking', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const created = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 3 });

    const res = await request(app).get(`/bookings/${userId}/${created.body.bookingId}`);

    expect(res.status).toBe(200);
    expect(res.body.bookingId).toBe(created.body.bookingId);
    expect(res.body.seats).toBe(3);
    expect(res.body.totalAmount).toBe(750);
    expect(res.body.status).toBe('confirmed');
  });

  test('returns 404 when booking is not found', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const res = await request(app).get(`/bookings/${userId}/9999`);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Booking not found');
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app).get('/bookings/999/1001');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });
});

describe('PUT /bookings/:userId/:bookingId', () => {
  async function createUserWithBooking(seats = 2) {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const booking = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats });

    return { userId, bookingId: booking.body.bookingId };
  }

  test('increases seats and updates total amount', async () => {
    const { userId, bookingId } = await createUserWithBooking(2);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 5 });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Booking updated successfully');
    expect(res.body.bookingId).toBe(bookingId);
    expect(res.body.seats).toBe(5);
    expect(res.body.totalAmount).toBe(1250);
  });

  test('deducts additional seats from available seats', async () => {
    const { userId, bookingId } = await createUserWithBooking(2);

    await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 5 });

    const res = await request(app).get('/movies/1');
    const show = res.body.shows.find(s => s.showId === 102);
    expect(show.availableSeats).toBe(45);
  });

  test('returns 400 when new seats is not greater than current seats', async () => {
    const { userId, bookingId } = await createUserWithBooking(5);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 3 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('New seat count must be greater than current seats');
  });

  test('returns 400 when new seats equals current seats', async () => {
    const { userId, bookingId } = await createUserWithBooking(5);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 5 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('New seat count must be greater than current seats');
  });

  test('returns 400 when not enough additional seats available', async () => {
    const { userId, bookingId } = await createUserWithBooking(2);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 100 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Not enough seats available');
  });

  test('returns 400 when booking is cancelled', async () => {
    const { userId, bookingId } = await createUserWithBooking(2);

    await request(app).delete(`/bookings/${userId}/${bookingId}`);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({ seats: 5 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Cannot update a cancelled booking');
  });

  test('returns 404 when booking is not found', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const res = await request(app)
      .put(`/bookings/${userId}/9999`)
      .send({ seats: 5 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Booking not found');
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app)
      .put('/bookings/999/1001')
      .send({ seats: 5 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });

  test('returns 400 when seats field is missing', async () => {
    const { userId, bookingId } = await createUserWithBooking(2);

    const res = await request(app)
      .put(`/bookings/${userId}/${bookingId}`)
      .send({});

    expect(res.status).toBe(400);
  });
});

describe('DELETE /bookings/:userId/:bookingId', () => {
  async function createUserWithBooking() {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const booking = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 3 });

    return { userId, bookingId: booking.body.bookingId };
  }

  test('cancels a booking and returns 200', async () => {
    const { userId, bookingId } = await createUserWithBooking();

    const res = await request(app).delete(`/bookings/${userId}/${bookingId}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Booking cancelled successfully');
  });

  test('changes booking status to cancelled', async () => {
    const { userId, bookingId } = await createUserWithBooking();

    await request(app).delete(`/bookings/${userId}/${bookingId}`);

    const res = await request(app).get(`/bookings/${userId}/${bookingId}`);
    expect(res.body.status).toBe('cancelled');
  });

  test('restores available seats on cancellation', async () => {
    const { userId, bookingId } = await createUserWithBooking();

    await request(app).delete(`/bookings/${userId}/${bookingId}`);

    const res = await request(app).get('/movies/1');
    const show = res.body.shows.find(s => s.showId === 102);
    expect(show.availableSeats).toBe(50);
  });

  test('returns 400 when booking is already cancelled', async () => {
    const { userId, bookingId } = await createUserWithBooking();

    await request(app).delete(`/bookings/${userId}/${bookingId}`);

    const res = await request(app).delete(`/bookings/${userId}/${bookingId}`);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Booking is already cancelled');
  });

  test('returns 404 when booking is not found', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'testuser', password: 'pass123', email: 'test@example.com' });
    const userId = signup.body.userId;

    const res = await request(app).delete(`/bookings/${userId}/9999`);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Booking not found');
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app).delete('/bookings/999/1001');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });
});

describe('GET /summary/:userId', () => {
  async function setupUserWithMixedBookings() {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'rahul_gujjar', password: 'pass123', email: 'rahul@example.com' });
    const userId = signup.body.userId;

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 101, seats: 2 });

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 102, seats: 3 });

    const b3 = await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 2, showId: 201, seats: 4 });

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 3, showId: 301, seats: 3 });

    await request(app).delete(`/bookings/${userId}/${b3.body.bookingId}`);

    return userId;
  }

  test('returns correct summary for a user', async () => {
    const userId = await setupUserWithMixedBookings();

    const res = await request(app).get(`/summary/${userId}`);

    expect(res.status).toBe(200);
    expect(res.body.userId).toBe(userId);
    expect(res.body.username).toBe('rahul_gujjar');
    expect(res.body.totalBookings).toBe(4);
    expect(res.body.confirmedBookings).toBe(3);
    expect(res.body.cancelledBookings).toBe(1);
    expect(res.body.totalSeatsBooked).toBe(8);
    expect(res.body.totalAmountSpent).toBe(2 * 200 + 3 * 250 + 3 * 250);
  });

  test('returns zeros for user with no bookings', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'newuser', password: 'pass123', email: 'new@example.com' });
    const userId = signup.body.userId;

    const res = await request(app).get(`/summary/${userId}`);

    expect(res.status).toBe(200);
    expect(res.body.totalBookings).toBe(0);
    expect(res.body.confirmedBookings).toBe(0);
    expect(res.body.cancelledBookings).toBe(0);
    expect(res.body.totalSeatsBooked).toBe(0);
    expect(res.body.totalAmountSpent).toBe(0);
  });

  test('returns 404 when user is not found', async () => {
    const res = await request(app).get('/summary/999');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('User not found');
  });

  test('returns 400 for invalid user id', async () => {
    const res = await request(app).get('/summary/abc');

    expect(res.status).toBe(400);
  });
});

describe('data persistence', () => {
  test('writes signup to disk so it survives across reads', async () => {
    await request(app)
      .post('/signup')
      .send({ username: 'persist_test', password: 'pass123', email: 'persist@example.com' });

    const raw = fs.readFileSync(TEST_DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);
    expect(data.users).toHaveLength(1);
    expect(data.users[0].username).toBe('persist_test');
  });

  test('writes booking to disk so it persists', async () => {
    const signup = await request(app)
      .post('/signup')
      .send({ username: 'diskuser', password: 'pass123', email: 'disk@example.com' });
    const userId = signup.body.userId;

    await request(app)
      .post(`/bookings/${userId}`)
      .send({ movieId: 1, showId: 101, seats: 2 });

    const raw = fs.readFileSync(TEST_DATA_FILE, 'utf-8');
    const data = JSON.parse(raw);
    expect(data.users[0].bookings).toHaveLength(1);
    expect(data.users[0].bookings[0].bookingId).toBe(1001);
    expect(data.movies[0].shows[0].availableSeats).toBe(48);
  });
});
