# Smart Cow Monitoring App 🐄📱

A comprehensive mobile and web application for monitoring and managing dairy cow health, productivity, and farm operations.

## Project Overview

The Smart Cow Monitoring App is built with [Expo](https://expo.dev) and provides real-time monitoring capabilities for dairy farms, including health tracking, productivity metrics, and farm management features.

### Key Features

- **Real-time Health Monitoring**: Track cow health metrics and vital signs
- **Productivity Analytics**: Monitor milk production and other productivity indicators
- **Farm Management**: Manage herd information and operational data
- **Cross-platform Support**: Available on iOS, Android, and Web
- **Backend API**: Node.js/Express server for data management and processing

### Tech Stack

- **Frontend**: Expo (React Native), TypeScript, React Router
- **Backend**: Node.js, Express, Supabase
- **Database**: Supabase PostgreSQL
- **Authentication**: Custom auth system with Supabase
- **Classification**: ML-based cow health classification

## Project Structure

```
├── src/                    # Frontend source code
│   ├── app/               # App screens and navigation
│   ├── components/        # Reusable UI components
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utility functions and helpers
│   ├── auth/             # Authentication logic
│   ├── data/             # Data models and types
│   └── theme/            # Styling and theme configuration
├── server/                # Backend API server
│   └── src/              # Server source files
├── assets/                # App assets (images, icons, etc.)
└── docs/                  # Documentation files
```

## Get Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Expo CLI

### Installation

1. Install dependencies for the frontend:

   ```bash
   npm install
   ```

2. Install dependencies for the backend:

   ```bash
   cd server
   npm install
   cd ..
   ```

3. Set up environment variables:

   ```bash
   cp .env.example .env
   cp server/.env.example server/.env
   ```

   Update the `.env` and `server/.env` files with your configuration.

### Running the App

#### Development Mode

Start the Expo development server:

```bash
npx expo start
```

Options to run the app:
- **iOS Simulator**: Press `i`
- **Android Emulator**: Press `a`
- **Web Browser**: Press `w`
- **Expo Go**: Scan QR code with Expo Go app

#### Backend Server

In a separate terminal:

```bash
cd server
npm run dev
```

## Development Guide

### File-Based Routing

The app uses [Expo Router](https://docs.expo.dev/router/introduction) for file-based routing. App screens are located in `src/app/` directory.

### TypeScript

The project is configured with TypeScript. See `tsconfig.json` for configuration details.

### Code Quality

- **ESLint**: Run `npx expo lint` to check code quality
- **Prettier**: Code formatting is configured via ESLint

## Project Management

For development tasks and issue tracking, see:
- `AGENTS.md` - AI agent configurations
- `CLAUDE.md` - Development notes and guidelines

## Deployment

### Mobile App Deployment

Build configurations are in `eas.json`. For EAS (Expo Application Services) builds:

```bash
eas build
```

### Server Deployment

Configure your server deployment in the deployment documentation.

## Documentation

Detailed documentation is available in the `docs/` directory:
- API documentation
- User guides
- Architecture decisions

## Contributing

1. Create a feature branch
2. Make your changes
3. Ensure code passes ESLint checks
4. Submit a pull request

## License

See LICENSE file for details

## Support

For issues and questions:
- Check the documentation in `docs/`
- Review existing GitHub issues
- Contact the development team
