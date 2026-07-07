# Administrator Guide

This guide is for system administrators managing the Barbados platform.

## Overview

As an administrator, you have full system access including:
- **User Management** - Create and manage users
- **Navigator Configuration** - Configure demand and supply navigators
- **System Settings** - Configure application settings
- **All Planning Features** - Full access to all modules

## User Management

### Accessing User Management

1. Navigate to **Settings** → **Users**
2. View all users in the system

### Creating Users

1. Click **Add User** button
2. Fill in user details:
   - Name
   - Email
   - Role (Admin, Planner, Sales)
   - Permissions
3. Click **Save**

### Managing Users

- **Edit User**: Click edit icon to modify user details
- **Deactivate User**: Disable user access without deleting
- **Reset Password**: Send password reset email
- **Change Role**: Update user role and permissions

### User Roles

- **Admin**: Full system access
- **Planner**: Demand and supply planning access
- **Sales**: S&OP and limited planning access

## Navigator Configuration

### Configuring Navigators

1. Navigate to **Settings** → **Navigator Settings**
2. Select navigator type (Demand or Supply)
3. Configure:
   - Entity types (Product, Location, Customer)
   - Attributes
   - Hierarchy structure
4. Save configuration

### Navigator Types

- **Demand Navigator**: Used for demand planning, analytics, and S&OP with powerful dynamic filtering
- **Supply Navigator**: Used for supply chain planning with item-based selection and dynamic filters

### Navigation Filter Configuration

The navigation system features powerful and dynamic filtering:

- **Dynamic Tree Structure**: Filters automatically build and adapt the tree structure based on selections
- **Multi-attribute Filtering**: Configure filters to work across Products, Locations, Customers, and custom attributes
- **Real-time Filter Updates**: Filters update data instantly as selections change
- **Persistent Filter State**: Filter configurations persist across user sessions
- **Intelligent Filtering**: System suggests relevant filters based on context and usage patterns
- **Hierarchical Filter Support**: Filters work at any level of the hierarchy for precise data selection

## System Settings

### Granularity Settings

Configure default time granularity preferences:
- Daily
- Weekly
- Monthly

### Planning Parameters

Set default planning parameters:
- MOQ (Minimum Order Quantity)
- Lot sizing strategies
- Planning strategies
- Safety stock settings
- Lead times

### Notification Settings

Configure notification preferences:
- Email notifications
- In-app notifications

## Security & Access Control

### Authentication

- JWT-based authentication
- Refresh token management
- Session timeout configuration

### Role-Based Access Control

- Route protection based on roles
- Feature-level permissions
- Data access restrictions

## Monitoring & Maintenance

### System Health

- Monitor API connectivity
- Review error logs

### Data Management

- Backup procedures
- Archive old data

## Deployment

See [[Deployment]] guide for:
- Environment configurations
- Docker deployment
- Nginx configuration
- CI/CD pipelines

## Troubleshooting

Common administrative tasks:
- User access issues → Check role assignments
- Navigator not loading → Verify navigator configuration
- Performance issues → Check API connectivity and data volume
- Filter issues → Verify navigator filter configuration

For more details, see [[Troubleshooting]] guide.

## Best Practices

1. **Regular Audits**: Review user access regularly
2. **Backup Configuration**: Keep navigator configurations backed up
3. **Monitor Usage**: Track system usage and performance
4. **Document Changes**: Document configuration changes
5. **Security Updates**: Keep system updated with security patches

## Need Help?

- Review [[Architecture Overview]] for system design
- Check [[API Integration]] for backend integration
- Contact development team for technical issues

