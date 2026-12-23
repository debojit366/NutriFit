# NutriFit

NutriFit is a React and Express app for meal and exercise planning, daily health tracking, and email reminders. MongoDB stores accounts, health records, plans, and reminder schedules.

## Features

- Gemini-generated meal plans with nutrient breakdowns, meal swaps, and grocery checklists.
- Home and gym exercise plans with set, rep, and weight tracking.
- Daily health logging and progress charts for nutrition, hydration, activity, and weight.
- A chat assistant, scheduled email reminders, and tools for account administrators.

## Run locally

Use Node.js 24 and a local MongoDB instance or a development database.

1. Copy [backend/.env.example](backend/.env.example) to `backend/.env` and fill in the configuration.
2. Start the API from the `backend` directory.

   ```sh
   npm ci
   npm run dev
   ```

3. In another terminal, start Vite from the `frontend` directory.

   ```sh
   npm ci
   npm run dev
   ```

Open the local URL printed by Vite. The frontend defaults to `http://localhost:5000/api`. Set `VITE_API_BASE_URL` in `frontend/.env.local` if the API is hosted elsewhere. Set `FRONTEND_URL` in the backend environment to the deployed frontend origin.

Gemini powers generated plans and chat. Email uses Gmail SMTP with an app password. Keep both credentials in the backend environment.

## Docker deployment

The production image serves the React app and Express API on one origin. The same image can run the reminder worker with the command `node workers/reminders.js`.

For a local deployment, create an ignored `.env.deploy` file with a strong, unique `JWT_SECRET`. Optionally set `GEMINI_API_KEY`, `EMAIL_USER`, and `EMAIL_PASSWORD` there.

```sh
docker compose --env-file .env.deploy build app
docker compose --env-file .env.deploy up -d --wait
```

Open http://localhost:8081. The Compose deployment uses dedicated MongoDB and Redis volumes and publishes only the app port on loopback. To choose a different port, set `NUTRIFIT_PORT` in `.env.deploy`.

For cloud hosting, deploy the root Dockerfile as an application service and as a private worker service. Publish the application service over HTTPS, set `FRONTEND_URL` to that public origin, and configure `MONGODB_URI`, `JWT_SECRET`, and `JWT_EXPIRE` on the application. Set `MONGODB_URI` and `REDIS_URL` on the worker. Configure Gmail credentials on both services if you use email, and the Gemini key on the application if you use AI. Keep the MongoDB, Redis, and worker services private. Use the same `TZ` for your app replicas.

## Run the reminder worker

Email reminders use a BullMQ queue backed by Redis. The worker can run independently of the API.

1. Start Redis 6.2 or newer with persistence enabled. For local development with Docker:

   ```sh
   docker run --rm -p 127.0.0.1:6379:6379 -v nutrifit-redis:/data redis:7 redis-server --appendonly yes --maxmemory-policy noeviction
   ```

2. Set `REDIS_URL` in `backend/.env`. For local Redis, use `redis://127.0.0.1:6379`.
3. From the `backend` directory, start the worker in a separate terminal:

   ```sh
   npm run worker:reminders
   ```

Set the same `MONGODB_URI` and `REDIS_URL` on the API and worker. The API queues a delayed job when an email reminder is created, edited, or snoozed. At delivery time the worker checks that the reminder is still enabled and due at the job's scheduled time. After a send, it stores and queues the next occurrence. The worker rebuilds missing jobs from MongoDB on startup and every 15 minutes, including after Redis data loss. Use a separate Redis database or instance for each environment.

## Tracking and reminders

- The dashboard saves meal and workout checkmarks in the signed-in account's daily health record. Its seven-day review uses those checkmarks and logged water.
- Grocery checkmarks are stored per plan in the current browser.
- Swapping meals trades the same meal slot between two days and recalculates the daily totals. In chat, try `Swap dinner on day 1 and day 3` to preview a change to your latest plan and confirm it.
- A reminder's recurring time is in India Standard Time. Snoozing delays its next email by one hour. Existing email reminders are recalculated onto the updated schedule before their next delivery.
- Daily health records follow the API process's local calendar. Use the same process timezone in every API replica and keep it stable across deployments.
- The health records collection needs the compound unique index on `userId` and `dayKey` for safe concurrent daily writes. Mongoose builds it with automatic indexing enabled. Deployments that disable automatic indexing must create the partial unique index declared in `backend/models/HealthRecord.js` before serving writes.

## Checks

From the project root:

```sh
npm --prefix backend test
npm --prefix frontend run build
npm --prefix frontend run lint
```

The backend tests run without MongoDB, Gmail, or Gemini credentials.
