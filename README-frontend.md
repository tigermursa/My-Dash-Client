# MY DASH — Frontend

MY DASH is a personal productivity and life-management dashboard. It brings everyday planning, personal records, learning goals, and useful resources into one place, so they can be managed without switching between several separate apps.

This repository contains the React and TypeScript frontend. It provides the user interface, communicates with the MY DASH backend, and presents each feature in a consistent workspace.

## What MY DASH helps with

MY DASH is designed around practical day-to-day needs:

- **Plan work and routines:** manage todos, pending tasks, and date-based planning.
- **Keep notes and ideas:** write text notes, sketch on a drawing board, and save ideas for later.
- **Track personal progress:** manage existing skills, learning targets, and a learning roadmap.
- **Organize career activity:** keep job applications and their progress in one place.
- **Keep projects and resources together:** maintain a project list and organize useful links by category.
- **Understand personal finances:** record income, expenses, savings, business activity, and period-based summaries.
- **Build useful routines:** use the Pomodoro timer, water reminders, and daily Salah tracker.
- **Personalize the workspace:** manage profile information, appearance, and available features from Settings.

The goal is not to add complexity. It is to make important personal information easy to record, review, and act on.

## Main areas

The frontend includes the following areas, depending on the features enabled for the account:

| Area | Purpose |
| --- | --- |
| Dashboard | A central overview of productivity and personal information |
| Todo and Planning | Tasks, pending tasks, and date-based planning |
| Notes and Ideas | Written notes, drawing notes, and saved ideas |
| Skills | Current skills and planned learning goals |
| Job Tracker | Job applications and application status |
| Projects | A central list of personal projects |
| Bookmarks | Categorized links to useful resources |
| Finance | Income, expenses, savings, business, and period summaries |
| Focus and Wellness | Pomodoro, water reminders, and Salah tracking |
| Settings and About | Profile, appearance, feature preferences, and application information |

## Tech stack

- React
- TypeScript
- Vite
- CSS and the project's existing styling system
- Backend API integration with the MY DASH Express service

The project may use additional libraries for routing, state management, forms, charts, notifications, or UI interactions. The installed dependencies in `package.json` are the source of truth.

## Getting started

### Requirements

- Node.js (use a currently supported LTS release)
- npm
- Access to a running MY DASH backend

### Install dependencies

```bash
npm install
```

### Configure the backend URL

Configure the frontend API base URL using the environment variable and naming convention already used by this project. Check the frontend `.env.example` (if present) and the API client configuration before adding a new variable.

Do not put database credentials, authentication secrets, Cloudinary secrets, or other private backend credentials in frontend environment variables. Values exposed to a Vite client bundle are public.

### Start the development server

```bash
npm run dev
```

Vite normally serves the development app at `http://localhost:5173`, unless the project configuration specifies another port.

### Build for production

```bash
npm run build
```

### Preview the production build locally

```bash
npm run preview
```

Available scripts may vary. Check `package.json` for the exact commands configured in this repository.

## Backend connection

The frontend communicates with the MY DASH backend for authentication, user-specific records, and other persistent operations. Keep API contracts and TypeScript request/response types aligned with the backend.

For local development, start the backend separately and make sure the frontend is configured to use its local API address. For deployment, configure the production API URL and the backend's allowed frontend origin.

## Application behavior

- Pages and navigation follow the application's route configuration.
- Private data and protected actions depend on backend authentication and authorization; hiding a page in the frontend is not a security boundary.
- Theme preferences and feature visibility are managed through the existing Settings implementation.
- User-entered records should be loaded from and saved through the backend rather than relying only on temporary component state.

## Development notes

- Read `AGENTS.md` before making changes. It contains the project-specific instructions for coding agents.
- Check the relevant documentation in `docs/` before changing routes, API contracts, or data structures.
- Reuse existing components, hooks, services, and styling conventions.
- Keep frontend types consistent with backend request and response shapes.
- Avoid adding dependencies for functionality that the project already supports.
- Test affected pages at desktop and mobile widths after UI changes.

## Repository scope

This repository contains the frontend application only. Backend routes, database access, server-side authentication, and private integrations are maintained in the separate MY DASH backend repository.

## Status

MY DASH is under active development. The application is intended for personal everyday use; changes should preserve existing records and avoid breaking existing workflows.
