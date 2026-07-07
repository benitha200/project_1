# API Integration

Guide for integrating with the Barbados API backend.

## Overview

Barbados uses a RESTful API for all backend communication. This guide covers authentication, endpoints, and integration patterns.

## Authentication

### JWT-Based Authentication

Barbados uses JSON Web Tokens (JWT) for authentication.

### Authentication Flow

1. **Login**: POST credentials to `/api/auth/login`
2. **Receive Tokens**: Get access token and refresh token
3. **Use Access Token**: Include in API requests
4. **Refresh Token**: Use when access token expires

### Token Management

- **Access Token**: Short-lived, used for API requests
- **Refresh Token**: Long-lived, used to get new access tokens
- **Automatic Refresh**: Frontend automatically refreshes tokens

### Request Headers

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

## API Endpoints

### Authentication

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "user@example.com",
  "password": "password"
}
```

Response:
```json
{
  "accessToken": "eyJhbGc...",
  "refreshToken": "eyJhbGc...",
  "user": {
    "id": "123",
    "name": "John Doe",
    "role": "planner"
  }
}
```

#### Refresh Token
```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGc..."
}
```

### Demand Planning

#### Get Forecast Data
```http
GET /api/demand/forecast
Authorization: Bearer <token>
```

Query Parameters:
- `selector`: JSON string of selected items
- `granularity`: daily|weekly|monthly
- `horizon`: number of periods
- `startDate`: ISO date string
- `endDate`: ISO date string

#### Update Forecast
```http
PUT /api/demand/forecast
Authorization: Bearer <token>
Content-Type: application/json

{
  "itemId": "123",
  "date": "2024-01-15",
  "value": 100,
  "type": "planner_adjustment"
}
```

### Supply Planning

#### Get MPS Data
```http
GET /api/supply/mps
Authorization: Bearer <token>
```

Query Parameters:
- `selector`: JSON string of selected items with navigation filters
- `granularity`: daily|weekly|monthly
- `startDate`: ISO date string
- `endDate`: ISO date string
- `filters`: Optional navigation filter parameters for dynamic filtering

#### Get IDR Data
```http
GET /api/supply/idr
Authorization: Bearer <token>
```

Query Parameters:
- `selector`: JSON string of selected items with navigation filters
- `locationFilter`: optional location filter (part of powerful dynamic navigation filters)
- `productFilter`: optional product filter (part of powerful dynamic navigation filters)
- `attributeFilters`: optional attribute-based filters for dynamic filtering

### Analytics

#### Get Forecast Accuracy
```http
GET /api/analytics/accuracy
Authorization: Bearer <token>
```

Query Parameters:
- `selector`: JSON string
- `startDate`: ISO date string
- `endDate`: ISO date string
- `metrics`: array of metrics (rmse, mape, wmape)

#### Get FVA Data
```http
GET /api/analytics/fva
Authorization: Bearer <token>
```

## Error Handling

### Error Responses

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

### Common Error Codes

- `UNAUTHORIZED`: Invalid or expired token
- `FORBIDDEN`: Insufficient permissions
- `NOT_FOUND`: Resource not found
- `VALIDATION_ERROR`: Invalid request data
- `SERVER_ERROR`: Internal server error

### Handling Errors

1. Check status code
2. Parse error response
3. Handle specific error codes
4. Show user-friendly messages
5. Retry if appropriate

## Rate Limiting

API requests may be rate-limited. Check response headers:
- `X-RateLimit-Limit`: Request limit
- `X-RateLimit-Remaining`: Remaining requests
- `X-RateLimit-Reset`: Reset time

## Best Practices

1. **Token Management**: Store tokens securely
2. **Error Handling**: Handle all error cases
3. **Retry Logic**: Implement retry for transient errors
4. **Caching**: Cache data when appropriate
5. **Request Batching**: Batch requests when possible
6. **Monitoring**: Monitor API usage and errors

## Testing

### Test Environment

Use test environment for development:
- Separate API endpoint
- Test data
- No production impact

### Mock Data

Use mock data for development:
- Local development
- Testing without backend
- Offline development

## Related Documentation

- [[Architecture Overview]] - System architecture
- [[Deployment]] - API deployment
- [[Troubleshooting]] - API issues

