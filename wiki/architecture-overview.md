# Architecture Overview

Technical architecture and design of the Barbados platform.

## System Architecture

### High-Level Architecture

```
┌─────────────┐
│   Browser   │
│  (Next.js)  │
└──────┬──────┘
       │
       │ HTTP/REST
       │
┌──────▼──────┐
│   API       │
│  Backend    │
└──────┬──────┘
       │
       │
┌──────▼──────┐
│  Database   │
└─────────────┘
```

## Frontend Architecture

### Technology Stack

- **Framework**: Next.js 15.2.2
- **UI Library**: React 18.2.0
- **Language**: TypeScript 5.4.2
- **UI Components**: Ant Design 5.25.1
- **State Management**: Recoil 0.7.7
- **Styling**: Tailwind CSS 3.4.1

### Project Structure

```
src/
├── components/       # React components
│   ├── pages/       # Page-specific components
│   ├── Scaffold/    # Layout components
│   └── TreeNavigator/ # Navigation
├── lib/
│   ├── bloc/        # Recoil state atoms
│   ├── Hooks/       # Custom React hooks
│   ├── Services/    # API services
│   └── utils/       # Utility functions
└── pages/           # Next.js pages
```

### State Management

#### Recoil Atoms

State is managed using Recoil atoms:
- User authentication state
- Tree navigator selections and filter state
- Current page state
- UI preferences
- Navigation filter configurations

#### Custom Hooks

Reusable logic in custom hooks:
- `useAuthSync` - Authentication management
- `useTreeData` - Tree navigator data with powerful dynamic filtering
- `useSupply` - Supply planning data
- `useDemand` - Demand planning data

### Component Architecture

#### Page Components

- Route-based pages in `pages/`
- Page-specific components in `components/pages/`
- Shared components in `components/`

#### Layout Components

- `Scaffold` - Main application layout
- Sidebar navigation
- Header and footer

## Backend Integration

### API Communication

- RESTful API endpoints
- JWT authentication
- Automatic token refresh
- Error handling

### Data Flow

1. User interaction
2. Component state update
3. API service call
4. Backend processing
5. Response handling
6. State update
7. UI re-render

## Data Management

### Data Fetching

- Custom hooks for data fetching
- Caching strategies
- Loading states
- Error handling

### Data Transformation

- Format conversion
- Aggregation
- Powerful dynamic filtering with navigation filters
- Sorting
- Real-time filter updates

## Security

### Authentication

- JWT-based authentication
- Refresh token mechanism
- Secure token storage
- Automatic session management

### Authorization

- Role-based access control
- Route protection
- Feature-level permissions
- Data access restrictions

## Performance

### Optimization Strategies

- Code splitting
- Lazy loading
- Progressive rendering
- Virtual scrolling
- Memoization

### Caching

- API response caching
- Component memoization
- Browser caching
- Static asset optimization

## Deployment

### Build Process

- Next.js build optimization
- Static generation where possible
- Server-side rendering
- Bundle optimization

### Docker Deployment

- Multi-stage builds
- Nginx serving
- Environment configuration
- Health checks

## Development Workflow

### Development Tools

- TypeScript for type safety
- ESLint for code quality
- Prettier for formatting
- Jest for testing

### Testing

- Unit tests
- Component tests
- Integration tests
- E2E tests (if applicable)

## Related Documentation

- [[API Integration]] - API details
- [[Deployment]] - Deployment procedures
- [[Development Guide]] - Development setup

