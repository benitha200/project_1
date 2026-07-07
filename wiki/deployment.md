# Deployment Guide

Guide for deploying the Barbados application.

## Overview

Barbados supports multiple deployment environments and uses Docker with Nginx for production deployment.

## Environments

### Development
- Local development
- Hot reload enabled
- Debug mode

### Staging
- Pre-production testing
- Production-like configuration
- Test data

### Sandbox
- Demo environment
- Sample data
- Public access

### Production
- Live environment
- Production data
- High availability

## Docker Deployment

### Building Docker Image

```bash
docker build -t barbados:latest .
```

### Running Container

```bash
docker run -p 3000:80 \
  -e API_URL=https://api.example.com \
  -e ENV=production \
  barbados:latest
```

### Docker Compose

```yaml
version: '3.8'
services:
  barbados:
    build: .
    ports:
      - "3000:80"
    environment:
      - API_URL=https://api.example.com
      - ENV=production
```

## Configuration Files

### Deployment Configs

Located in `config/` directory:
- `deploy.yml` - Production
- `deploy.staging.yml` - Staging
- `deploy.sandbox.yml` - Sandbox
- `deploy.dev.yml` - Development

### Nginx Configuration

`config/nginx.conf` contains Nginx configuration:
- Static file serving
- API proxy
- Compression
- Caching

## Environment Variables

### Required Variables

- `API_URL`: Backend API URL
- `ENV`: Environment name
- `NODE_ENV`: Node environment

### Optional Variables

- `FEATURE_FLAGS`: Feature flags
- `ANALYTICS_ID`: Analytics tracking ID
- `SENTRY_DSN`: Error tracking

## Build Process

### Development Build

```bash
yarn dev
```

### Production Build

```bash
yarn build
yarn start
```

### Build Output

- Static files in `.next/`
- Optimized bundles
- Server-side rendering

## CI/CD Pipeline

### GitLab CI

Example `.gitlab-ci.yml`:

```yaml
stages:
  - build
  - test
  - deploy

build:
  stage: build
  script:
    - yarn install
    - yarn build
  artifacts:
    paths:
      - .next/

test:
  stage: test
  script:
    - yarn test:ci

deploy:
  stage: deploy
  script:
    - docker build -t barbados:$CI_COMMIT_REF_SLUG .
    - docker push barbados:$CI_COMMIT_REF_SLUG
  only:
    - main
```

## Deployment Steps

### 1. Prepare Environment

- Set environment variables
- Configure API endpoints
- Set up SSL certificates

### 2. Build Application

```bash
yarn install
yarn build
```

### 3. Build Docker Image

```bash
docker build -t barbados:latest .
```

### 4. Deploy Container

```bash
docker-compose up -d
```

### 5. Verify Deployment

- Check application health
- Test API connectivity
- Verify features

## Rollback Procedure

### Quick Rollback

1. Stop current container
2. Start previous version
3. Verify functionality

### Database Rollback

If database changes:
1. Backup current database
2. Restore previous version
3. Verify data integrity

## Monitoring

### Health Checks

- Application health endpoint
- API connectivity
- Database connectivity

### Logging

- Application logs
- Error logs
- Access logs

### Metrics

- Response times
- Error rates
- User activity

## Security

### SSL/TLS

- Use HTTPS in production
- Valid SSL certificates
- Secure cookie settings

### Headers

- Security headers configured
- CORS settings
- Content Security Policy

## Troubleshooting

### Common Issues

1. **Container won't start**: Check logs, verify environment variables
2. **API connection fails**: Verify API_URL, check network
3. **Build fails**: Check dependencies, verify Node version
4. **Performance issues**: Check resource limits, optimize build

## Related Documentation

- [[Architecture Overview]] - System architecture
- [[Troubleshooting]] - Deployment issues

