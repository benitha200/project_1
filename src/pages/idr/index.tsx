'use client'

import { useEffect } from "react";
import { useRouter } from 'next/router';
import paths from "lib/routes/paths";

/**
 * /idr route: redirect to Inventory Optimisation (IO).
 */
const IdrRedirect = () => {
    const router = useRouter();

    useEffect(() => {
        router.replace(paths.IOP);
    }, [router]);

    return null;
};

export default IdrRedirect;
