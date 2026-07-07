# Barbados Wiki Documentation

This directory contains the wiki documentation for the Barbados project. These files can be used to set up the GitLab wiki.

## How to Use These Files

### Option 1: Upload via GitLab Web Interface

1. Go to your GitLab project
2. Navigate to **Wiki** in the left sidebar
3. Click **Create your first page** or **New page**
4. Copy the content from each `.md` file in this directory
5. Create pages with the same names (e.g., `home.md`, `getting-started.md`)

### Option 2: Clone Wiki Repository and Push

1. Get your wiki repository URL from GitLab:
   - Go to **Wiki** → **Clone repository**
   - Copy the URL (format: `https://gitlab.com/your-group/barbados.wiki.git`)

2. Clone the wiki repository:
   ```bash
   git clone https://gitlab.com/your-group/barbados.wiki.git
   cd barbados.wiki
   ```

3. Copy files from this directory:
   ```bash
   cp ../wiki/*.md .
   ```

4. Commit and push:
   ```bash
   git add .
   git commit -m "Add comprehensive wiki documentation"
   git push origin master
   ```

### Option 3: Keep in Main Repository

You can also keep these files in the main repository for version control and reference. They can be used as a source of truth for wiki content.

## File Structure

- `home.md` - Main wiki homepage with navigation
- `getting-started.md` - Installation and setup guide
- `planner-guide.md` - Guide for planners
- `sales-guide.md` - Guide for sales representatives
- `admin-guide.md` - Guide for administrators
- `demand-planning.md` - Demand planning features
- `supply-chain-planning.md` - Supply chain planning features
- `analytics-reporting.md` - Analytics and reporting features
- `api-integration.md` - API integration guide
- `deployment.md` - Deployment procedures
- `troubleshooting.md` - Troubleshooting guide
- `architecture-overview.md` - System architecture
- `changelog.md` - Version history
- `test-coverage.md` - Unit test coverage summary

## Wiki Links

GitLab wiki uses `[[Page Name]]` syntax for internal links. Make sure page names match exactly (case-sensitive).

## Updating the Wiki

1. Edit the markdown files in this directory
2. Push changes to the wiki repository (if using Option 2)
3. Or update via GitLab web interface (if using Option 1)

## Notes

- GitLab wiki pages are stored in a separate Git repository
- Page names should match file names (without `.md` extension in GitLab)
- Internal links use `[[Page Name]]` syntax
- External links to main repository use relative paths like `../blob/main/README.md`

