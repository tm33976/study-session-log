# Study Session Log

Study Session Log is a small study tracker. You write down what you covered, how long it took, what to do next time, and a mistake you still need to fix. A weekly goal shows hours done against the minutes you planned for each subject.

## The problem

After you study, you forget what you covered and how long it took, so the next session starts from zero.

## Features

- Add a study session with subject, topic, minutes, an optional note, what to do next time, and an optional mistake.
- Mark a mistake fixed.
- Edit and delete a session.
- Filter the list by subject.
- Set a weekly minute goal for a subject.
- See hours logged this week compared with that goal.
- The week runs Monday through Sunday in Asia/Kolkata.

## Technologies

- MongoDB
- Express
- React
- Node

The client is a React app built with Vite. The server uses Mongoose to talk to MongoDB.

## Architecture

```text
client (React, Vite)  --  /api  -->  server (Express)  -->  MongoDB
```

Two collections:

- `sessions` — one document per study session: subject, topic, minutes (1 to 600), note, nextTime, mistake, mistakeFixed, createdAt.
- `goals` — one document per subject for the current Monday–Sunday week in Asia/Kolkata: subject and targetMinutes.

The React app talks only to this API. There is no login and no third-party service.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/sessions` | Create a session |
| GET | `/api/sessions` | List sessions, newest first |
| GET | `/api/sessions?subject=` | List sessions for one subject |
| PATCH | `/api/sessions/:id` | Update a session |
| DELETE | `/api/sessions/:id` | Delete a session |
| PUT | `/api/goals` | Set this week's goal (`subject`, `targetMinutes`) |
| GET | `/api/summary` | Minutes logged this week versus the goal |
| GET | `/api/summary?subject=` | Same summary for one subject |

Invalid input returns `400` with an `error` message. A bad session id returns `400`. A missing session returns `404`. A database failure returns `500` with `Database error`.

## Setup

You need Node.js 18 or newer and a MongoDB database. That can be MongoDB running on your machine, or any database you can reach with a connection string.

```bash
cp .env.example .env
```

`.env.example` sets:

- `PORT` — API port on your machine, default `5000`. Vercel does not use this.
- `MONGO_URI` — MongoDB connection string
- `VITE_API_URL` — leave empty. The client then calls `/api` on the same host. Vite reads it when the client is built.
- `CLIENT_ORIGIN` — optional. Leave it unset when the browser and the API share one host.

The sample URI is a local database:

```text
mongodb://127.0.0.1:27017/study-session-log
```

To use another database, put its connection string in `MONGO_URI`. Do not commit `.env`.

Install dependencies in each app:

```bash
cd server
npm install
cd ../client
npm install
```

## How to run

Start MongoDB locally, or set `MONGO_URI` to a database you can reach.

In one terminal:

```bash
cd server
npm run dev
```

The API listens on `http://localhost:5000` (or whatever `PORT` is in `.env`).

In a second terminal:

```bash
cd client
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to the API. Leave `VITE_API_URL` empty for that. The proxy address is only for the dev server. A production build does not call localhost.

For a one-off API start without file watching, run `npm start` inside `server`.

## Deploy

One Vercel project serves the React client and the Express API. MongoDB is Atlas, through `MONGO_URI`. The database password stays in the Vercel environment, never in git. Do not commit `.env`.

Set these on that Vercel project:

- `MONGO_URI` — the Atlas connection string. The password belongs only here.
- `VITE_API_URL` — leave it unset. The built client calls `/api` on this same host, including preview deployments. Vite inlines the value at build time. Do not set it to localhost.
- `CLIENT_ORIGIN` — not needed. The page and the API share one origin. Set it to the site origin only if the browser is on a different host; the API then allows that origin.

`PORT` is not a Vercel variable.

This repo is the project root. The build publishes the client, and `/api` runs the Express app. Allow Atlas to accept connections from Vercel. No second host is required.

### Tests

From the `server` folder:

```bash
npm test
```

The tests use `mongodb-memory-server`. You do not need a running MongoDB to run them. The first run downloads a MongoDB binary. The suite covers creating a session, validation failure, filtering the list by subject, updating a session, deleting a session, and the weekly summary.

## Screenshots

Placeholder. Add a screenshot of the running app here before submission. It should show the session form, the session list (with next time and mistake), and the weekly hours-done versus goal.

<!-- Replace this note with:
![Study Session Log](docs/screenshots/app.png)
-->

## KNOWN_LIMITATIONS

Known limitations:

- No login. Anyone who can open the app can read and change the log.
- Single user. There are no accounts. Every session shares one database.
- No email import. Sessions are typed in by hand.

## AI development experience

These five entries must be filled by the author from real sessions before submission. Use Code0 (https://marketplace.visualstudio.com/items?itemName=frigga.code0), then write what happened in that session. They are blank on purpose.

### 1.

- Task:
- How Code0 helped:
- What I verified myself:
- Outcome:

### 2.

- Task:
- How Code0 helped:
- What I verified myself:
- Outcome:

### 3.

- Task:
- How Code0 helped:
- What I verified myself:
- Outcome:

### 4.

- Task:
- How Code0 helped:
- What I verified myself:
- Outcome:

### 5.

- Task:
- How Code0 helped:
- What I verified myself:
- Outcome:
