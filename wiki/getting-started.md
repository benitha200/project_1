# Getting Started with Barbados

This guide will help you get Barbados up and running on your local machine.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18 or higher
- **Yarn** or **npm** package manager
- Access to the Barbados API backend
- Git (for cloning the repository)

## Installation Steps

### 1. Clone the Repository

```bash
git clone <repository-url>
cd barbados
```

### 2. Install Dependencies

Using Yarn (recommended):
```bash
yarn install
```

Or using npm:
```bash
npm install
```

### 3. Environment Configuration

Copy the example environment file and configure it:

```bash
cp .env.example .env.local
```

Edit `.env.local` and configure:
- API endpoint URLs
- Authentication settings
- Feature flags (if applicable)

### 4. Start Development Server

```bash
yarn dev
```

Or:
```bash
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000)

## First Login

1. Navigate to the login page
2. Enter your credentials (provided by your administrator)
3. Select your role (Admin, Planner, or Sales)
4. You'll be redirected to the appropriate dashboard

## Next Steps

- Read the [[Planner Guide]] if you're a planner
- Read the [[Sales Guide]] if you're a sales representative
- Read the [[Admin Guide]] if you're an administrator
- Explore [[Architecture Overview]] to understand the system design

## Available Scripts

- `yarn dev` - Start development server with Turbo
- `yarn build` - Build for production
- `yarn start` - Start production server
- `yarn lint` - Run ESLint
- `yarn lint:fix` - Fix ESLint errors
- `yarn type-check` - Run TypeScript type checking
- `yarn format` - Format code with Prettier
- `yarn test` - Run tests in watch mode
- `yarn test:ci` - Run tests in CI mode with coverage

## Troubleshooting

If you encounter issues, check the [[Troubleshooting]] guide or contact your system administrator.

