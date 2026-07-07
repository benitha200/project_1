// next.config.js
const withTM = require('next-transpile-modules')(['@rc-component/util']);

module.exports = withTM({
    eslint: {
        // Allow build to complete; fix lint errors incrementally (run yarn lint locally).
        ignoreDuringBuilds: true,
    },
    transpilePackages: [
        'rc-util',
        '@ant-design/icons',
        '@ant-design/icons-svg',
        'rc-pagination',
        'rc-picker',
        'rc-table',
        'rc-tooltip',
        'rc-tree',
        'rc-tree-select',
        'rc-input'
    ],
    experimental: {
        turbo: {
            resolveExtensions: ['.tsx', '.ts', '.jsx', '.js', '.json'],
        }
    },
    // Disable source maps to reduce memory usage
    productionBrowserSourceMaps: false,
    // Use standalone output for smaller, more efficient builds
    output: 'standalone',
    webpack: (config, { dev }) => {
        // Disable webpack cache during build to reduce memory usage
        if (!dev) {
            config.cache = false;
        }
        return config;
    },
});