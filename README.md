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
