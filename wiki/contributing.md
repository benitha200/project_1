# Contributing to Barbados

Thank you for your interest in contributing to Barbados! This guide will help you get started with contributing to the project.

## Getting Started

### Prerequisites

Before you begin, ensure you have:

- **Node.js** 18 or higher
- **Yarn** or **npm** package manager
- **Git** for version control
- Access to the Barbados API backend (for full functionality)
- A code editor (VS Code recommended)

### Development Setup

1. **Fork and Clone the Repository**

   ```bash
   git clone <repository-url>
   cd barbados
   ```

2. **Install Dependencies**

   ```bash
   yarn install
   # or
   npm install
   ```

3. **Set Up Environment Variables**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` with your configuration:
   - API endpoint URLs
   - Authentication settings
   - Feature flags (if applicable)

4. **Start Development Server**

   ```bash
   yarn dev
   ```

   The application will be available at [http://localhost:3000](http://localhost:3000)

## Development Workflow

### Branch Naming

Use descriptive branch names following these conventions:

- `feature/description` - New features
- `fix/description` - Bug fixes
- `refactor/description` - Code refactoring
- `docs/description` - Documentation updates
- `test/description` - Test additions or updates

Examples:
- `feature/add-export-functionality`
- `fix/navigator-filter-bug`
- `refactor/demand-planning-hooks`

### Making Changes

1. **Create a Branch**

   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make Your Changes**

   - Write clean, readable code
   - Follow existing code patterns and conventions
   - Add comments for complex logic
   - Update documentation as needed

3. **Test Your Changes**

   ```bash
   # Run tests
   yarn test

   # Run type checking
   yarn type-check

   # Run linting
   yarn lint

   # Format code
   yarn format
   ```

4. **Commit Your Changes**

   Use clear, descriptive commit messages:

   ```bash
   git add .
   git commit -m "feat: add export functionality to S&OP page"
   ```

   Commit message format:
   - `feat:` - New feature
   - `fix:` - Bug fix
   - `docs:` - Documentation changes
   - `style:` - Code style changes (formatting, etc.)
   - `refactor:` - Code refactoring
   - `test:` - Test additions or changes
   - `chore:` - Build process or auxiliary tool changes

## Code Standards

### TypeScript

- Use TypeScript for all new code
- Define proper types and interfaces
- Avoid `any` types - use proper typing
- Use type inference where appropriate

### React Components

- Use functional components with hooks
- Follow React best practices
- Use proper prop types or TypeScript interfaces
- Keep components focused and reusable
- Extract custom hooks for shared logic

### Code Style

- Follow existing code formatting (Prettier)
- Use meaningful variable and function names
- Keep functions small and focused
- Add comments for complex business logic
- Follow the existing file structure

### File Organization

- Place components in appropriate directories
- Use index files for clean imports
- Group related functionality together
- Follow the existing project structure

## Testing

### Writing Tests

- Write tests for new features
- Update tests when modifying existing features
- Aim for good test coverage
- Test user interactions, not implementation details

### Running Tests

```bash
# Watch mode (development)
yarn test

# CI mode with coverage
yarn test:ci

# Run once
yarn test:run
```

### Test Structure

- Place test files next to the code they test
- Use descriptive test names
- Follow the Arrange-Act-Assert pattern
- Mock external dependencies appropriately

## Code Quality Checks

### Pre-commit Hooks

The project uses Husky to run checks before commits:

- **Linting**: ESLint checks
- **Formatting**: Prettier formatting
- **Type Checking**: TypeScript validation

These run automatically. If they fail, fix the issues before committing.

### Manual Checks

Before submitting a pull request, ensure:

```bash
# Type checking passes
yarn type-check

# Linting passes
yarn lint

# Code is formatted
yarn format

# Tests pass
yarn test:run

# Build succeeds
yarn build
```

## Pull Request Process

### Before Submitting

1. **Update Documentation**

   - Update relevant wiki pages
   - Add JSDoc comments for new functions
   - Update README if needed

2. **Test Thoroughly**

   - Test your changes manually
   - Ensure all tests pass
   - Test edge cases

3. **Check for Breaking Changes**

   - Document any breaking changes
   - Consider backward compatibility
   - Update migration guides if needed

### Submitting a Pull Request

1. **Push Your Branch**

   ```bash
   git push origin feature/your-feature-name
   ```

2. **Create Pull Request**

   - Use a clear, descriptive title
   - Provide a detailed description
   - Reference related issues
   - Include screenshots for UI changes

3. **Pull Request Template**

   Include:
   - **Description**: What changes were made and why
   - **Type**: Feature, Bug Fix, Refactor, etc.
   - **Testing**: How the changes were tested
   - **Screenshots**: For UI changes
   - **Checklist**: Confirm all requirements met

### Code Review

- Be open to feedback
- Address review comments promptly
- Ask questions if something is unclear
- Keep discussions constructive

## Project-Specific Guidelines

### Component Development

- Use Ant Design components when possible
- Follow existing component patterns
- Use Tailwind CSS for styling
- Ensure responsive design

### State Management

- Use Recoil for global state
- Keep state as local as possible
- Use custom hooks for state logic
- Avoid prop drilling

### API Integration

- Use the Services layer for API calls
- Handle errors appropriately
- Show loading states
- Cache data when appropriate

### Navigation Filters

- Follow the existing filter patterns
- Ensure filters work with the Tree Navigator
- Test filter combinations
- Maintain filter state properly

## Documentation

### Code Documentation

- Add JSDoc comments for public functions
- Document complex algorithms
- Explain business logic decisions
- Keep comments up to date

### Wiki Documentation

- Update relevant wiki pages
- Add examples for new features
- Update user guides if needed
- Keep documentation accurate

## Getting Help

### Questions?

- Check existing documentation
- Review similar code in the codebase
- Ask in pull request comments
- Contact the maintainers

### Reporting Issues

When reporting issues, include:

- Clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- Browser and environment information
- Screenshots if applicable

## Best Practices

1. **Start Small**: Make focused, incremental changes
2. **Test First**: Write tests before or alongside code
3. **Document**: Keep documentation updated
4. **Communicate**: Ask questions and share progress
5. **Be Patient**: Code reviews take time
6. **Learn**: Review feedback and improve

## Development Scripts Reference

```bash
# Development
yarn dev              # Start dev server with Turbo
yarn build            # Build for production
yarn start            # Start production server

# Code Quality
yarn lint             # Run ESLint
yarn lint:fix         # Fix ESLint errors
yarn type-check       # TypeScript type checking
yarn format           # Format with Prettier
yarn format:check     # Check formatting

# Testing
yarn test             # Run tests in watch mode
yarn test:ci          # Run tests in CI mode with coverage
yarn test:run         # Run tests once
```

## Related Documentation

- [[Getting Started]] - Initial setup guide
- [[Architecture Overview]] - System architecture
- [[Development Guide]] - Development setup details
- [[Troubleshooting]] - Common issues and solutions

---

Thank you for contributing to Barbados! Your efforts help make the platform better for everyone.










