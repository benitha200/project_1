'use client'

import { useEffect } from 'react';
import { useRouter } from 'next/router';
import paths from 'lib/routes/paths';

/**
 * Legacy /supply route: redirect to Master Planning (/master-planning).
 */
const SupplyRedirect = () => {
    const router = useRouter();

    useEffect(() => {
        router.replace(paths.MASTER_PLANNING);
    }, [router]);

    return null;
};

export default SupplyRedirect;
